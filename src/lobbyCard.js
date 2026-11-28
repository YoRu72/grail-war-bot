// Pure formatting of lobby messages (Discord payloads).
import { timelineName, MIN_PLAYERS } from './game/lobby.js';

export function settingsLines(s) {
  return [
    `Timeline: ${timelineName(s.timeline)}`,
    `Phase timer: ${s.phaseSeconds}s`,
    `Max players: ${s.maxPlayers}`,
    `Avenger chance: ${s.avengerChance}%`,
    `Dead Apostle: ${s.deadApostle ? 'on' : 'off'}`,
    `Overseer twist: ${s.overseer ? 'on' : 'off'}`,
    `SSR luck: ${s.ssrLuck}`,
    `Reveal roles on death: ${s.revealRoles ? 'on' : 'off'}`,
    `Story detail: ${s.storyDetail}`,
  ];
}

export function lobbyPayload(state, { closed = null } = {}) {
  const list = state.players.map((id, i) => `${i + 1}. <@${id}>${id === state.hostId ? ' (host)' : ''}`).join('\n');
  const embed = {
    title: closed ? `Grail War lobby: ${closed}` : 'Grail War lobby',
    description: `${timelineName(state.settings.timeline)}\nHost: <@${state.hostId}>`,
    color: closed ? 0x808080 : 0xc9a227,
    fields: [
      { name: `Party (${state.players.length}/${state.settings.maxPlayers}, min ${MIN_PLAYERS})`, value: list || 'Empty' },
      { name: 'Before you join', value: 'Allow direct messages from server members (Server name > Privacy Settings), or you will not receive your secret role.' },
    ],
  };
  const components = closed ? [] : [{
    type: 1,
    components: [
      { type: 2, style: 3, label: 'Join', custom_id: 'lobby:join' },
      { type: 2, style: 4, label: 'Leave', custom_id: 'lobby:leave' },
      { type: 2, style: 1, label: 'Start (host)', custom_id: 'lobby:start' },
    ],
  }];
  return { embeds: [embed], components, allowed_mentions: { parse: [] } };
}

export function roleCardPayload(state, role) {
  return {
    embeds: [{
      title: 'Your secret role (placeholder)',
      description: `Role: **${role.role}**\nTimeline: ${timelineName(state.settings.timeline)}\nReal roles arrive in a later build. Keep this secret.`,
      color: 0x5865f2,
    }],
    components: [{ type: 1, components: [{ type: 2, style: 2, label: 'Got it', custom_id: 'role:ack' }] }],
  };
}
