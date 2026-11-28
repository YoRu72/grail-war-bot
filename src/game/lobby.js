// Pure lobby logic. No Discord I/O, no Date.now() unless passed in.
export const TIMELINES = [
  { value: 'fuyuki4', name: 'Fourth Holy Grail War (Fuyuki, 1994)' },
  { value: 'fuyuki5', name: 'Fifth Holy Grail War (Fuyuki, 2004)' },
];
export const MIN_PLAYERS = 4;
export const DEFAULT_SETTINGS = {
  timeline: 'fuyuki5',
  phaseSeconds: 120,      // 60-300
  maxPlayers: 12,         // MIN_PLAYERS-20
  avengerChance: 8,       // 0-25 (%)
  deadApostle: false,
  overseer: false,
  ssrLuck: 'random',      // random | raised | lowered
  revealRoles: true,
  storyDetail: 'full',    // short | full
};

const RULES = {
  timeline: (v) => TIMELINES.some((t) => t.value === v),
  phaseSeconds: (v) => Number.isInteger(v) && v >= 60 && v <= 300,
  maxPlayers: (v) => Number.isInteger(v) && v >= MIN_PLAYERS && v <= 20,
  avengerChance: (v) => Number.isInteger(v) && v >= 0 && v <= 25,
  deadApostle: (v) => typeof v === 'boolean',
  overseer: (v) => typeof v === 'boolean',
  ssrLuck: (v) => ['random', 'raised', 'lowered'].includes(v),
  revealRoles: (v) => typeof v === 'boolean',
  storyDetail: (v) => ['short', 'full'].includes(v),
};

/** Merge overrides (undefined/null ignored) into defaults; returns {ok, settings} or {ok:false, error}. */
export function buildSettings(overrides = {}, base = DEFAULT_SETTINGS) {
  const s = { ...base };
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined || v === null) continue;
    if (!RULES[k]) return { ok: false, error: `Unknown setting: ${k}` };
    if (!RULES[k](v)) return { ok: false, error: `Invalid value for ${k}.` };
    s[k] = v;
  }
  return { ok: true, settings: s };
}

export function createLobby({ hostId, channelId, guildId = null, settings = {}, now = 0 }) {
  const built = buildSettings(settings);
  if (!built.ok) return built;
  return {
    ok: true,
    state: {
      phase: 'lobby',               // lobby | running
      hostId, channelId, guildId,
      settings: built.settings,
      players: [hostId],
      lobbyMessageId: null,
      threadId: null,
      createdAt: now,
    },
  };
}

const fail = (error) => ({ ok: false, error });
const done = (state) => ({ ok: true, state });

export function join(state, userId) {
  if (state.phase !== 'lobby') return fail('The match has already started.');
  if (state.players.includes(userId)) return fail('You are already in the party.');
  if (state.players.length >= state.settings.maxPlayers) return fail('The party is full.');
  return done({ ...state, players: [...state.players, userId] });
}

export function leave(state, userId) {
  if (state.phase !== 'lobby') return fail('The match has already started.');
  if (!state.players.includes(userId)) return fail('You are not in the party.');
  if (userId === state.hostId) return fail('The host cannot leave. Use /war cancel instead.');
  return done({ ...state, players: state.players.filter((p) => p !== userId) });
}

export function canStart(state, userId, min = MIN_PLAYERS) {
  if (state.phase !== 'lobby') return fail('The match has already started.');
  if (userId !== state.hostId) return fail('Only the host can start the match.');
  if (state.players.length < min) return fail(`At least ${min} players are needed (currently ${state.players.length}).`);
  return done(state);
}

export function start(state, userId, min = MIN_PLAYERS) {
  const c = canStart(state, userId, min);
  if (!c.ok) return c;
  return done({ ...state, phase: 'running' });
}

export function canCancel(state, userId, isAdmin = false) {
  if (userId !== state.hostId && !isAdmin) return fail('Only the host or an admin can do that.');
  return { ok: true };
}

export function timelineName(value) {
  return TIMELINES.find((t) => t.value === value)?.name ?? value;
}
