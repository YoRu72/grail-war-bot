// Slash command definitions, shared by scripts/register.js and the /setup route.
const S = 1, B = 5, I = 4;
export const commands = [
  { name: 'join', description: 'Join the lobby in this channel', type: 1 },
  { name: 'leave', description: 'Leave the lobby in this channel', type: 1 },
  {
    name: 'war', description: 'Grail War match control', type: 1,
    options: [
      { type: S, name: 'create', description: 'Open a lobby here', options: [
        { type: 3, name: 'timeline', description: 'Which war', required: true,
          choices: [{ name: 'Fourth War (Fuyuki 1994)', value: 'fuyuki4' }, { name: 'Fifth War (Fuyuki 2004)', value: 'fuyuki5' }] },
        { type: I, name: 'phase_seconds', description: 'Phase timer, 60-300', min_value: 60, max_value: 300 },
        { type: I, name: 'max_players', description: 'Max players, 4-20', min_value: 4, max_value: 20 },
        { type: I, name: 'avenger_chance', description: 'Avenger chance %, 0-25', min_value: 0, max_value: 25 },
        { type: B, name: 'dead_apostle', description: 'Enable Dead Apostle' },
        { type: B, name: 'overseer', description: 'Enable Overseer twist' },
        { type: 3, name: 'ssr_luck', description: 'SSR luck', choices: [
          { name: 'Randomized', value: 'random' }, { name: 'Raised', value: 'raised' }, { name: 'Lowered', value: 'lowered' }] },
        { type: B, name: 'reveal_roles', description: 'Reveal roles on death' },
        { type: 3, name: 'story_detail', description: 'Story text detail', choices: [
          { name: 'Short', value: 'short' }, { name: 'Full', value: 'full' }] },
      ] },
      { type: S, name: 'start', description: 'Start the match (host only)' },
      { type: S, name: 'cancel', description: 'Cancel the match (host or admin)' },
      { type: S, name: 'reset', description: 'Force-reset this channel (host or admin)' },
      { type: S, name: 'settings', description: 'View this lobby\'s settings' },
    ],
  },
];

export async function registerCommands({ appId, token, guildId }) {
  const url = guildId
    ? `https://discord.com/api/v10/applications/${appId}/guilds/${guildId}/commands`
    : `https://discord.com/api/v10/applications/${appId}/commands`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}
