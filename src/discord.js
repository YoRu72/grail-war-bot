// Minimal Discord REST helper. Respects 429 retry_after.
const API = 'https://discord.com/api/v10';

export class DiscordError extends Error {
  constructor(status, body, path) {
    super(`Discord ${status} on ${path}: ${typeof body === 'string' ? body : JSON.stringify(body)}`);
    this.status = status; this.body = body; this.code = body?.code;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** auth: 'bot' (uses env.BOT_TOKEN) or 'none' (interaction webhooks, token is in the URL). */
export async function request(env, method, path, body, { auth = 'bot', retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const headers = { 'Content-Type': 'application/json', 'User-Agent': 'GrailWarBot (workers, 0.1)' };
    if (auth === 'bot') headers.Authorization = `Bot ${env.BOT_TOKEN}`;
    const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 429 && attempt < retries) {
      const j = await res.json().catch(() => ({}));
      const wait = Math.min(Math.ceil(((j.retry_after ?? Number(res.headers.get('retry-after')) ?? 1) || 1) * 1000), 15000);
      await sleep(wait);
      continue;
    }
    if (res.status === 204) return null;
    const text = await res.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) throw new DiscordError(res.status, data, path);
    return data;
  }
}

export const sendMessage = (env, channelId, payload) =>
  request(env, 'POST', `/channels/${channelId}/messages`, payload);

export const editMessage = (env, channelId, messageId, payload) =>
  request(env, 'PATCH', `/channels/${channelId}/messages/${messageId}`, payload);

/** Private thread (type 12). Members must be added after creation. */
export const createPrivateThread = (env, channelId, name) =>
  request(env, 'POST', `/channels/${channelId}/threads`, { name, type: 12, invitable: false, auto_archive_duration: 1440 });

export const addThreadMember = (env, threadId, userId) =>
  request(env, 'PUT', `/channels/${threadId}/thread-members/${userId}`);

export async function addThreadMembers(env, threadId, userIds) {
  const failed = [];
  for (const id of userIds) {
    try { await addThreadMember(env, threadId, id); } catch (e) { failed.push({ id, error: String(e.message) }); }
  }
  return failed;
}

export const createDmChannel = (env, userId) =>
  request(env, 'POST', '/users/@me/channels', { recipient_id: userId });

/** Returns {ok:true, message} or {ok:false, error} (DMs closed => code 50007). */
export async function sendDm(env, userId, payload) {
  try {
    const ch = await createDmChannel(env, userId);
    return { ok: true, message: await sendMessage(env, ch.id, payload) };
  } catch (e) {
    return { ok: false, error: e instanceof DiscordError ? (e.code === 50007 ? 'dm_closed' : e.message) : String(e) };
  }
}

export const editOriginalResponse = (env, interactionToken, payload) =>
  request(env, 'PATCH', `/webhooks/${env.APP_ID}/${interactionToken}/messages/@original`, payload, { auth: 'none' });

export const followUp = (env, interactionToken, payload) =>
  request(env, 'POST', `/webhooks/${env.APP_ID}/${interactionToken}`, payload, { auth: 'none' });
