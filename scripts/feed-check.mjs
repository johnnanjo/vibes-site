#!/usr/bin/env node
/* GAS の自動更新（data/tournaments.json＝src:'gas'）と、Googleドライブの一覧（data/inbox/events＝src:'drive'。action は add＝新しい大会の追加／fill＝サイトにある大会 site への結果・会場の追記）のダブルチェック用。lib/feed-check.mjs を参照。
   node scripts/feed-check.mjs --pending            まだ調べていない大会を JSON で出す（同じ日にサイトにある大会も添える）
   node scripts/feed-check.mjs --set <key> ok|ng "理由（どこで確かめたか）"
   node scripts/feed-check.mjs --status             件数だけ */
import fs from 'node:fs';
import { feedKey, readChecks, writeChecks, verdict } from '../lib/feed-check.mjs';
import { loadAll } from '../lib/data.mjs';
/* Googleドライブの一覧（data/inbox/events）のうち、サイトを変えるもの（追加・結果や会場の追記）でチェック待ちのもの。ビルドと同じ読み込みを使う（ログは出さない） */
function driveWaiting() { const log = console.log; console.log = () => {}; try { return loadAll().eventsReport.waiting || []; } catch (e) { return []; } finally { console.log = log; } }
const rd = (f) => { try { return JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8')); } catch { return []; } };
const feed = (rd('tournaments.json') || []).filter((t) => t && t.handle && t.title && t.starts_at);
const checks = readChecks();
const [cmd, a, b, ...rest] = process.argv.slice(2);
if (cmd === '--set') {
  let t = feed.find((x) => feedKey(x) === a);
  if (!t) { const d = driveWaiting().find((x) => x.key === a); if (d) t = { title: d.title, starts_at: d.day }; }
  if (!t) { console.error('その key の大会は、いまの一覧にありません: ' + a); process.exit(1); }
  if (b !== 'ok' && b !== 'ng') { console.error('ok か ng を指定してください'); process.exit(1); }
  const note = rest.join(' ').trim(); if (!note) { console.error('理由（どこで確かめたか）を書いてください'); process.exit(1); }
  checks[a] = { v: b, title: t.title, day: String(t.starts_at).slice(0, 10), note: note.slice(0, 300), at: new Date().toISOString() };
  writeChecks(checks); console.log(b + ': ' + t.title);
} else if (cmd === '--status') {
  const c = { ok: 0, ng: 0, pending: 0 }; for (const t of feed) c[verdict(checks, t)]++; c.drive_pending = driveWaiting().length; console.log(JSON.stringify(c));
} else if (cmd === '--pending') {
  /* サイトにすでにある大会（元データ＋手直し。非表示のものも含む）と同じ日・同じ大会のものは、取り込んでも何も変わらないので出さない（lib/data.mjs の gasFeed と同じ見分け方） */
  const base = rd('tournaments-base.json'); const m = new Map(base.map((x) => [x.handle, x]));
  const dir = new URL('../data/inbox/tournaments/', import.meta.url);
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort() : []) { try { const r = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')); for (const x of Array.isArray(r) ? r : [r]) if (x && x.handle) m.set(x.handle, { ...(m.get(x.handle) || {}), ...x }); } catch {} }
  const site = [...m.values()].filter((x) => x.title && x.starts_at && x.notes !== 'Gemini API自動取得データ');
  const norm = (v) => String(v || '').replace(/[\s　（）()「」・]/g, '').replace(/大会$/, ''), no = (v) => (String(v || '').match(/第\s*\d+\s*回/) || [''])[0].replace(/\s/g, '');
  const dup = (t) => { const day = String(t.starts_at).slice(0, 10), a = norm(t.title); return site.some((x) => String(x.starts_at || '').slice(0, 10) === day && ((no(t.title) && no(x.title) === no(t.title)) || norm(x.title).includes(a.slice(0, 8)) || a.includes(norm(x.title).slice(0, 8)))); };
  const out = feed.filter((t) => verdict(checks, t) === 'pending' && !dup(t)).map((t) => { const day = String(t.starts_at).slice(0, 10); return { key: feedKey(t), title: t.title, day, ends_at: t.ends_at || null, venue_name: t.venue_name || null, organizer: t.organizer || null, winner: t.winner || null, results: t.results || null, source_url: t.source_url || null, same_day_on_site: site.filter((x) => String(x.starts_at || '').slice(0, 10) === day ).map((x) => ({ handle: x.handle, title: x.title, venue_name: x.venue_name || null, winner: x.winner || null })) }; });
  for (const o of out) { o.src = 'gas'; o.action = 'add'; }
  console.log(JSON.stringify(out.concat(driveWaiting()), null, 1));
} else { console.log('使い方: --pending ｜ --set <key> ok|ng "理由" ｜ --status'); }
