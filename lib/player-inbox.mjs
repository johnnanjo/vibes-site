/* 選手情報の登録フォーム（/pages/player-entry）から届いた内容を読む（2026-12-09 運営者「登録してくれたものを自動的にサイトへ反映」「すべてそのまま自動」）。
   フォーム → Make「VIBES 選手情報の登録」（9070126）→ data/inbox/players/pe-*.json。確認なしで載せるので、ここで形だけ整える：
   同意のないもの・名前のないものは捨てる／長さを切る／SNS は記号と英数字だけ／YouTube は youtube のアドレスだけ。
   同じ名前はあとから届いたものが優先。data/player-profiles.json（運営者が確認したもの）に同じ名前があれば、そちらの項目が優先。 */
import fs from 'node:fs';
import path from 'node:path';

const cut = (v, n) => String(v ?? '').replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/[ \t　]+/g, ' ').trim().slice(0, n);
const lines = (v, n, len) => [].concat(Array.isArray(v) ? v : String(v ?? '').split(/\r?\n/)).map((x) => cut(x, len)).filter(Boolean).slice(0, n);
const handle = (v) => { const h = String(v ?? '').trim().replace(/^https?:\/\/(www\.)?(instagram\.com|x\.com|twitter\.com)\//i, '').replace(/^@/, '').replace(/[/?#].*$/, ''); return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : ''; };
const DISCS = { 'ポケット': 'pocket', 'キャロム': 'carom', 'ポケット・キャロム': 'pocket', 'ヘイボール': 'heyball' };

export function cleanEntry(o) {
  if (!o || typeof o !== 'object' || o.consent !== true) return null;
  const name = cut(o.name, 30); if (name.replace(/\s/g, '').length < 2) return null;
  const f = { name };
  for (const [k, n] of [['kana', 40], ['org', 40], ['shop', 40], ['sponsor', 60], ['cls', 40], ['cue', 60], ['shaft', 60], ['tip', 60]]) { const v = cut(o[k], n); if (v && !/^(なし|無し|ー|-)$/.test(v)) f[k] = v; }
  const en = cut(o.en, 40).replace(/[^A-Za-z .'-]/g, '').trim(); if (en) f.en = en.toUpperCase();
  if (o.kind === 'プロ' || o.kind === 'アマチュア') f.kind = o.kind;
  const py = String(o.pro_year ?? '').match(/(19|20)\d\d/); if (py) f.pro_year = py[0];
  const titles = lines(o.titles, 12, 120), world = lines(o.world, 12, 120);
  if (titles.length) f.titles = titles; if (world.length) f.world = world;
  for (const [k, n] of [['best', 200], ['msg', 200]]) { const v = cut(String(o[k] ?? '').replace(/\r?\n/g, ' '), n); if (v) f[k] = v; }
  const ig = handle(o.insta), x = handle(o.x); if (ig) f.insta = ig; if (x) f.x = x;
  const yt = String(o.yt ?? '').trim(); if (/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/[^\s<>"']{1,120}$/.test(yt)) f.yt = yt;
  if (o.feature === 'street') f.feature = 'street';
  f.disc = DISCS[o.disc] || '';
  f.discJa = DISCS[o.disc] ? String(o.disc) : '';
  return f;
}

export function playerInbox(root) {
  const dir = path.join(root, 'data/inbox/players'); const out = new Map(); let n = 0, bad = 0;
  let files = []; try { files = fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort(); } catch (e) {}
  for (const file of files) {
    let o = null; try { o = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')); } catch (e) {}
    const f = cleanEntry(o); if (!f) { bad++; continue; }
    f.from = file; out.set(f.name.replace(/[\s　]/g, ''), f); n++;
  }
  return { map: out, n, bad };
}
