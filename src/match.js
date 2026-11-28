// Durable Object: one per channel. Holds lobby/match state; Discord I/O lives here, rules in src/game/*.
import * as lobby from './game/lobby.js';
import { assignPlaceholderRoles } from './game/roles.js';
import { lobbyPayload, settingsLines, roleCardPayload } from './lobbyCard.js';
import * as discord from './discord.js';

const ADMIN = 0x8n, MANAGE_GUILD = 0x20n;
const EPHEMERAL = 64;
const json = (obj) => new Response(JSON.stringify(obj), { headers: { 'Content-Type': 'application/json' } });
const say = (content) => json({ type: 4, data: { content, flags: EPHEMERAL, allowed_mentions: { parse: [] } } });

const optionsOf = (sub) => Object.fromEntries((sub?.options ?? []).map((o) => [o.name, o.value]));
const isAdmin = (i) => {
  try { const p = BigInt(i.member?.permissions ?? '0'); return (p & (ADMIN | MANAGE_GUILD)) !== 0n; } catch { return false; }
};

export class Match {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async getState() { return (await this.ctx.storage.get('state')) ?? null; }
  async setState(s) { await this.ctx.storage.put('state', s); }
  minPlayers() { return Number(this.env.MIN_PLAYERS) || lobby.MIN_PLAYERS; }

  async fetch(request) {
    const i = JSON.parse(await request.text());
    const env = { ...this.env, APP_ID: i.application_id || this.env.APP_ID };
    const userId = i.member?.user?.id ?? i.user?.id;
    try {
      if (i.type === 3) return await this.onComponent(i, env, userId);
      const name = i.data.name;
      if (name === 'join') return await this.onJoin(i, env, userId);
      if (name === 'leave') return await this.onLeave(i, env, userId);
      if (name === 'war') {
        const sub = i.data.options?.[0];
        switch (sub?.name) {
          case 'create': return await this.onCreate(i, env, userId, optionsOf(sub));
          case 'start': return await this.onStart(i, env, userId);
          case 'cancel': return await this.onCancel(i, env, userId, false);
          case 'reset': return await this.onCancel(i, env, userId, true);
          case 'settings': return await this.onSettings();
        }
      }
      return say('Unknown command.');
    } catch (e) {
      console.error('interaction error', e);
      return say('Something went wrong. Try again, or ask an admin to run /war reset.');
    }
  }

  // ---- commands ----
  async onCreate(i, env, userId, o) {
    const cur = await this.getState();
    if (cur) return say('There is already an active match in this channel. Use /war cancel or /war reset first.');
    const r = lobby.createLobby({
      hostId: userId, channelId: i.channel_id, guildId: i.guild_id, now: Date.now(),
      settings: {
        timeline: o.timeline, phaseSeconds: o.phase_seconds, maxPlayers: o.max_players,
        avengerChance: o.avenger_chance, deadApostle: o.dead_apostle, overseer: o.overseer,
        ssrLuck: o.ssr_luck, revealRoles: o.reveal_roles, storyDetail: o.story_detail,
      },
    });
    if (!r.ok) return say(r.error);
    await this.setState(r.state);
    // After responding, learn the lobby message id so /join and /leave can refresh the card.
    this.ctx.waitUntil((async () => {
      try {
        const msg = await discord.request(env, 'GET', `/webhooks/${env.APP_ID}/${i.token}/messages/@original`, undefined, { auth: 'none' });
        const s = await this.getState();
        if (s) await this.setState({ ...s, lobbyMessageId: msg.id });
      } catch (e) { console.error('lobby id fetch failed', e); }
    })());
    return json({ type: 4, data: lobbyPayload(r.state) });
  }

  async refreshLobby(env, state, opts) {
    if (!state.lobbyMessageId) return;
    try { await discord.editMessage(env, state.channelId, state.lobbyMessageId, lobbyPayload(state, opts)); }
    catch (e) { console.error('lobby refresh failed', e); }
  }

  async applyMembership(state, userId, fn) {
    if (!state) return { ok: false, error: 'No lobby here. The host can start one with /war create.' };
    const r = fn(state, userId);
    if (r.ok) await this.setState(r.state);
    return r;
  }

  async onJoin(i, env, userId) {
    const r = await this.applyMembership(await this.getState(), userId, lobby.join);
    if (!r.ok) return say(r.error);
    this.ctx.waitUntil(this.refreshLobby(env, r.state));
    return say('You joined the party. Make sure you allow DMs from server members.');
  }

  async onLeave(i, env, userId) {
    const r = await this.applyMembership(await this.getState(), userId, lobby.leave);
    if (!r.ok) return say(r.error);
    this.ctx.waitUntil(this.refreshLobby(env, r.state));
    return say('You left the party.');
  }

  async onSettings() {
    const s = await this.getState();
    if (!s) return say('No lobby here.');
    return say(settingsLines(s.settings).join('\n'));
  }

  async onCancel(i, env, userId, hard) {
    const s = await this.getState();
    if (!s) return say('There is no active match in this channel.');
    const c = lobby.canCancel(s, userId, isAdmin(i));
    if (!c.ok) return say(c.error);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.ctx.waitUntil(this.refreshLobby(env, s, { closed: hard ? 'reset' : 'cancelled' }));
    return say(hard ? 'Channel reset. You can create a new match.' : 'Match cancelled.');
  }

  async onStart(i, env, userId) {
    const s = await this.getState();
    if (!s) return say('No lobby here.');
    const r = lobby.start(s, userId, this.minPlayers());
    if (!r.ok) return say(r.error);
    return this.beginStart(i, env, r.state, s);
  }

  async onComponent(i, env, userId) {
    const id = i.data.custom_id;
    if (id === 'role:ack') return say('Noted.');
    const s = await this.getState();
    if (id === 'lobby:join' || id === 'lobby:leave') {
      const r = await this.applyMembership(s, userId, id === 'lobby:join' ? lobby.join : lobby.leave);
      if (!r.ok) return say(r.error);
      return json({ type: 7, data: lobbyPayload(r.state) });   // update the card in place
    }
    if (id === 'lobby:start') {
      if (!s) return say('No lobby here.');
      const r = lobby.start(s, userId, this.minPlayers());
      if (!r.ok) return say(r.error);
      return this.beginStart(i, env, r.state, s);
    }
    return say('Unknown action.');
  }

  // ---- start sequence (deferred: thread + DMs may take over 3s) ----
  async beginStart(i, env, running, previous) {
    await this.setState(running);   // flips phase immediately so a double click cannot start twice
    this.ctx.waitUntil(this.runStart(i, env, running, previous));
    return json({ type: 5, data: { flags: EPHEMERAL } });
  }

  async runStart(i, env, state, previous) {
    const reply = (content) => discord.editOriginalResponse(env, i.token, { content }).catch((e) => console.error(e));
    try {
      const thread = await discord.createPrivateThread(env, state.channelId, `grail-war-${lobby.timelineName(state.settings.timeline).split(' ')[0].toLowerCase()}-${Date.now().toString(36)}`);
      const failedAdds = await discord.addThreadMembers(env, thread.id, state.players);
      const roles = assignPlaceholderRoles(state.players);
      const dmFailed = [];
      for (const uid of state.players) {
        const r = await discord.sendDm(env, uid, roleCardPayload(state, roles[uid]));
        if (!r.ok) dmFailed.push(uid);
      }
      const next = { ...state, threadId: thread.id, roles, round: 0, startedAt: Date.now() };
      await this.setState(next);
      await this.ctx.storage.setAlarm(Date.now() + state.settings.phaseSeconds * 1000);
      await this.refreshLobby(env, next, { closed: 'match started' });
      await discord.sendMessage(env, thread.id, {
        content: `The Grail War begins. Players: ${state.players.map((u) => `<@${u}>`).join(' ')}` +
          (dmFailed.length ? `\nCould not DM: ${dmFailed.map((u) => `<@${u}>`).join(' ')}. Enable "Allow direct messages from server members" and tell the host.` : ''),
        allowed_mentions: { users: state.players },
      });
      await reply(`Match started in <#${thread.id}>.` + (failedAdds.length ? ` (${failedAdds.length} could not be added to the thread.)` : ''));
    } catch (e) {
      console.error('start failed', e);
      await this.setState({ ...previous, phase: 'lobby' });   // roll back so the host can retry
      await reply('Could not start the match (check the bot can create private threads and send messages here). The lobby is open again.');
    }
  }

  // ---- phase timer stub ----
  async alarm() {
    const s = await this.getState();
    if (!s || s.phase !== 'running') return;
    // TODO(engine): advance phase, resolve actions, post to thread, schedule the next alarm.
    await this.setState({ ...s, round: (s.round ?? 0) + 1, lastAlarmAt: Date.now() });
  }
}
