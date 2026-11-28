import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/game/lobby.js';

const mk = (settings = {}) => L.createLobby({ hostId: 'h', channelId: 'c', settings }).state;
const fill = (s, n) => { for (let i = 0; i < n; i++) s = L.join(s, 'p' + i).state; return s; };

test('create: host is first player, defaults applied', () => {
  const s = mk({ timeline: 'fuyuki4' });
  assert.deepEqual(s.players, ['h']);
  assert.equal(s.settings.timeline, 'fuyuki4');
  assert.equal(s.settings.phaseSeconds, 120);
});

test('create: invalid settings rejected', () => {
  for (const bad of [{ timeline: 'nope' }, { phaseSeconds: 30 }, { phaseSeconds: 301 }, { avengerChance: 26 }, { maxPlayers: 3 }, { ssrLuck: 'x' }]) {
    assert.equal(L.createLobby({ hostId: 'h', channelId: 'c', settings: bad }).ok, false, JSON.stringify(bad));
  }
  assert.equal(L.createLobby({ hostId: 'h', channelId: 'c', settings: { phaseSeconds: undefined } }).ok, true);
});

test('join/leave and duplicates', () => {
  let s = mk();
  s = L.join(s, 'a').state;
  assert.equal(L.join(s, 'a').ok, false);
  assert.equal(L.join(s, 'h').ok, false);
  s = L.leave(s, 'a').state;
  assert.deepEqual(s.players, ['h']);
  assert.equal(L.leave(s, 'a').ok, false);
});

test('host cannot leave', () => assert.equal(L.leave(mk(), 'h').ok, false));

test('max players enforced', () => {
  let s = mk({ maxPlayers: 5 });
  s = fill(s, 4);
  assert.equal(s.players.length, 5);
  assert.equal(L.join(s, 'extra').ok, false);
});

test('start: host only, min players', () => {
  let s = fill(mk(), 2);                      // 3 players
  assert.equal(L.start(s, 'h').ok, false);    // too few
  s = L.join(s, 'z').state;                    // 4 players
  assert.equal(L.start(s, 'p0').ok, false);    // not host
  const r = L.start(s, 'h');
  assert.equal(r.ok, true);
  assert.equal(r.state.phase, 'running');
});

test('no join/leave/start after start', () => {
  let s = fill(mk(), 3);
  s = L.start(s, 'h').state;
  assert.equal(L.join(s, 'late').ok, false);
  assert.equal(L.leave(s, 'p0').ok, false);
  assert.equal(L.start(s, 'h').ok, false);
});

test('cancel permissions', () => {
  const s = mk();
  assert.equal(L.canCancel(s, 'h').ok, true);
  assert.equal(L.canCancel(s, 'x').ok, false);
  assert.equal(L.canCancel(s, 'x', true).ok, true);
});
