// 公式LINE → Make の振り分け（worker.mjs の lineRoute）の確認。node scripts/test-line-route.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
// worker.mjs は Cloudflare 専用の読み込み（cloudflare:workers）があるので、そこだけ置きかえた写しを読む
const src = fs.readFileSync(fileURLToPath(new URL('../worker.mjs', import.meta.url)), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject {}');
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'line-route-')), 'worker.mjs');
fs.writeFileSync(tmp, src);
const { lineRoute } = await import(pathToFileURL(tmp).href);
const u = { type: 'user', userId: 'U1' };
const txt = t => ({ type: 'message', source: u, message: { type: 'text', text: t } });
const img = { type: 'message', source: u, message: { type: 'image', id: '1' } };
const stk = { type: 'message', source: u, message: { type: 'sticker' } };
const fol = { type: 'follow', source: u };
const grp = { type: 'message', source: { type: 'group', groupId: 'G' }, message: { type: 'text', text: 'シャフト' } };
const r = (events, direct = true) => lineRoute({ destination: 'D', events }, direct);
// 何もしないものは渡さない
for (const ev of [fol, stk, grp, { type: 'unfollow', source: u }, { type: 'postback', source: u }]) assert.equal(r([ev]).to, 'none');
assert.equal(r([]).to, 'none');
assert.equal(r([fol], false).to, 'none');
// デジラボ／シャフトは受付口へそのまま
for (const t of ['デジラボについて', 'DIGITAL LAB の見積', 'digilab', 'スコアボードを使いたい', 'シャフトの注文です', '利用コード']) assert.deepEqual(r([txt(t)]), { to: 'relay', body: null });
// それ以外の文字・写真は直接
assert.deepEqual(r([txt('【大会】12/30 ナインボール')]), { to: 'direct', body: null });
assert.deepEqual(r([img]), { to: 'direct', body: null });
// 直接の届け先が無ければ今までどおり
assert.deepEqual(r([txt('こんにちは')], false), { to: 'relay', body: null });
assert.deepEqual(r([img], false), { to: 'relay', body: null });
// まざっているとき：要らないものだけ外す／デジラボが1つでもあれば全体をそのまま
const mix = r([fol, txt('速報 決勝'), stk]);
assert.equal(mix.to, 'direct');
assert.deepEqual(JSON.parse(mix.body), { destination: 'D', events: [txt('速報 決勝')] });
assert.deepEqual(r([txt('こんにちは'), txt('シャフト')]), { to: 'relay', body: null });
// 読めない中身は今までどおり
assert.deepEqual(lineRoute(null, true), { to: 'relay', body: null });
assert.deepEqual(lineRoute({}, true), { to: 'relay', body: null });
console.log('line route: ok');
