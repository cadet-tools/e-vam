import { createServer } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import webPush from 'web-push';

const { PUSH_RELAY_SECRET, VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
if (!PUSH_RELAY_SECRET || PUSH_RELAY_SECRET.length < 32 || !VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  throw Error('Configure PUSH_RELAY_SECRET and all VAPID settings before starting.');
}
webPush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const digest = value => createHash('sha256').update(value).digest();
const expected = digest('Bearer ' + PUSH_RELAY_SECRET);

function providerEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || url.hash) return false;
    return /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*web\.push\.apple\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com)$/i.test(url.hostname);
  } catch { return false; }
}

const server = createServer(async (req, res) => {
  const end = status => { res.writeHead(status); res.end(); };
  if (req.method === 'GET' && req.url === '/health') { end(200); return; }
  if (req.method !== 'POST' || req.url !== '/push') { end(404); return; }
  if (!timingSafeEqual(expected, digest(req.headers.authorization || ''))) { end(401); return; }
  let body = '', payload;
  try {
    req.setEncoding('utf8');
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 9000) { end(413); return; }
    }
    payload = JSON.parse(body);
  } catch { end(400); return; }
  const { subscription, alert } = payload || {};
  if (!providerEndpoint(subscription?.endpoint) ||
    !/^[A-Za-z0-9_-]{80,100}$/.test(subscription.keys?.p256dh || '') ||
    !/^[A-Za-z0-9_-]{20,30}$/.test(subscription.keys?.auth || '') ||
    !['notifications', 'chat', 'test'].includes(alert?.kind) || typeof alert.account !== 'string' ||
    alert.account.length > 160 || typeof alert.tag !== 'string' || alert.tag.length > 2000) {
    end(400); return;
  }
  try {
    await webPush.sendNotification(subscription, JSON.stringify({account: alert.account, kind: alert.kind, tag: alert.tag}), {
      TTL: 86400, timeout: 8000, urgency: 'normal'
    });
    end(204);
  } catch (error) {
    end([404, 410].includes(error.statusCode) ? 410 : 502);
  }
});
server.requestTimeout = 15000;
server.listen(Number(process.env.PORT || 8080), process.env.HOST || '127.0.0.1');
