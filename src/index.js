import { verifyDiscordRequest } from './verify.js';
import { Match } from './match.js';
import { registerCommands } from './commands.js';

export { Match };

const InteractionType = { PING: 1, APPLICATION_COMMAND: 2, MESSAGE_COMPONENT: 3 };
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'GET') {
      const url = new URL(request.url);
      // One-time phone-friendly setup: open https://<worker>/setup?key=<SETUP_KEY>[&guild=<server id>]
      if (url.pathname === '/setup') {
        if (!env.SETUP_KEY || url.searchParams.get('key') !== env.SETUP_KEY) return new Response('Forbidden', { status: 403 });
        if (!env.APP_ID || !env.BOT_TOKEN) return new Response('Missing APP_ID or BOT_TOKEN.', { status: 500 });
        const r = await registerCommands({ appId: env.APP_ID, token: env.BOT_TOKEN, guildId: url.searchParams.get('guild') || undefined });
        return new Response(r.ok ? `Commands registered (${JSON.parse(r.text).length}). You can close this page.` : `Discord said ${r.status}: ${r.text}`,
          { status: r.ok ? 200 : 502 });
      }
      return new Response('Grail War bot is running.');
    }
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

    const body = await request.text();
    const ok = await verifyDiscordRequest({
      publicKey: env.PUBLIC_KEY,
      signature: request.headers.get('X-Signature-Ed25519'),
      timestamp: request.headers.get('X-Signature-Timestamp'),
      body,
    });
    if (!ok) return new Response('Bad request signature', { status: 401 });

    const interaction = JSON.parse(body);
    if (interaction.type === InteractionType.PING) return json({ type: 1 });

    if (interaction.type === InteractionType.APPLICATION_COMMAND || interaction.type === InteractionType.MESSAGE_COMPONENT) {
      if (!interaction.guild_id || !interaction.channel_id) {
        return json({ type: 4, data: { content: 'Grail War commands work inside a server channel.', flags: 64 } });
      }
      // One Durable Object per channel = one active match per channel.
      const id = env.MATCH.idFromName(interaction.channel_id);
      const stub = env.MATCH.get(id);
      // The DO answers within 3s; long work is deferred (type 5) and finished in the background.
      return stub.fetch('https://match/interaction', { method: 'POST', body });
    }
    return json({ error: 'unsupported interaction' }, 400);
  },
};
