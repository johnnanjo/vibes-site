import fs from 'node:fs';
import path from 'node:path';
import { isSocialFile } from '../lib/social-inbox.mjs';

const INBOX_DIR = 'data/inbox/events';
const TARGET_FILES = ['data/tournaments.json', 'data/tournaments-base.json'];

// 2026-12-08 停止：このスクリプトは、AI がまとめた一覧（ev-*.json）を確認なしで
// data/tournaments-base.json に書き込み、すでにある大会の結果まで上書きしていた
// （12/7〜12/8 に 東日本埼玉・HEYBALL JAPAN OPEN の結果、重複した大会 3件 など）。
// 運営者の決定（2026-12-07「ダブルチェック機能をAIで行う」）により、ev-*.json は
// ビルド（lib/events-import.mjs の gate）が、AI のチェックで ok になったものだけ取り込む。
// ここでは何も書きかえず、ev-*.json も消さない。
console.log('merge-inbox: stopped (events are imported by the build after the AI double-check)');
process.exit(0);

if (!fs.existsSync(INBOX_DIR)) process.exit(0);

const inboxFiles = fs.readdirSync(INBOX_DIR).filter((f) => f.endsWith('.json') && !isSocialFile(f));
if (inboxFiles.length === 0) process.exit(0);

const categoryToGames = {
  carom: '["3cushion"]',
  pocket: '["pocket-other"]',
  heyball: '["heyball"]',
};

const normalizeTitle = (str) =>
  (str || '')
    .replace(/文部科学大臣賞|寛仁親王牌|寬仁親王牌|ADAM JAPAN杯|【.*?】|第\d+回|令和\d+年度|\d{4}/g, '')
    .replace(/[\s・ （）()]/g, '')
    .toLowerCase();

const newItems = [];
for (const file of inboxFiles) {
  const fullPath = path.join(INBOX_DIR, file);
  const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  if (Array.isArray(raw)) newItems.push(...raw);
}

for (const targetPath of TARGET_FILES) {
  if (!fs.existsSync(targetPath)) continue;
  const list = JSON.parse(fs.readFileSync(targetPath, 'utf8'));

  for (const item of newItems) {
    if (!item.title || !item.date) continue;
    const itemKey = normalizeTitle(item.title);

    // 同じ日付(前後1日以内)かつ大会名が類似する既存レコードを検索
    const existing = list.find((t) => {
      const tDate = (t.starts_at || '').slice(0, 10);
      const tKey = normalizeTitle(t.title);
      return tDate === item.date && (tKey.includes(itemKey) || itemKey.includes(tKey));
    });

    if (existing) {
      existing.updatedAt = new Date().toISOString();
      if (item.result_summary) {
        existing.results = item.result_summary;
        const winMatch = item.result_summary.match(/優勝[：:]\s*([^、,／/]+)/);
        if (winMatch && !existing.winner) existing.winner = winMatch[1].trim();
        existing.entry_status = 'closed';
      }
      if (item.venue && (!existing.venue_name || existing.venue_name.includes('未発表') || existing.venue_name.includes('未確認'))) {
        existing.venue_name = item.venue;
      }
    } else {
      const slug = `official-${(item.organization || 'other').toLowerCase()}-${item.date.replace(/-/g, '')}-${Math.random().toString(36).slice(2, 7)}`;
      list.push({
        handle: slug,
        id: `auto-${slug}`,
        updatedAt: new Date().toISOString(),
        title: item.title,
        starts_at: `${item.date}T10:00:00+09:00`,
        ends_at: null,
        date_label: item.date_display || item.date,
        category: 'official',
        organizer: item.organization || 'OTHER',
        shop: null,
        venue_name: item.venue || '会場未確認',
        prefecture: null,
        city: null,
        region: null,
        games: categoryToGames[item.category] || '["other"]',
        classes: '["open"]',
        women_only: null,
        features: null,
        rank: 'other',
        entry_status: item.status === 'completed' ? 'closed' : 'open',
        entry_deadline: null,
        fee_yen: null,
        fee_note: null,
        handicap: null,
        format: null,
        capacity: null,
        apply_method: null,
        contact: null,
        notes: 'Gemini API自動取得データ',
        summary: `${item.date_display || item.date} ${item.title}［${item.organization || ''}］${item.venue || ''}`,
        apply_url: null,
        source_url: item.source_url || null,
        source_name: item.organization || null,
        results: item.result_summary || null,
        winner: item.result_summary ? (item.result_summary.match(/優勝[：:]\s*([^、,／/]+)/)?.[1]?.trim() || null) : null,
        results_url: item.status === 'completed' ? (item.source_url || null) : null,
        source_id: slug,
      });
    }
  }

  fs.writeFileSync(targetPath, JSON.stringify(list, null, 1) + '\n', 'utf8');
}

// 処理済みのinboxファイルを削除
for (const file of inboxFiles) {
  fs.unlinkSync(path.join(INBOX_DIR, file));
}
