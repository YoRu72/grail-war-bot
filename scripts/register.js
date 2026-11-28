// Usage: APP_ID=... BOT_TOKEN=... [GUILD_ID=...] node scripts/register.js
import { registerCommands } from '../src/commands.js';
const { APP_ID, BOT_TOKEN, GUILD_ID } = process.env;
if (!APP_ID || !BOT_TOKEN) { console.error('Set APP_ID and BOT_TOKEN env vars.'); process.exit(1); }
const r = await registerCommands({ appId: APP_ID, token: BOT_TOKEN, guildId: GUILD_ID });
console.log(r.status, GUILD_ID ? `(guild ${GUILD_ID})` : '(global)');
if (!r.ok) { console.error(r.text); process.exit(1); }
console.log(`Registered ${JSON.parse(r.text).length} commands.`);
