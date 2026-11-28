import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyDiscordRequest } from '../src/verify.js';

const toHex = (buf) => Buffer.from(buf).toString('hex');

async function setup() {
  const kp = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  const publicKey = toHex(await crypto.subtle.exportKey('raw', kp.publicKey));
  const sign = async (msg) => toHex(await crypto.subtle.sign('Ed25519', kp.privateKey, new TextEncoder().encode(msg)));
  return { publicKey, sign };
}

test('valid signature passes', async () => {
  const { publicKey, sign } = await setup();
  const timestamp = '1700000000', body = '{"type":1}';
  const signature = await sign(timestamp + body);
  assert.equal(await verifyDiscordRequest({ publicKey, signature, timestamp, body }), true);
});

test('tampered body fails', async () => {
  const { publicKey, sign } = await setup();
  const signature = await sign('1{"type":1}');
  assert.equal(await verifyDiscordRequest({ publicKey, signature, timestamp: '1', body: '{"type":2}' }), false);
});

test('wrong key fails', async () => {
  const a = await setup(), b = await setup();
  const signature = await a.sign('1x');
  assert.equal(await verifyDiscordRequest({ publicKey: b.publicKey, signature, timestamp: '1', body: 'x' }), false);
});

test('garbage / missing inputs fail without throwing', async () => {
  const { publicKey } = await setup();
  assert.equal(await verifyDiscordRequest({ publicKey, signature: 'zz', timestamp: '1', body: 'x' }), false);
  assert.equal(await verifyDiscordRequest({ publicKey, signature: null, timestamp: '1', body: 'x' }), false);
  assert.equal(await verifyDiscordRequest({ publicKey: undefined, signature: 'aa', timestamp: '1', body: 'x' }), false);
});
