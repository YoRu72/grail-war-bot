// Placeholder. Real role assignment comes with the game engine.
export function assignPlaceholderRoles(players) {
  return Object.fromEntries(players.map((id) => [id, { role: 'Master (placeholder)', servant: null }]));
}
