/* GAS の自動更新（data/tournaments.json。AI がまとめた一覧）のダブルチェック（2026-12-07 運営者「ダブルチェック機能をAIで行うのが良い」）。
   きっかけ＝実在しない大会・まちがった結果がそのままサイトに出た（12/5「第37回全日本14-1」ほか）。
   一覧の1件ごとに「中身の指紋」（大会名・日付・会場・優勝・結果）を作り、data/feed-check.json に ok と書かれたものだけをサイトに取り込む。
   まだ調べていないもの（pending）と ng は取り込まない。中身が変わると指紋も変わる＝もう一度チェックが要る。 */
import fs from 'node:fs';
import crypto from 'node:crypto';

const FILE = new URL('../data/feed-check.json', import.meta.url);
const n = (v) => String(v == null ? '' : v).normalize('NFKC').replace(/[\s　]/g, '');
export const feedKey = (t) => crypto.createHash('sha1').update([n(t.title), String(t.starts_at || '').slice(0, 10), n(t.venue_name), n(t.winner), n(t.results)].join('|')).digest('hex').slice(0, 16);
export function readChecks() { try { const o = JSON.parse(fs.readFileSync(FILE, 'utf8')); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } }
export function writeChecks(o) { const s = {}; for (const k of Object.keys(o).sort((a, b) => String(o[a].day || '').localeCompare(String(o[b].day || '')) || a.localeCompare(b))) s[k] = o[k]; fs.writeFileSync(FILE, JSON.stringify(s, null, 1) + '\n'); }
export const verdict = (checks, t) => { const c = checks[feedKey(t)]; return c && (c.v === 'ok' || c.v === 'ng') ? c.v : 'pending'; };
