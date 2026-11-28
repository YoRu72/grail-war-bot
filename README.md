# Grail War — TYPE-MOON Discord game

A social-strategy Discord game set in TYPE-MOON's worlds. It runs free on Cloudflare Workers. Game data comes from the [TYPE-MOON Wiki](https://typemoon.fandom.com) (CC-BY-SA).

## Setup from a phone (no PC needed)

### 1. Discord app
1. Open https://discord.com/developers/applications → **New Application**.
2. **General Information:** copy the **Application ID** and the **Public Key**.
3. **Bot** → **Reset Token** → copy the token. Never share it.
4. **Installation:** scopes `bot` + `applications.commands`. Permissions: View Channels, Send Messages, Embed Links, Create Private Threads, Send Messages in Threads, Manage Threads. Open the install link and add the bot to your server.

### 2. Cloudflare (phone browser, desktop site)
1. https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Import a repository** → connect GitHub → pick `grail-war-bot` → **Deploy**. Keep the default build settings.
2. Open the new Worker → **Settings** → **Variables and Secrets** → add:
   - `APP_ID` (text): your Application ID
   - `PUBLIC_KEY` (secret): your Public Key
   - `BOT_TOKEN` (secret): your bot token
   - `SETUP_KEY` (secret): any password you make up, such as `grail1234`
3. Copy the Worker's address, for example `https://grail-war-bot.yourname.workers.dev`.

### 3. Connect Discord
In the Developer Portal → **General Information** → **Interactions Endpoint URL**, paste the Worker address and press **Save**. It should save with no error.

### 4. Register the commands (one time)
Open this link in your browser:
```
https://grail-war-bot.yourname.workers.dev/setup?key=YOUR_SETUP_KEY&guild=YOUR_SERVER_ID
```
- To get your server ID: Discord settings → Advanced → **Developer Mode** on, then long-press the server → **Copy Server ID**.
- With `&guild=…` the commands appear in that server at once. Without it they appear everywhere, which can take up to an hour.

Every later update deploys by itself when new code is pushed to GitHub.

## Play
- The host runs `/war create`.
- Players use `/join` and `/leave`.
- The host runs `/war start` (4+ players).

Other commands: `/war settings`, `/war cancel`, `/war reset`.

**Every player must allow DMs:** tap the server name → **Privacy Settings** → turn on **Direct Messages**.

## Develop
`npm test` runs the unit tests. `npm run register` registers commands from a computer (env APP_ID, BOT_TOKEN, GUILD_ID).
