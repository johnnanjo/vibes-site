/* Cloudflare Worker: static site (assets) + realtime relay for the scoreboard remote
   + VIBES BILLIARDS DIGITAL LABO (vibesdigilabo.com): shop accounts, login, gated scoreboard pages.
   /api/count/<6-digit room>?role=display|remote  →  WebSocket, relayed inside a Durable Object per room.
   /api/labo/*                                     →  accounts and sessions (Durable Object with SQLite). */
import { DurableObject } from 'cloudflare:workers';

export class CountRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const role = new URL(req.url).searchParams.get('role') === 'display' ? 'display' : 'remote';
    if (this.ctx.getWebSockets().length >= 12) return new Response('room full', { status: 429 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [role]);
    if (role === 'remote') {
      const last = await this.ctx.storage.get('state');
      if (last) pair[1].send(last);
      for (const d of this.ctx.getWebSockets('display')) { try { d.send('{"type":"hello"}'); } catch {} }
    }
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 16000) return;
    const from = this.ctx.getTags(ws)[0];
    if (from === 'display') {
      if (msg.startsWith('{"type":"state"')) await this.ctx.storage.put('state', msg);
      for (const o of this.ctx.getWebSockets('remote')) { try { o.send(msg); } catch {} }
    } else {
      for (const o of this.ctx.getWebSockets('display')) { try { o.send(msg); } catch {} }
    }
  }
  webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'closed'); } catch {} }
  webSocketError(ws) { try { ws.close(1011, 'error'); } catch {} }
}

/* ---------- DIGITAL LABO accounts ---------- */
const DAY = 86400000, SESSION_DAYS = 30;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const randHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
async function pwHash(pw, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}
function same(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i % (b.length || 1)) || 0); return d === 0; }
function newPassword() { const A = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(12)); let s = ''; for (const x of r) s += A[x % A.length]; return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8); }
const ID_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;

export class LaboAccounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, shop TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', expires INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, last_login INTEGER NOT NULL DEFAULT 0, fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sessions (th TEXT PRIMARY KEY, id TEXT NOT NULL, exp INTEGER NOT NULL);`);
  }
  row(id) { return this.sql.exec('SELECT * FROM accounts WHERE id = ?', id).toArray()[0] || null; }
  usable(a, now) { if (!a) return 'none'; if (a.status !== 'active') return 'stopped'; if (a.expires && now > a.expires) return 'expired'; return ''; }
  async login(id, pw) {
    const now = Date.now(); id = String(id || '').trim().toLowerCase(); pw = String(pw || '');
    const a = this.row(id);
    if (!a) { await pwHash(pw, 'x'); return { ok: false, error: 'IDかパスワードが違います。' }; }
    if (a.lock_until > now) return { ok: false, error: '何度も間違えたため、15分間ログインできません。' };
    if (!same(await pwHash(pw, a.salt), a.hash)) {
      const fails = a.fails + 1; this.sql.exec('UPDATE accounts SET fails = ?, lock_until = ? WHERE id = ?', fails >= 8 ? 0 : fails, fails >= 8 ? now + 15 * 60000 : 0, id);
      return { ok: false, error: 'IDかパスワードが違います。' };
    }
    const why = this.usable(a, now);
    if (why === 'stopped') return { ok: false, error: 'このアカウントは停止中です。運営にお問い合わせください。' };
    if (why === 'expired') return { ok: false, error: '利用期間が終了しました。運営にお問い合わせください。' };
    const token = randHex(32);
    this.sql.exec('DELETE FROM sessions WHERE exp < ?', now);
    this.sql.exec('INSERT INTO sessions (th, id, exp) VALUES (?, ?, ?)', await sha256(token), id, now + SESSION_DAYS * DAY);
    this.sql.exec('UPDATE accounts SET fails = 0, lock_until = 0, last_login = ? WHERE id = ?', now, id);
    return { ok: true, token, id, shop: a.shop, expires: a.expires };
  }
  async session(token) {
    if (!token || !/^[0-9a-f]{64}$/.test(token)) return { ok: false };
    const now = Date.now(), s = this.sql.exec('SELECT * FROM sessions WHERE th = ?', await sha256(token)).toArray()[0];
    if (!s || s.exp < now) return { ok: false };
    const a = this.row(s.id), why = this.usable(a, now);
    if (why) return { ok: false, why };
    return { ok: true, id: a.id, shop: a.shop, expires: a.expires };
  }
  async logout(token) { if (token) this.sql.exec('DELETE FROM sessions WHERE th = ?', await sha256(token)); return { ok: true }; }
  async password(token, oldPw, newPw) {
    const s = await this.session(token); if (!s.ok) return { ok: false, error: 'ログインし直してください。' };
    newPw = String(newPw || ''); if (newPw.length < 8 || newPw.length > 72) return { ok: false, error: '新しいパスワードは8文字以上にしてください。' };
    const a = this.row(s.id); if (!same(await pwHash(String(oldPw || ''), a.salt), a.hash)) return { ok: false, error: '今のパスワードが違います。' };
    const salt = randHex(16); this.sql.exec('UPDATE accounts SET salt = ?, hash = ? WHERE id = ?', salt, await pwHash(newPw, salt), a.id);
    this.sql.exec('DELETE FROM sessions WHERE id = ? AND th != ?', a.id, await sha256(token));
    return { ok: true };
  }
  async admin(op, d) {
    const now = Date.now(); d = d || {};
    const pub = (a) => ({ id: a.id, shop: a.shop, status: a.status, expires: a.expires, note: a.note, created: a.created, last_login: a.last_login });
    if (op === 'list') return { ok: true, now, accounts: this.sql.exec('SELECT * FROM accounts ORDER BY created DESC').toArray().map(pub) };
    const id = String(d.id || '').trim().toLowerCase();
    if (op === 'create') {
      if (!ID_RE.test(id)) return { ok: false, error: 'IDは半角の英小文字・数字・ハイフンで、3〜32文字にしてください。' };
      const shop = String(d.shop || '').trim().slice(0, 40); if (!shop) return { ok: false, error: '店名を入れてください。' };
      if (this.row(id)) return { ok: false, error: 'このIDは、すでに使われています。' };
      const days = Math.max(0, Math.min(3650, parseInt(d.days, 10) || 0)), pw = newPassword(), salt = randHex(16);
      this.sql.exec('INSERT INTO accounts (id, shop, salt, hash, expires, note, created) VALUES (?, ?, ?, ?, ?, ?, ?)', id, shop, salt, await pwHash(pw, salt), days ? now + days * DAY : 0, String(d.note || '').slice(0, 200), now);
      return { ok: true, account: pub(this.row(id)), password: pw };
    }
    const a = this.row(id); if (!a) return { ok: false, error: 'アカウントが見つかりません。' };
    if (op === 'update') {
      if (typeof d.shop === 'string' && d.shop.trim()) this.sql.exec('UPDATE accounts SET shop = ? WHERE id = ?', d.shop.trim().slice(0, 40), id);
      if (typeof d.note === 'string') this.sql.exec('UPDATE accounts SET note = ? WHERE id = ?', d.note.slice(0, 200), id);
      if (d.status === 'active' || d.status === 'stopped') { this.sql.exec('UPDATE accounts SET status = ? WHERE id = ?', d.status, id); if (d.status === 'stopped') this.sql.exec('DELETE FROM sessions WHERE id = ?', id); }
      if (d.expires === 0 || (Number.isFinite(d.expires) && d.expires > 0)) this.sql.exec('UPDATE accounts SET expires = ? WHERE id = ?', Math.floor(d.expires), id);
      if (Number.isFinite(d.addDays) && d.addDays) { const base = Math.max(a.expires || now, now); this.sql.exec('UPDATE accounts SET expires = ? WHERE id = ?', base + Math.floor(d.addDays) * DAY, id); }
      return { ok: true, account: pub(this.row(id)) };
    }
    if (op === 'reset') { const pw = newPassword(), salt = randHex(16); this.sql.exec('UPDATE accounts SET salt = ?, hash = ?, fails = 0, lock_until = 0 WHERE id = ?', salt, await pwHash(pw, salt), id); this.sql.exec('DELETE FROM sessions WHERE id = ?', id); return { ok: true, account: pub(this.row(id)), password: pw }; }
    return { ok: false, error: 'unknown op' };
  }
}

const LABO_HOSTS = new Set(['vibesdigilabo.com', 'www.vibesdigilabo.com', 'labo.localhost']);
const LABO_PAGES = { '/': '/labo', '/login': '/labo/login', '/admin': '/labo/admin', '/account': '/labo/account' };
const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
const cookieOf = (req) => { const m = /(?:^|;\s*)labo_s=([0-9a-f]{64})/.exec(req.headers.get('cookie') || ''); return m ? m[1] : ''; };
const setCookie = (token, age) => `labo_s=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
/* the landing page is shown only to the owner (someone who has entered ADMIN_KEY on /admin) until the public opening */
const ownerToken = async (env) => { if (!env.ADMIN_KEY) return ''; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.ADMIN_KEY + '|labo-owner-view')); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const isOwner = async (req, env) => { const t = await ownerToken(env), m = /(?:^|;\s*)labo_o=([0-9a-f]{64})/.exec(req.headers.get('cookie') || ''); return !!t && !!m && same(m[1], t); };
const noStore = (res) => { const h = new Headers(res.headers); h.set('cache-control', 'no-store'); h.set('x-robots-tag', 'noindex'); h.delete('etag'); return new Response(res.body, { status: res.status, headers: h }); };
async function laboHome(req, env, url) { return noStore(await asset(env, req, url, (await isOwner(req, env)) ? '/labo' : '/labo/closed')); }
const accounts = (env) => env.LABO.get(env.LABO.idFromName('main'));

async function laboApi(req, env, url) {
  const p = url.pathname.slice('/api/labo/'.length), db = accounts(env);
  if (req.method === 'GET' && p === 'me') { const s = await db.session(cookieOf(req)); return json(s.ok ? s : { ok: false }); }
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const origin = req.headers.get('origin'); if (origin && origin !== url.origin) return json({ ok: false, error: 'origin' }, 403);
  let d = {}; try { d = await req.json(); } catch { return json({ ok: false, error: 'bad request' }, 400); }
  if (p === 'login') { const r = await db.login(d.id, d.pw); if (!r.ok) return json(r, 401); const { token, ...rest } = r; return json(rest, 200, { 'set-cookie': setCookie(token, SESSION_DAYS * 86400) }); }
  if (p === 'logout') { await db.logout(cookieOf(req)); return json({ ok: true }, 200, { 'set-cookie': setCookie('x', 0) }); }
  if (p === 'password') return json(await db.password(cookieOf(req), d.old, d.new));
  if (p === 'owner') {
    if (!env.ADMIN_KEY) return json({ ok: false, error: '管理キー（ADMIN_KEY）が、まだ設定されていません。' }, 503);
    if (!same(String(d.key || ''), env.ADMIN_KEY)) return json({ ok: false, error: '管理キーが違います。' }, 401);
    return json({ ok: true }, 200, { 'set-cookie': `labo_o=${await ownerToken(env)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}` });
  }
  if (p === 'admin') {
    if (!env.ADMIN_KEY) return json({ ok: false, error: '管理キー（ADMIN_KEY）が、まだ設定されていません。' }, 503);
    if (!same(req.headers.get('x-admin-key') || '', env.ADMIN_KEY)) return json({ ok: false, error: '管理キーが違います。' }, 401);
    return json(await db.admin(d.op, d));
  }
  return json({ ok: false, error: 'not found' }, 404);
}

async function asset(env, req, url, path) { const u = new URL(url); u.pathname = path; u.search = ''; return env.ASSETS.fetch(new Request(u, { method: 'GET', headers: req.headers })); }
async function html(res, fn) { if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res; const h = new Headers(res.headers); h.set('cache-control', 'no-store'); h.delete('etag'); h.delete('content-length'); return new Response(fn(await res.text()), { status: 200, headers: h }); }

/* pre = '' on vibesdigilabo.com; '/labo' when the same site is reached under a path on the preview host (until the domain is on Cloudflare) */
async function laboSite(req, env, url, pre = '') {
  let p = (url.pathname.slice(pre.length).replace(/\/+$/, '')) || '/';
  if (!pre && p === '/') return laboHome(req, env, url);
  if (!pre && LABO_PAGES[p]) return asset(env, req, url, LABO_PAGES[p]);
  const app = /^\/pages\/count(-3c|-pocket|-remote|-cam|-live)?$/.exec(p);
  if (app) {
    const gated = (!app[1] || app[1] === '-3c' || app[1] === '-pocket') && url.searchParams.get('mir') !== '1'; /* mir=1 = the tablet's mirror of a monitor; it only draws what a room sends */
    let s = null;
    if (gated) { s = await accounts(env).session(cookieOf(req)); if (!s.ok) return Response.redirect(url.origin + pre + '/login?next=' + encodeURIComponent(url.pathname + url.search) + (s.why ? '&why=' + s.why : ''), 302); }
    const boot = `<script>window.LABO=${JSON.stringify(s ? { id: s.id, shop: s.shop, expires: s.expires, pre } : { pre }).replace(/</g, '\\u003c')}</script>`;
    return html(await asset(env, req, url, p), (t) => t.split('https://vibesbilliards.com/pages/count').join('\u0001A').split('vibesbilliards.com/pages/count').join('\u0001B').split('/pages/count').join(pre + '/pages/count')
      .split('\u0001A').join(url.origin + pre + '/pages/count').split('\u0001B').join(url.host + pre + '/pages/count')
      .split('/img/vibes-logo-t.png').join('/img/vibes-digilabo-t.png').replace('<head>', '<head>' + boot + '<style>.lab,.mlogo span,.top>b{display:none!important}</style>'));
  }
  if (pre) return env.ASSETS.fetch(req);
  if (/^\/labo(\/(index(\.html)?)?)?$/.test(url.pathname)) return Response.redirect(url.origin + '/', 302);
  if (/^\/(img|js|css|fonts|labo)\//.test(url.pathname) || /^\/(sw-count\.js|count-3c\.webmanifest|favicon\.ico|robots\.txt)$/.test(url.pathname)) return env.ASSETS.fetch(req);
  return Response.redirect(url.origin + '/', 302);
}

/* YouTube search for the tablet's YouTube screen. Needs the secret YT_KEY (a YouTube Data API v3 key). Only our own pages may call it, and answers are cached for a day because the free quota is about 100 searches a day. */
const YT_ORIGINS = /^https:\/\/(vibesbilliards\.com|www\.vibesbilliards\.com|vibesdigilabo\.com|www\.vibesdigilabo\.com|[a-z0-9-]+\.quiet-darkness-2185\.workers\.dev)$|^http:\/\/(localhost|127\.0\.0\.1|labo\.localhost)(:\d+)?$/;
async function ytSearch(req, env, url, ctx) {
  const origin = req.headers.get('origin') || '', cors = YT_ORIGINS.test(origin) ? { 'access-control-allow-origin': origin, vary: 'origin' } : {};
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET', 'access-control-max-age': '86400' } });
  if (origin && !YT_ORIGINS.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  if (!origin && !YT_ORIGINS.test(url.origin)) return json({ ok: false, error: 'origin' }, 403);
  if (!env.YT_KEY) return json({ ok: false, error: 'nokey' }, 503, cors);
  const q = (url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (q.length < 2) return json({ ok: false, error: 'short' }, 400, cors);
  const key = new Request('https://yt-cache.invalid/search?q=' + encodeURIComponent(q.toLowerCase())), cache = caches.default;
  let hit = await cache.match(key);
  if (!hit) {
    const api = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=12&regionCode=JP&relevanceLanguage=ja&safeSearch=moderate&q=' + encodeURIComponent(q) + '&key=' + encodeURIComponent(env.YT_KEY);
    const r = await fetch(api); if (!r.ok) return json({ ok: false, error: r.status === 403 ? 'quota' : 'api' }, 502, cors);
    const d = await r.json(), items = (d.items || []).filter((x) => x.id && /^[A-Za-z0-9_-]{11}$/.test(x.id.videoId || '')).map((x) => ({ id: x.id.videoId, t: String((x.snippet && x.snippet.title) || '').slice(0, 120), c: String((x.snippet && x.snippet.channelTitle) || '').slice(0, 60), live: x.snippet && x.snippet.liveBroadcastContent === 'live' ? 1 : 0 }));
    hit = new Response(JSON.stringify({ ok: true, items }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
    ctx.waitUntil(cache.put(key, hit.clone()));
  }
  const h = new Headers(hit.headers); Object.entries(cors).forEach(([k, v]) => h.set(k, v)); h.set('cache-control', 'no-store');
  return new Response(hit.body, { status: 200, headers: h });
}

/* BoardQuota: left from the blackboard-photo reader that /pages/3c-self-data had for one day (2026-11-23; the operator dropped the photo feature the same day).
   Nothing calls it now. The class stays because Cloudflare already created it (migration v3); removing it needs a deleted_classes migration. */
export class BoardQuota extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS uses (day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, k))');
  }
  take(day, who, perIp, perDay) {
    this.sql.exec('DELETE FROM uses WHERE day < ?', day);
    const n = (k) => { const r = this.sql.exec('SELECT n FROM uses WHERE day = ? AND k = ?', day, k).toArray()[0]; return r ? r.n : 0; };
    if (n('*') >= perDay) return 'day';
    if (n(who) >= perIp) return 'ip';
    for (const k of ['*', who]) this.sql.exec('INSERT INTO uses (day, k, n) VALUES (?, ?, 1) ON CONFLICT (day, k) DO UPDATE SET n = n + 1', day, k);
    return '';
  }
}

// ================= 公式LINE に届いたメッセージを、運営者の LINE へ転送 =================
// 2026-11-28 運営者「公式LINEに来たLINEを私のLINEに転送して欲しい」。
// LINE の Webhook の届け先をここ（/api/line/hook）にする。届いた1対1のメッセージを運営者の LINE へ送り（公式LINEの友だちには届かない）、
// 同じ中身を今までの受付（Make）へもそのまま渡す＝自動の返信やハウストーナメント受付は今までどおり。
// 設定は Cloudflare の「シークレット」4つ（値はリポジトリに置かない）：LINE_SECRET（チャネルシークレット）／LINE_TOKEN（チャネルアクセストークン）／
// LINE_OWNER（転送先＝運営者のユーザーID）／LINE_RELAY（今までの受付のアドレス。空なら渡さない）。2026-12-24 から5つ目 LINE_RELAY_HT（ハウストーナメント受付のアドレス。空でもよい）。
const LINE_KIND = { image: '画像', video: '動画', audio: '音声', file: 'ファイル', location: '位置情報', sticker: 'スタンプ' };
export function lineForwardText(ev, name) {
  const m = ev.message || {};
  const who = (name ? name + ' さん' : '友だち') + 'から';
  if (m.type === 'text') return '📩 公式LINEに届きました\n' + who + '\n\n' + String(m.text || '').slice(0, 4500);
  const k = LINE_KIND[m.type] || 'メッセージ';
  return '📩 公式LINEに' + k + 'が届きました\n' + who + (m.type === 'location' && m.address ? '\n\n' + m.address : '') + '\n\n→ 中身は LINE公式アカウントのチャットで確認してください。';
}
// Make へ渡す前の振り分け（2026-12-24。Make のクレジットの節約。運営者が了承）。Make の2本は中身を変えていない。
// ①どちらのシナリオも何もしないもの（友だち追加・ブロック・スタンプ・動画・グループの発言など＝1対1の文字と写真以外）は、Make へ渡さない。
// ②「デジラボ／シャフト」の文字（受付口のシナリオが通知・返信するもの。下の正規表現は受付口のフィルターと同じ）は、今までどおり受付口（LINE_RELAY）へそのまま。
// ③それ以外の文字・写真は、受付口は素通しするだけなので、LINE_RELAY_HT（ハウストーナメント受付のアドレス）が入っていれば、そこへ直接渡す。入っていなければ今までどおり受付口へ。
// 読めない中身は、今までどおり受付口へそのまま渡す（安全側）。
const LINE_DESK = /デジラボ|デジタル\s*ラボ|[Dd][Ii][Gg][Ii][Tt][Aa][Ll]\s*[Ll][Aa][Bb]|[Dd][Ii][Gg][Ii]\s*[Ll][Aa][Bb]|デジタルカウント|スコアボード|利用コード|見積|シャフト/;
const lineUseful = ev => !!ev && ev.type === 'message' && !!ev.source && ev.source.type === 'user' && !!ev.message && (ev.message.type === 'text' || ev.message.type === 'image');
export function lineRoute(d, hasDirect) {
  if (!d || !Array.isArray(d.events)) return { to: 'relay', body: null };
  const use = d.events.filter(lineUseful);
  if (!use.length) return { to: 'none', body: null };
  if (!hasDirect || use.some(ev => ev.message.type === 'text' && LINE_DESK.test(String(ev.message.text || '')))) return { to: 'relay', body: null };
  return { to: 'direct', body: use.length === d.events.length ? null : JSON.stringify({ ...d, events: use }) };
}
async function lineSignOk(env, body, sig) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.LINE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  let b = ''; for (const x of mac) b += String.fromCharCode(x);
  return same(btoa(b), String(sig || ''));
}
async function lineForward(env, events) {
  const h = { Authorization: 'Bearer ' + env.LINE_TOKEN };
  for (const ev of events) {
    const src = ev.source || {};
    if (ev.type !== 'message' || src.type !== 'user' || !src.userId || src.userId === env.LINE_OWNER) continue; // 運営者本人が送ったものは転送しない
    let name = '';
    try { const r = await fetch('https://api.line.me/v2/bot/profile/' + src.userId, { headers: h }); if (r.ok) name = String((await r.json()).displayName || '').slice(0, 40); } catch (e) {}
    await fetch('https://api.line.me/v2/bot/message/push', { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ to: env.LINE_OWNER, messages: [{ type: 'text', text: lineForwardText(ev, name) }] }) }).catch(() => {});
  }
}
async function lineHook(req, env, ctx) {
  const ready = !!(env.LINE_SECRET && env.LINE_TOKEN && env.LINE_OWNER);
  if (req.method !== 'POST') { // 設定が入ったかを見るだけ（値は出さない）。bot＝トークンがどの公式LINEのものか（@から始まる公開のID）
    let bot = ''; if (env.LINE_TOKEN) { try { const r = await fetch('https://api.line.me/v2/bot/info', { headers: { Authorization: 'Bearer ' + env.LINE_TOKEN } }); bot = r.ok ? String((await r.json()).basicId || '') : 'token_rejected'; } catch (e) { bot = 'error'; } }
    return json({ ok: true, ready, relay: !!env.LINE_RELAY, direct: !!env.LINE_RELAY_HT, route: 2, bot });
  }
  if (!env.LINE_SECRET) return json({ ok: false }, 503);
  const body = await req.text(), sig = req.headers.get('x-line-signature');
  if (!(await lineSignOk(env, body, sig))) return json({ ok: false }, 401);
  let d = null; try { d = JSON.parse(body); } catch (e) {}
  const rt = lineRoute(d, !!env.LINE_RELAY_HT);
  const to = rt.to === 'direct' ? env.LINE_RELAY_HT : rt.to === 'relay' ? env.LINE_RELAY : '';
  if (to) ctx.waitUntil(fetch(to, { method: 'POST', headers: { 'content-type': 'application/json', 'x-line-signature': sig }, body: rt.body == null ? body : rt.body }).catch(() => {}));
  if (ready && d && Array.isArray(d.events)) ctx.waitUntil(lineForward(env, d.events).catch(() => {}));
  return json({ ok: true });
}
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === '/api/line/hook') return lineHook(req, env, ctx);
    if (url.pathname === '/api/yt/search') return ytSearch(req, env, url, ctx);
    const m = url.pathname.match(/^\/api\/count\/(\d{6})$/);
    if (m) return env.COUNT_ROOM.get(env.COUNT_ROOM.idFromName(m[1])).fetch(req);
    if (url.pathname.startsWith('/api/labo/')) return laboApi(req, env, url);
    if (LABO_HOSTS.has(url.hostname)) return laboSite(req, env, url);
    if (/^\/labo(\/(index(\.html)?)?)?$/.test(url.pathname)) return laboHome(req, env, url);
    if (url.pathname.startsWith('/labo/pages/count')) return laboSite(req, env, url, '/labo');
    return env.ASSETS.fetch(req);
  },
};
