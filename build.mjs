// VIBES BILLIARDS static site builder. `node build.mjs` → dist/
import { labSvg } from './lib/lab-svg.mjs';
import { featureStreet, STREET_SAMPLE } from './lib/feature-street.mjs';
import { playerInbox } from './lib/player-inbox.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { esc, write, copyDir, md, mdJa, ymdJa, wdEn, wdOf, wdJa, addDays, daysBetween, hm, svg, ball, trunc, SITE, LINE_ADD, LINE_ID, EMAIL } from './lib/util.mjs';
import { loadAll, GAME, CLS, FEAT, ENTRY, ORG, DISC } from './lib/data.mjs';
import { page, LANGS, VER, TOOLS } from './lib/layout.mjs';
import { buildLabCourses } from './lib/3c-lab-courses.mjs';
import { pageData as labPositions } from './scripts/lab-positions.mjs';
import { tRow, rRow, nRow, pCard, nextOfficial, oRow, todayBlock, transitBlock, discTiles, shopCta, dayGroup, catBadge, gamesLabel, classLabel, fdot } from './lib/parts.mjs';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const DIST = path.join(ROOT, 'dist');
const THEME = path.join(ROOT, 'legacy');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
copyDir(path.join(ROOT, 'static'), DIST);
// Annual review: join the five binary parts in order for a single seekable MP4.
{
  const parts = ['00','01','02','03','04'].map(id =>
    fs.readFileSync(path.join(ROOT, 'media-src/vibes-2026-3c', id + '.part')));
  fs.mkdirSync(path.join(DIST, 'media'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'media/vibes-2026-3c.mp4'), Buffer.concat(parts));
}

const D = loadAll();
const { tours, shops, articles, pages, players, today, config } = D;
const out = new Map(); // url -> html (Japanese); locale copies are made at the end
const put = (url, html) => out.set(url, typeof html === 'string' ? { html } : html);

const upcoming = tours.filter((t) => t.upcoming);
const official = upcoming.filter((t) => t.cat === 'official' && !t.dead && t.d >= today);
// 開催日は変えず、結果の並びと表示には結果日（未指定なら最終日）を使う。
const hasImgs = t => Array.isArray(t.result_images) && t.result_images.length > 0;
const hasResult = t => t.winner || t.results || hasImgs(t);
const resultDay = t => t.resultDate || (t.end && t.end <= today ? t.end : t.d);
const byResult = (a,b) => resultDay(b).localeCompare(resultDay(a)) ||
  (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) || a.url.localeCompare(b.url);
const completed = tours.filter(t => !t.dead && t.d <= today && resultDay(t) <= today && hasResult(t)).sort(byResult);
const currentArticles = articles.filter(a => a.date && a.date <= today && Date.parse(a.publishedAt) <= Date.now());
const reports = currentArticles.filter(a => a.resultCard && a.resultDate && a.resultDate <= today)
  .map(a => ({ ...a.resultCard, d:a.resultDate, updatedAt:a.publishedAt, url:a.url, cat:'official', badge:'海外' }));
const withResults = [...completed, ...reports].sort(byResult).map(t => ({ ...t, resultDate:resultDay(t) }));
const byDay = (list) => { const m = new Map(); for (const t of list) { if (!m.has(t.d)) m.set(t.d, []); m.get(t.d).push(t); } return m; };
const blogs = { news: 'NEWS / 大会情報', results: '試合結果', 'house-tournament': 'ハウストーナメント', live: '試合速報' };
const artsOf = (b) => currentArticles.filter((a) => a.blog === b);
const cur = { news: 'n', results: 'r', 'house-tournament': 't', live: 'l' };

const tv = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/tv.json'), 'utf8'));
const broadcast = tv.next;
function watchBroadcast() {
  if (!broadcast?.watchUrl) return '';
  const label = today === broadcast.date ? 'ライブ配信中' : '配信映像';
  return `<a class="btn btn-lime" href="${esc(broadcast.watchUrl)}"><span data-live-date="${esc(broadcast.date)}">${label}</span>｜${esc(broadcast.shortTitle || broadcast.title)}をYouTubeで見る</a>`;
}

/* ================= HOME ================= */
function latestUpdates() {
  const rows = [];
  const linked = new Map(completed.filter(t => t.resultArticle).map(t => [t.resultArticle,t]));
  const active = new Set(currentArticles.map(a => a.handle));
  const used = new Set();
  for (const a of currentArticles) {
    if (!['live','news'].includes(a.blog) || /^【更新情報】/.test(a.title) || active.has(a.supersededBy)) continue;
    const t = linked.get(a.handle);
    const d = t ? resultDay(t) : a.resultDate || a.date;
    if (d > today || d < addDays(today, t || a.resultDate ? -7 : -2)) continue;
    if (t) used.add(t.url);
    rows.push({ d, url:a.url, title:a.title, updatedAt:a.publishedAt });
  }
  for (const t of completed) {
    if (resultDay(t) < addDays(today, -7) || used.has(t.url)) continue;
    rows.push({ d:resultDay(t), url:t.url, title:t.title + (t.winner ? '｜優勝 ' + t.winner : '｜試合結果を掲載'), updatedAt:t.updatedAt });
  }
  return rows.sort(byResult);
}
const updates = latestUpdates();
function homeTicker(homeNew) {
  const items = [], seen = new Set();
  function add(href, label) {
    if (!href || !label || seen.has(href) || items.length >= 24) return;
    seen.add(href);
    items.push(`<a href="${esc(href)}">${esc(label)}</a>`);
  }
  for (const a of updates) add(a.url, Number(a.d.slice(5,7)) + '/' + Number(a.d.slice(8)) + ' ' + a.title);
  for (const n of homeNew) if (!completed.some(t => t.url === n.href)) add(n.href, n.label + (n.note ? '｜' + n.note : ''));
  if (!items.length) return '';
  return `<div class="vb-ticker" role="region" aria-label="最新の試合速報と大会情報">
    <a class="vb-ticker-label" href="/blogs/live">速報</a>
    <div class="vb-ticker-window"><div class="vb-ticker-track"><div>${items.join('')}</div></div></div>
    <button type="button" hidden aria-label="速報を一時停止">Ⅱ</button>
  </div>`;
}

/* 2026-12-25 運営者指定：年間予定表をトップとNEWS一覧から直接見られるようにする。 */
function annualScheduleBanner() {
  const item = artsOf('news').find(a => a.handle === 'news-20261225-kanto-annual-schedule-2027');
  if (!item) return '';
  return `<section class="sec annual-schedule-sec" aria-label="2027年 年間大会スケジュール">
<a class="annual-schedule-banner" href="${esc(item.url)}">
  <span class="annual-schedule-preview"><img src="/media/schedule/VIBES_2027_annual_schedule.webp" width="4210" height="2977" alt="" loading="lazy" decoding="async"></span>
  <span class="annual-schedule-copy">
    <span class="annual-schedule-kicker">関東地区・全国大会 ｜ 全51大会</span>
    <strong class="annual-schedule-title">2027年 年間大会スケジュール</strong>
    <span class="annual-schedule-summary">日程・参加費・締切を月別に確認。印刷用PDFも掲載。</span>
    <span class="annual-schedule-cta">スケジュールを見る ›</span>
  </span>
</a></section>`;
}

/* 2026年末年始限定特集。期限後のビルドではトップの枠だけ非表示、記事は保存する。 */
function holidayGuideBanner() {
  if (today < '2026-12-30' || today > '2027-01-03') return '';
  const item = artsOf('news').find(a => a.handle === 'year-end-new-year-billiards-2026-2027');
  if (!item || !Number.isSafeInteger(item.holidayCount) || !Number.isSafeInteger(item.holidayPrefCount) || item.holidayCount < 1 || item.holidayPrefCount < 1) return '';
  return `<section aria-label="年末年始のビリヤード場営業特集" class="holiday-feature">
<style>
.holiday-feature{margin:0 0 16px}
.holiday-feature a{box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:14px;padding:19px 20px;border:1px solid #5D7050;border-radius:16px;text-decoration:none;background:radial-gradient(circle at 95% 10%,#38543A,transparent 70%),linear-gradient(120deg,#171A22,#23392A);color:#fff}
.holiday-feature .holiday-copy{display:grid;gap:6px;min-width:0}
.holiday-feature .holiday-tag{color:#C0FC09;font-size:12px;font-weight:900;letter-spacing:.12em}
.holiday-feature strong{font-size:clamp(23px,4.4vw,39px);line-height:1.22;font-weight:900;color:white;word-break:normal}
.holiday-feature small{color:#E2E7D9;font-size:13px;font-weight:700;line-height:1.45}
.holiday-feature .holiday-cta{display:block;flex:0 0 auto;padding:10px 14px;border-radius:100px;background:#C0FC09;color:#171A22;font-weight:900;font-size:13px;white-space:nowrap}
.holiday-feature a:focus-visible{outline:3px solid #C0FC09;outline-offset:3px}
@media(max-width:520px){.holiday-feature a{align-items:flex-start;flex-direction:column;padding:15px;gap:10px}.holiday-feature strong{font-size:clamp(22px,6vw,30px)}.holiday-feature .holiday-cta{padding:7px 12px}}
</style>
<a href="${esc(item.url)}"><span class="holiday-copy"><span class="holiday-tag">SPECIAL ｜ 12/31〜1/3</span><strong>年末年始 ビリヤード場営業特集</strong><small>公式情報を確認：${item.holidayPrefCount}都道府県・${item.holidayCount}店舗<br>大晦日・元日・三が日の営業時間</small></span><span class="holiday-cta">お店を探す ›</span></a></section>`;
}

function home() {
  const [first, highlight] = official;
  const n1 = official.find((t) => t.homeNextOfficial === true && t.d === first?.d) || first;
  const n2 = official.find((t) => t !== n1 && t.homeHighlight === true && t.d === first?.d)
    || (highlight === n1 ? first : highlight);
  const days = [...byDay(upcoming.filter((t) => t.d >= today && t.d <= addDays(today, 13))).entries()].slice(0, 7);
  const firstWeekend = days.find(([d]) => [0, 6].includes(wdOf(d)))?.[0] || days[0]?.[0];
  const recentOff = withResults.filter(t => t.cat !== 'house').slice(0, 8);
  const lastDay = recentOff[0]?.resultDate;
  const housePending = tours.filter((t) => t.cat === 'house' && !hasResult(t) && t.end < today && t.end >= addDays(today, -7) && !t.dead).length;
  /* 2026-12-06 operator: 「トップの NEW に最新の結果をアップするようにして」. The newest official results (or a result sheet posted for a tournament still in play) from the last 10 days go to the top of NEW, two at most; the hand-kept list in config.homeNew follows. */
  const recentResults = completed.filter(t => t.cat !== 'house' && resultDay(t) >= addDays(today, -10))
    .map((t) => ({ label: String(t.title).replace(/^【[^】]*】\s*/, ''), date:resultDay(t), note: t.winner ? `${md(resultDay(t))} 試合結果｜優勝 ${String(t.winner).trim()}` : (hasImgs(t) && t.result_images[0].label ? `試合結果｜${String(t.result_images[0].label).split('｜')[0]}` : '試合結果を掲載'), href: '/pages/tournament/' + t.handle }));
  /* 2026-12-11 operator: 「NEWの一番上に出して」＝homeNew の項目に top:true を付けると、自動の試合結果より上に出る */
  // 組合せ案内と同じ大会の結果が入ったら、NEWには結果だけを出す。
  const newRes = recentResults.slice(0, 2);
  // 自動枠の2件から外れた大会も、固定の組合せ告知に戻さない。
  const hn = (config.homeNew || []).flatMap((n) => {
    if (newRes.some((r) => r.href === n.href)) return [];
    if (!/組合せ|組み合わせ|組み分け/.test(n.label)) return [n];
    const result = recentResults.find((r) => r.href === n.href);
    if (result) return [{ ...result, top: n.top }];
    return completed.some((t) => '/pages/tournament/' + t.handle === n.href) ? [] : [n];
  });
  const newsLinks = currentArticles.filter(a => a.blog === 'news' && a.homeNote && a.date >= addDays(today, -2) && !a.supersededBy)
    .map(a => ({ date:a.date, label:a.title, href:a.url, note:a.homeNote }));
  const resultLinks = [...hn.filter(n => n.date && n.top), ...newsLinks, ...newRes, ...hn.filter(n => n.date && !n.top)]
    .sort((a,b) => b.date.localeCompare(a.date));
  const homeNew = [...hn.filter(n => n.top && !n.date), ...resultLinks, ...hn.filter(n => !n.top && !n.date)].slice(0, 4);
  const month = today.slice(0, 7);
  const prevMonth = addDays(month + '-01', -1).slice(0, 7);
  const inMonth = (m) => [...players.values()].filter((p) => p.wins.length && p.wins[0].d.startsWith(m)).sort((a, b) => (a.wins[0].d < b.wins[0].d ? 1 : -1));
  let ps = inMonth(month), psLabel = `${+month.slice(5)}月の優勝者`;
  if (!ps.length) { ps = inMonth(prevMonth); psLabel = `${+prevMonth.slice(5)}月の優勝者`; }
  const news = artsOf('news').slice(0, 5);
  const prefs = ['東京都', '神奈川県', '千葉県', '埼玉県', '大阪府', '愛知県', '福岡県', '北海道'];
  const wind = shops.find((s) => s.handle === 'billiard-wind');

  const body = `
<div class="band"><div class="wrap">
<style>
a.yr26{box-sizing:border-box;position:relative;isolation:isolate;display:flex;align-items:center;justify-content:space-between;overflow:hidden;background:radial-gradient(ellipse at 82% 125%,#086266,transparent 62%),linear-gradient(112deg,#080f19,#122c38);border-radius:16px;text-decoration:none;color:#fff;text-align:left;margin:0 0 18px;padding:24px 4%;line-height:1.25;box-shadow:0 6px 20px #04132022}
.yr26 .ycopy{display:grid;gap:10px;z-index:1}
.yr26 .ytag{color:#2ce6df;font:700 12px/1.2 Oswald,sans-serif;letter-spacing:.17em}
.yr26 .ytitle{font:900 clamp(26px,4vw,49px)/1.18 'Noto Sans JP',sans-serif;letter-spacing:.015em;color:white}
.yr26 .ytitle b{color:#C0FC09;font:700 1.15em/1 Oswald,sans-serif;margin-right:.23em}
.yr26 .ysub{font-size:14px;font-weight:700;color:white}
.yr26 .ygo{display:inline-block;justify-self:start;font-weight:900;font-size:13px;padding:9px 17px;border-radius:30px;background:#C0FC09;color:#0a202a;margin-top:3px}
.yr26:hover .ygo,.yr26:focus-visible .ygo{background:white}
.yr26 .yart{position:absolute;width:clamp(280px,43%,475px);right:2%;top:50%;transform:translateY(-50%);aspect-ratio:2}
.yr26 .yart:before{content:"";position:absolute;inset:49% -35%;transform:rotate(-30deg);border-top:1px dashed #ffdc8d88;border-bottom:1px solid #ffdc8d66;height:45%}
.yr26 .yart i{position:absolute;display:grid;place-items:center;aspect-ratio:1;border-radius:100%;background:radial-gradient(ellipse 23% 12% at 33% 17%,#fff9,transparent),radial-gradient(circle at 37% 31%,#ffffff55 2%,transparent 41%,#0009 72%,#fff6 84%),var(--ball);box-shadow:8px 15px 15px #0007,inset 1px 1px 3px #fffb}
.yr26 .yart i:nth-child(1){--ball:#ed3824;width:22%;left:18%;top:41%}
.yr26 .yart i:nth-child(2){--ball:#f4f0de;width:19%;left:69%;top:9%}
.yr26 .yart i:last-child{--ball:linear-gradient(#faf4df 17%,#ffb300 18% 81%,#faf4df 82%);width:34%;left:40%;top:21%;transform:rotate(24deg)}
.yr26 .yart em{display:grid;place-items:center;width:46%;aspect-ratio:1;border-radius:50%;background:#fff9eb;color:#121a23;font:bold clamp(24px,3.6vw,46px)/1 Arial;text-decoration:underline}
@media(max-width:680px){a.yr26{padding:17px 14px}.yr26 .ytag{font-size:10px}.yr26 .yart{width:210px;right:-68px;top:57%}.yr26 .yart i:first-child{left:35%;top:84%;width:17%}.yr26 .yart i:nth-child(2){top:-14%;left:54%}.yr26 .ysub{font-size:11px;max-width:75%}.yr26 .ytitle{font-size:clamp(19px,5.9vw,29px)}.yr26 .ycopy{gap:8px}.yr26 .ygo{font-size:12px;padding:7px 13px}}
</style>
${holidayGuideBanner()}
<a class="yr26" href="/blogs/news/year-in-review-2026/">
<span class="ycopy"><span class="ytag">VIBES  /  YEAR IN REVIEW</span><span class="ytitle"><b>2026</b>年間総決算</span><span class="ysub">VIBES TV｜公式戦の結果と年間ランキング</span><span class="ygo">動画を見る　▶　2分19秒</span></span>
<span aria-hidden="true" class="yart"><i></i><i></i><i><em>9</em></i></span></a>

<div class="hero">
<div style="display:flex;flex-direction:column;gap:14px">${broadcast?.date === today ? watchBroadcast() : ''}
${n1 ? nextOfficial(n1, today, daysBetween(today, n1.d)) : ''}
<section aria-label="ADAM JAPAN杯 最終結果" style="min-width:0;border:1px solid #414854;border-radius:16px;background:#20252e;color:#fff;overflow:hidden">
<div style="padding:13px 15px 11px;line-height:1.5">
<strong style="display:block;color:var(--tiff-l,#2ce6df);font-size:13px">12/20　ADAM JAPAN杯｜全36試合終了</strong>
<strong style="display:block;font-size:20px;margin-top:3px">優勝　宮下崇生プロ</strong>
</div>
<a href="/img/live/adam-japan-20261220-final.svg" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:var(--lime)">
<img src="/img/live/adam-japan-20261220-final.svg" width="3200" height="2100" alt="第37回 全日本プロ3C選手権大会 ADAM JAPAN杯 最終リーグ表" style="display:block;width:100%;height:auto">
<span style="display:block;padding:11px;text-align:center;font-weight:700;font-size:15px">最終リーグ表を拡大する ↗</span>
</a>
<a href="/blogs/news/news-20261220-adam-japan-final/" style="display:block;margin:0 14px 14px;padding:12px 6px;text-align:center;background:var(--lime);color:#151920;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none">最終順位・試合結果を見る ›</a>
</section>
<section aria-label="2026年 JPBA男子ランキング" style="min-width:0;border:1px solid #414854;border-radius:16px;background:#20252e;color:#fff;overflow:hidden">
<div style="padding:13px 15px 11px;line-height:1.5">
<strong style="display:block;color:var(--tiff-l,#2ce6df);font-size:13px">2026年 JPBA男子ランキング｜TOP30</strong>
<strong style="display:block;font-size:20px;margin-top:3px">年間1位　羅立文プロ</strong>
</div>
<a href="/img/news/jpba-men-ranking-2026.webp" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:var(--lime)">
<img src="/img/news/jpba-men-ranking-2026.webp" width="1600" height="1199" loading="lazy" alt="2026年 JPBA男子ランキング TOP30（1位 羅立文、2位 川端聡、3位 土方隼斗）" style="display:block;width:100%;height:auto">
<span style="display:block;padding:11px;text-align:center;font-weight:700;font-size:15px">ランキング表を拡大する ↗</span>
</a>
<a href="/blogs/news/news-20261226-cues-jpba-men-2026/" style="display:block;margin:0 14px 14px;padding:12px 6px;text-align:center;background:var(--lime);color:#151920;border-radius:10px;font-weight:700;font-size:15px;text-decoration:none">TOP30の一覧を見る ›</a>
</section>
${n2 ? `<a class="mini-next" href="${n2.url}"><span class="cal-chip"><b>${+n2.d.slice(8)}</b><small>${+n2.d.slice(5, 7)}月</small></span><span style="min-width:0"><span style="display:block;font-size:11px;font-weight:700;color:var(--lime)">注目 あと${daysBetween(today, n2.d)}日</span><span style="display:block;font-size:14px;font-weight:900;line-height:1.4">${esc(n2.title)}</span><span style="display:block;font-size:11px;color:var(--sub-d)">${esc(n2.venue)}</span></span>${svg('next', 18, '#A3A8B5', 2.4)}</a>` : ''}</div>
<div class="olist">
${homeTicker(homeNew)}
<a class="btn btn-lime btn-block" href="/pages/tournaments">大会をさがす</a>
<a href="/pages/tournaments?k=official" style="align-self:flex-start;font-size:13px;font-weight:700;color:var(--chalk)">これからの公式戦を一覧で見る ›</a>
${homeNew.length ? `<div class="hnew"><span class="hnew-b">NEW</span><ul>${homeNew.map((n) => `<li><a href="${esc(n.href)}"><b>${esc(n.label)}</b>${n.note ? `<small>${esc(n.note)}</small>` : ''}</a></li>`).join('')}</ul></div>` : ''}
</div></div></div></div>

<main class="wrap">
${annualScheduleBanner()}
${config.youtubeChannel ? `<section class="sec" style="padding-top:20px;padding-bottom:0"><a class="tvb" href="/pages/tv" aria-label="VIBES BILLIARDS TV のページへ"><span class="tvb-bar"><span class="tvb-on"><i></i>ON AIR</span><span>CH.01</span><span class="tvb-sig" aria-hidden="true"><b></b><b></b><b></b><b></b></span><span>YouTubeチャンネル開設</span></span><span class="tvb-t"><span>VIBES BILLIARDS</span><em>TV</em></span><span class="tvb-s">ビリヤードの「いま」を、映像で。</span><span class="tvb-go"><span class="tvb-tri"></span>番組を見る</span><span class="tvb-tick" aria-hidden="true"><span>LIVE STREAM ／ MATCH HIGHLIGHTS ／ HOW TO ／ SHAFT LAB ／ 3C SYSTEM ／ VIBES BILLIARDS TV ／ LIVE STREAM ／ MATCH HIGHLIGHTS ／ HOW TO ／ SHAFT LAB ／ 3C SYSTEM ／ VIBES BILLIARDS TV ／</span></span></a></section>` : ''}
<section class="sec" style="padding-top:20px;padding-bottom:0"><div class="sec-h"><h2>カテゴリーから探す</h2></div>${discTiles()}</section>
<div class="sec" style="padding-top:18px">
<form class="search-m" action="/pages/tournaments" role="search">${svg('search', 20, '#5B5F6B')}<input type="search" name="q" placeholder="大会・ビリヤード場を検索" aria-label="大会・ビリヤード場を検索"></form>
<div class="quick">${[['/pages/tournaments', '大会', 'cal'], ['/blogs/results', '結果', 'trophy'], ['/blogs/live', '速報', 'camera'], ['/pages/players', '選手', 'user'], ['/pages/near', '近くの店', 'pin'], ['/pages/tools', 'ツール', 'count'], ['/blogs/news', 'NEWS', 'news'], ['/pages/shaft', 'SHOP', 'bag']].map(([h, l, i]) => `<a href="${h}"><i>${svg(i, 18, '#C0FC09', 2.2)}</i>${l}</a>`).join('')}</div>
</div>

<section class="sec"><div class="sec-h"><h2>今日のビリヤード</h2></div>
<div class="cols eq"><div>${todayBlock()}</div><div>${transitBlock()}</div></div></section>

<section class="sec" data-daytabs><div class="sec-h"><h2>大会カレンダー</h2><a href="/pages/tournaments">すべての大会</a></div>
<div class="days" role="tablist" aria-label="日付">${days.map(([d, l]) => `<button type="button" class="day" role="tab" aria-selected="${d === firstWeekend}" data-day="${d}"><b>${md(d)}</b><small>${wdJa(wdOf(d))}・${l.length}件</small></button>`).join('')}</div>
${days.map(([d, l]) => `<div data-daypanel="${d}"${d === firstWeekend ? '' : ' hidden'}><div class="card list">${l.slice(0, 12).map((t) => tRow(t)).join('')}</div>${l.length > 12 ? `<p style="margin-top:8px"><a href="/pages/tournaments?date=${d}" style="font-size:13px;font-weight:900">この日の大会をすべて見る（${l.length}件）</a></p>` : ''}</div>`).join('')}
<p class="muted" style="font-size:12px;margin:8px 0 0"><a href="/pages/tournament-form" style="color:inherit">掲載のない大会を送る（ビリヤード場の方へ）›</a></p>
</section>

<section class="sec"><div class="cols">
<div style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2>最新の結果${lastDay ? ` <span class="disp muted" style="font-weight:400">${md(lastDay)}</span>` : ''}</h2><a href="/blogs/results">すべて</a></div>
<div class="card dark list">${recentOff.map(rRow).join('')}<a class="rrow" href="/blogs/live" style="border-bottom:0"><span class="t">ハウストーナメント　結果待ち ${housePending}件</span><span class="w" style="color:var(--sub-d);font-size:12px">お店の方は送信 ›</span></a></div></div>
<div style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2>NEWS</h2><a href="/blogs/news">すべて</a></div><div class="card list">${news.map(nRow).join('')}</div></div>
</div></section>

${config.homeWinners && ps.length ? `<section class="sec"><div class="sec-h"><h2>${psLabel}</h2><a href="/pages/players">選手一覧</a></div><div class="hscroll">${ps.map(pCard).join('')}</div></section>` : ''}


<section class="sec"><div class="sec-h"><h2>ビリヤード場</h2><a href="/pages/near">地図でさがす</a></div>
<div><div style="display:flex;flex-direction:column;gap:10px"><div class="chips"><a class="chip" href="/pages/near?auto=1">現在地から探す</a>${prefs.map((p) => `<a class="chip" href="/pages/near?pref=${encodeURIComponent(p)}">${p.replace(/[都府県]$/, '')}</a>`).join('')}<a class="chip" href="/pages/near">すべて</a></div>
${wind ? `<a class="card pad" href="${wind.url}" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;text-decoration:none"><span><span class="badge b-off" style="margin-bottom:6px">VIBES DIGITAL LAB導入（キャロム）</span><span style="display:block;font-size:16px;font-weight:900">ビリヤードWIND</span><span style="display:block;font-size:12px" class="muted">埼玉県志木市・18:00〜深夜・旋盤あり</span></span>${svg('next', 18, '#5B5F6B', 2.4)}</a>` : ''}</div>
</div></section>

<section class="sec" id="tools"><div class="sec-h"><h2>WEBツール・スコアボード</h2><a href="/pages/tools">一覧</a></div><div class="tiles">${TOOLS.map(([h, t, d]) => `<a class="tile" href="${h}"><b>${t}</b><small>${d}</small></a>`).join('')}</div></section>

<section class="sec"><div class="sec-h"><h2>はじめての方へ</h2></div><div class="tiles">
<a class="tile lime full" href="/pages/guide" style="display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center"><span><b style="font-size:16px">大会に出てみよう ガイド</b><small style="display:block;color:var(--night)">P・A・B・C級の見方、申し込みから当日まで</small></span><span class="badge b-new">NEW</span></a>
<a class="tile" href="/pages/heyball"><b>HEYBALLとは？</b><small>中国発の新種目</small></a><a class="tile" href="/pages/jpa"><b>JPAとは？</b><small>チームで戦うプールリーグ</small></a>
<a class="tile" href="/pages/kids"><span class="en">KIDS</span><small>子どもと楽しむビリヤード</small></a>
</div></section>

<section class="sec"><div class="sec-h"><h2>SHOP &amp; DIGITAL LAB</h2><a href="/pages/shaft#faq">よくある質問</a></div>
<p class="sub-h">プレイヤー向け（SHOP）</p><div class="tiles">
<a class="tile dark full" href="/pages/shaft"><small>パターンオーダー・税込・送料込・銀行振込</small><b style="font-size:17px">Vibes Carbon Shaft</b><span class="disp" style="font-size:36px;color:var(--lime)">¥25,000</span></a>
<a class="tile" href="/pages/wear"><b>Wear Vibes</b><small>ロゴTシャツ</small></a><a class="tile" href="/pages/shaft#maintenance"><b>メンテナンス</b><small>タップ交換 ¥1,000〜</small></a>
</div>
<p class="sub-h">店舗・オーナー向け（DIGITAL LAB）</p><div style="display:flex;flex-direction:column;gap:10px"><a class="dc" href="/pages/digital-lab"><span><span class="tx" style="margin-top:0">スリークッションのデジタルスコアボード</span><span class="en">DIGITAL LAB FOR CAROM</span><span class="tx">お店の要望に合わせてカスタマイズ。</span></span><span class="go-c">${svg('next', 18, '#171A22', 2.6)}</span></a>
<a class="dc" href="/pages/digital-lab-pocket"><span><span class="tx" style="margin-top:0">ポケットのデジタルスコアボード</span><span class="en">DIGITAL LAB FOR POCKET</span><span class="tx">お店の要望に合わせてカスタマイズ。</span></span><span class="go-c">${svg('next', 18, '#171A22', 2.6)}</span></a></div></section>

<section class="sec">${shopCta()}</section>
</main>`;
  put('/', page({ path: '/', cur: 'home', body, scripts: `<script src="/js/home.js?v=${VER}" defer></script><script src="/js/transit.js?v=${VER}" defer></script>`, extraHead: '<style>@media(min-width:900px){.only-sp{display:none!important}}@media(max-width:899px){.only-pc{display:none!important}}</style>' }));
}

/* ================= TOURNAMENTS ================= */
const PREFS = '北海道,青森県,岩手県,宮城県,秋田県,山形県,福島県,茨城県,栃木県,群馬県,埼玉県,千葉県,東京都,神奈川県,新潟県,富山県,石川県,福井県,山梨県,長野県,岐阜県,静岡県,愛知県,三重県,滋賀県,京都府,大阪府,兵庫県,奈良県,和歌山県,鳥取県,島根県,岡山県,広島県,山口県,徳島県,香川県,愛媛県,高知県,福岡県,佐賀県,長崎県,熊本県,大分県,宮崎県,鹿児島県,沖縄県'.split(',');
// 運営者指定（2026-12-31）：追加加工・ラジアルジョイントの調整案内。紹介と注文で共通の文面を出す。
function shaftServiceNotice(intro = false) {
  const details = `<h3 style="font-size:16px;margin:12px 0 4px">トビが気になる方へ</h3><p style="margin:0;line-height:1.8">追加料金 <strong>＋8,000円</strong> で、トビを減らす改造を行います。ご希望の方は、WIND 阿部までご相談ください。</p>
<h3 style="font-size:16px;margin:16px 0 4px">ラジアルジョイントをご使用の方へ</h3><p style="margin:0;line-height:1.8">ラジアルピンの太さが均一ではないため、シャフトが入らない、またはきつい場合があります。その際は、旋盤で穴の大きさを広げる調整を<strong>無料</strong>で行います。</p>`;
  return intro
    ? `<section id="shaft-service"><div class="head two"><h2 class="t-l">Service</h2><p class="sm">追加加工・ジョイント調整のご案内</p></div><div class="notice">${details}</div></section>`
    : `<section id="shaft-service" class="card pad" style="margin-top:20px;font-size:14px"><h2 style="font-size:18px;margin:0">追加加工・ジョイント調整のご案内</h2>${details}</section>`;
}
// 商品ページの「納品したシャフトの仕様」。中身は data/shaft-deliveries.json（行を足すと表に出る。文面は運営者指定）
function shaftDeliv() {
  let d; try { d = JSON.parse(fs.readFileSync('data/shaft-deliveries.json', 'utf8')); } catch (e) { return ''; }
  const it = (d.items || []).filter(x => x && x.tip); if (!it.length) return '';
  return `<section id="delivered" style="margin-top:28px"><h2 style="font-size:18px;margin:0 0 6px">納品したシャフトの仕様</h2>
<p style="margin:0 0 10px;font-size:14px;line-height:1.8">Vibesカーボンシャフト、続々と納品が進んでおります。</p>
<div class="card pad" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px;line-height:1.5"><thead><tr>${['先端径', '長さ', 'テーパー', '重さ'].map(h => `<th style="text-align:left;padding:8px 8px 8px 0;border-bottom:1px solid var(--line);white-space:nowrap">${h}</th>`).join('')}</tr></thead><tbody>${it.map(x => `<tr>${[x.tip, x.length, x.taper, x.weight].map(v => `<td style="padding:8px 8px 8px 0;border-bottom:1px solid var(--line);vertical-align:top">${esc(v || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p style="margin:12px 0 0;font-size:14px;line-height:1.8">この後にも、続々と納品が控えております。<br>ご購入されたお客様、本当にありがとうございます。</p>
<div class="card pad" style="margin-top:12px;font-size:14px;line-height:1.8"><b>タップについて</b><br>なお、タップですが「工場でつけたもの」ですので、メーカーなどは不明です。<br>もし、ご希望のタップが御座いましたら、実費になりますが、タップ代＋工賃を別途ご請求になりますが、ご対応可能です。<br>ご相談下さい。</div></section>`;
}
// 紹介ページ（/pages/shaft）用。同じ data/shaft-deliveries.json を、あのページの見た目（.sx）で出す
function shaftDelivSx() {
  let d; try { d = JSON.parse(fs.readFileSync('data/shaft-deliveries.json', 'utf8')); } catch (e) { return ''; }
  const it = (d.items || []).filter(x => x && x.tip); if (!it.length) return '';
  const c = 'padding:10px 10px 10px 0;border-bottom:1px solid var(--line);text-align:left;vertical-align:top';
  return `<section id="delivered">
    <div class="head two">
      <h2 class="t-l">Delivered</h2>
      <p class="sm">納品したシャフトの仕様。Vibesカーボンシャフト、続々と納品が進んでおります。</p>
    </div>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.5"><thead><tr>${['先端径', '長さ', 'テーパー', '重さ'].map(h => `<th style="${c};white-space:nowrap">${h}</th>`).join('')}</tr></thead><tbody>${it.map(x => `<tr>${[x.tip, x.length, x.taper, x.weight].map(v => `<td style="${c}">${esc(v || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="sm" style="margin-top:16px">この後にも、続々と納品が控えております。<br>ご購入されたお客様、本当にありがとうございます。</p>
    <div class="notice">
      <span class="idx">(タップについて)</span>
      <p>なお、タップですが「工場でつけたもの」ですので、メーカーなどは不明です。</p>
      <p>もし、ご希望のタップが御座いましたら、実費になりますが、タップ代＋工賃を別途ご請求になりますが、ご対応可能です。<br>ご相談下さい。</p>
    </div>
  </section>`;
}
function fRow(t) {
  const attrs = `data-d="${t.d}" data-e="${t.end}" data-p="${esc(t.pref)}" data-g="${t.disc}" data-k="${t.cat}" data-c="${t.classes.join(' ')}" data-w="${t.women_only === 'true' ? 1 : 0}" data-q="${esc((t.title + ' ' + t.venue + ' ' + t.pref + ' ' + (t.city || '')).toLowerCase())}"`;
  return tRow(t, { showDate: true }).replace('<a class="row"', `<a class="row" ${attrs}`);
}
function tournaments() {
  const list = upcoming.filter((t) => t.end >= today);
  const used = new Set(list.map((t) => t.pref).filter(Boolean));
  const body = `
<div class="band"><div class="wrap band-in"><div class="ph"><h1>大会をさがす</h1><p>公式戦とハウストーナメントを、日付・エリア・種目・クラスで絞り込めます。</p></div>
<form class="filters" id="tf" onsubmit="return false">
<select name="date" aria-label="日付"><option value="">日付：すべて</option><option value="today">今日</option><option value="tomorrow">明日</option><option value="weekend">今週末</option><option value="week">7日以内</option><option value="month">30日以内</option>${[...new Set(list.map((t) => t.d.slice(0, 7)))].sort().map((m) => `<option value="${m}">${+m.slice(0, 4)}年${+m.slice(5)}月</option>`).join('')}</select>
<select name="p" aria-label="エリア"><option value="">エリア：全国</option><option value="kanto">関東（1都6県）</option>${PREFS.filter((p) => used.has(p)).map((p) => `<option>${p}</option>`).join('')}</select>
<select name="g" aria-label="種目"><option value="">種目：すべて</option><option value="pocket">ポケット</option><option value="carom">キャロム</option><option value="heyball">ヘイボール</option></select>
<select name="c" aria-label="クラス"><option value="">クラス：すべて</option>${['SA', 'A', 'B', 'C', 'beginner', 'ladies', 'pro', 'open'].map((c) => `<option value="${c}">${CLS[c]}</option>`).join('')}</select>
<select name="k" aria-label="種別"><option value="">公式戦＋ハウス</option><option value="official">公式戦だけ</option><option value="house">ハウスだけ</option></select>
<input type="hidden" name="q"><input type="hidden" name="w">
<button type="button" class="clr" id="tf-clr">条件をクリア</button>
</form></div></div>
<main class="wrap">
<div class="sec" style="padding-top:18px"><p class="count" id="tf-n" aria-live="polite">${list.length}件</p><p id="tf-q" class="muted" style="font-size:13px" hidden></p>
<div id="tf-list" style="display:flex;flex-direction:column;gap:18px">${[...byDay(list).entries()].map(([d, l]) => `<div class="daygrp" data-grp="${d}"><h3>${mdJa(d)}<small data-grpn>${l.length}件</small></h3><div class="card list">${l.map(fRow).join('')}</div></div>`).join('')}</div>
<div class="empty" id="tf-empty" hidden><b>条件に合う大会がありません。</b><p>条件を減らすか、<a href="/pages/tournaments">すべての大会</a>から探してください。掲載のない大会は<a href="/pages/tournament-form">掲載フォーム</a>から送れます。</p></div>
</div>
<section class="sec"><div class="sec-h"><h2>最近の試合結果</h2><a href="/blogs/results">試合結果</a></div><div class="card dark list">${withResults.slice(0, 8).map(rRow).join('')}</div></section>
<section class="sec">${shopCta()}</section>
</main>`;
  put('/pages/tournaments', page({ title: '大会をさがす', desc: '全国のビリヤード大会（公式戦・ハウストーナメント）を日付・エリア・種目・クラスで検索。', path: '/pages/tournaments', cur: 't', body, scripts: `<script src="/js/tournaments.js?v=${VER}" defer></script>` }));
}

function tDetail(t) {
  const rows = [];
  const add = (k, v) => { if (v) rows.push(`<dt>${k}</dt><dd>${v}</dd>`); };
  const s = t.s, e = t.e;
  const calendarEnd = t.starts_at.length === 10 ? addDays(t.end, 1) : (t.ends_at || t.starts_at);
  // 開始時刻だけが確定した大会には日ごとのリマインダーを登録する。
  // Google Calendar の枠は15分。大会の終了時刻とは区別する。
  const reminders = Array.isArray(t.calendar_start_reminders) ? t.calendar_start_reminders.filter(v =>
    typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(v) && Number.isFinite(Date.parse(v))) : [];
  const calendarLink = (start, end, label, reminder = false) => {
    const params = new URLSearchParams({ action: 'TEMPLATE', text: t.title + (reminder ? '（開始時刻 / Start reminder）' : ''),
      dates: start + '/' + end, ctz: 'Asia/Tokyo', location: t.venue });
    if (reminder) params.set('details', '開始時刻の登録用（15分枠）。大会の終了時刻ではありません。\nStart reminder only (15 minutes); this is not the event end time.');
    return `<a class="btn btn-dark" href="https://calendar.google.com/calendar/render?${esc(params.toString())}" target="_blank" rel="noopener">${svg('cal', 18)}${esc(label)}</a>`;
  };
  const compactJst = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, '');
  const calendarButtons = reminders.length ? reminders.map(start => {
    const d = Date.parse(start);
    return calendarLink(compactJst(d), compactJst(d + 15 * 60e3), `${+start.slice(5,7)}/${+start.slice(8,10)} ${start.slice(11,16)} 予定に追加`, true);
  }).join('') : `<a class="btn btn-dark" href="https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t.title)}&dates=${t.starts_at.replace(/[-:]/g, '').slice(0, 15)}/${calendarEnd.replace(/[-:]/g, '').slice(0, 15)}&ctz=Asia/Tokyo&location=${encodeURIComponent(t.venue)}" target="_blank" rel="noopener">${svg('cal', 18)}予定に追加</a>`;
  let when = t.date_label || `${ymdJa(t.d)} ${hm(s)}`;
  if (t.ends_at && t.end !== t.d) when = `${ymdJa(t.d)}〜${mdJa(t.end)}`;
  if (reminders.length) when = reminders.map(v => `${mdJa(v.slice(0,10))} ${v.slice(11,16)}開始`).join(' ／ ');
  add('日程', esc(when));
  add('会場', `${esc(t.venue)}${t.shop ? ` <small><a href="${t.shop.url}">お店のページ</a></small>` : ''}${t.pref || t.city ? `<small>${esc((t.pref || '') + (t.city || ''))}</small>` : ''}`);
  add('種目', esc(gamesLabel(t)));
  add('クラス', esc(classLabel(t)));
  add('主催', esc(ORG[t.organizer] || (t.organizer === 'other' ? (/／/.test(t.source_name || '') ? '' : (t.source_name || '').replace(/\s*大会要項$/, '')) : t.organizer) || ''));
  add('参加費', t.fee_yen ? `¥${Number(t.fee_yen).toLocaleString()}${t.fee_note ? `<small>${esc(t.fee_note)}</small>` : ''}` : esc(t.fee_note || ''));
  add('ハンデ', esc(t.handicap));
  add('形式', esc(t.format));
  add('定員', esc(t.capacity));
  if (t.upcoming && !t.dead) {
    if (t.entry_status === 'qualified') add('出場資格', `${esc(t.apply_method || '予選通過者のみ出場')}${t.guidelines_url ? `<small><a class="qualified-guidelines" href="${esc(t.guidelines_url)}" target="_blank" rel="noopener">大会要項</a></small>` : ''}`);
    else add('申込', `${esc(t.apply_method || '')}${t.apply_url ? `<small><a href="${esc(t.apply_url)}" target="_blank" rel="noopener">申込ページを開く</a></small>` : ''}`);
  }
  if (t.entry_deadline) add('締切', esc(ymdJa(t.entry_deadline.slice(0, 10)) + (t.entry_deadline.slice(11, 16) !== '00:00' ? ' ' + t.entry_deadline.slice(11, 16) : '')));
  add('問い合わせ', esc(t.contact));
  add('備考', esc(t.notes));
  if (t.features.length) add('特徴', esc(t.features.map((f) => FEAT[f] || f).join('・')));
  const flyer = t.source_url && /^\/img\/.+\.(jpe?g|png|webp)$/i.test(t.source_url) ? t.source_url : '';
  if (flyer) add('出典', esc(t.source_name || '大会要項'));
  else if (t.source_url && !/cdn\.shopify\.com/.test(t.source_url)) add('出典', `<a href="${esc(t.source_url)}" target="_blank" rel="noopener">${esc(t.source_name || '大会要項')}</a>`);
  else if (t.source_name) add('出典', esc(t.source_name));
  const same = upcoming.filter((x) => x !== t && x.cat === t.cat && x.disc === t.disc && x.d >= today && !x.dead).slice(0, 5);
  const daysTo = daysBetween(today, t.d);
  const st = !t.dead && t.end < today ? '終了' : ENTRY[t.entry_status];
  /* スリークッション（キャロム）の結果は「入賞選手の表」で出す（2026-11-30 運営者の指定。見本＝NBA関東支部の結果表）。
     ①大会データに result_table があればそれを使う ②なければ 結果の1行目（🥇 …／🥈 …）から順位・氏名・所属を組み立てる。
     出場選手が分かっているときは entrants を表で出す。 */
  const obj = (v) => { if (!v) return null; if (typeof v === 'string') { try { return JSON.parse(v); } catch { return null; } } return v; };
  const RANK = { '🥇': '優勝', '🥈': '準優勝', '🥉': '第三位' }, KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const autoTable = (txt) => {
    const line = String(txt || '').split('\n').map((x) => x.trim()).find((x) => /^🥇/.test(x));
    if (!line || /ペア|代表|チーム/.test(line)) return null;
    const rows = [];
    for (const seg of line.replace(/※.*$/, '').split('／')) {
      const m = seg.trim().match(/^(🥇|🥈|🥉|(\d{1,2})位|ベスト\s?\d{1,2})\s*(.+)$/);
      if (!m) return null;
      const rank = RANK[m[1]] || (m[2] ? '第' + (KAN[+m[2]] || m[2]) + '位' : m[1].replace(/\s/g, ''));
      for (const one of (/^[ァ-ヶー・\s]+$/.test(m[3]) ? [m[3]] : m[3].split(/・(?![^（]*）)/))) {
        const n = one.trim().match(/^([^（]+?)\s*(?:（([^）]*)）)?\s*$/);
        if (!n) return null;
        const shop = n[2] && !/[：:]|勝利|決定戦/.test(n[2]) ? n[2] : '';
        rows.push({ rank, name: n[1].trim(), shop });
      }
    }
    return rows.length ? { rows } : null;
  };
  const rt = t.disc === 'carom' ? (obj(t.result_table) || autoTable(t.results)) : null;
  const rkCls = (r) => (r === '優勝' ? ' r1' : r === '準優勝' ? ' r2' : '');
  const rtHtml = rt ? `<div class="rt-x"><table class="rt">${(() => {
    const g = rt.groups || [], cols = rt.cols || [];
    const h1 = g.length ? `<tr><th rowspan="2" colspan="2">${esc(rt.head || '入賞選手')}</th>${g.map((x) => `<th colspan="${x.span}"${x.span === 1 ? ' rowspan="2"' : ''}>${esc(x.label)}</th>`).join('')}</tr><tr>${cols.filter((c) => c).map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`
      : `<tr><th colspan="2">${esc(rt.head || '入賞選手')}</th>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
    const nCol = g.length ? g.reduce((a, x) => a + x.span, 0) : cols.length;
    return `<thead>${h1}</thead><tbody>${rt.rows.map((r) => `<tr><th class="rk${rkCls(r.rank)}">${esc(r.rank)}</th><td class="nm"><b>${esc(r.name)}</b>${r.shop ? `<small>${esc(r.shop)}</small>` : ''}</td>${Array.from({ length: nCol }, (_, i) => `<td class="v">${esc((r.v || [])[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>`;
  })()}</table></div>${(rt.awards || []).length ? `<table class="rt rt-a"><tbody>${rt.awards.map((a) => `<tr><th class="rk">${esc(a.label)}</th><td class="nm"><b>${esc(a.name)}</b>${a.shop ? `<small>${esc(a.shop)}</small>` : ''}</td><td class="v"><b>${esc(a.value || '')}</b></td></tr>`).join('')}</tbody></table>` : ''}${(rt.notes || []).length ? `<p class="rt-n">${rt.notes.map(esc).join('<br>')}</p>` : ''}` : '';
  const restTxt = rt ? String(t.results || '').split('\n').filter((x, i, a) => !(/^🥇/.test(x.trim()) && a.findIndex((y) => /^🥇/.test(y.trim())) === i)).join('\n').trim() : String(t.results || '');
  const en = obj(t.entrants);
  const enHtml = en && (en.list || []).length ? `<section class="sec"><div class="sec-h"><h2>${esc(en.label || '出場選手')}（${en.list.length}${esc(en.unit || '名')}）</h2></div><div class="rt-x"><table class="rt rt-e"><thead><tr><th>${esc(en.nl || '選手')}</th><th>所属</th>${en.hl ? `<th>${esc(en.hl)}</th>` : ''}</tr></thead><tbody>${en.list.map((r) => `<tr><td class="nm"><b>${esc(r[0])}</b></td><td>${esc(r[1] || '')}</td>${en.hl ? `<td class="v">${esc(r[2] ?? '')}</td>` : ''}</tr>`).join('')}</tbody></table></div>${en.note ? `<p class="rt-n">${esc(en.note)}</p>` : ''}</section>` : '';
  /* 試合の動画（大会データの videos:[{label,title,len,url}]。YouTube へのリンクだけ＝埋め込みはしない） */
  const vids = (Array.isArray(t.videos) ? t.videos : []).filter((v) => v && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(v.url || ''));
  const vidHtml = vids.length ? `<section class="sec"><div class="sec-h"><h2>試合の動画</h2><a href="/pages/tv">VIBES BILLIARDS TV</a></div><div class="card">${vids.map((v) => `<a class="row" href="${esc(v.url)}" target="_blank" rel="noopener" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:12px 14px;text-decoration:none;color:inherit;border-bottom:1px solid var(--line)"><span><b style="display:block;font-size:12px;color:var(--sub)">${esc(v.label || '')}${v.len ? `・${esc(v.len)}` : ''}</b><span style="display:block;font-weight:800;line-height:1.5">${esc(v.title || '')}</span></span><span class="btn btn-sm btn-dark">見る</span></a>`).join('')}</div>${/^https:\/\/(www\.)?youtube\.com\/playlist\?list=[\w-]+$/.test(t.videos_playlist || '') ? `<div class="btns" style="margin-top:12px"><a class="btn btn-dark" href="${esc(t.videos_playlist)}" target="_blank" rel="noopener">試合の順に続けて見る（再生リスト）</a></div>` : ''}<p class="muted" style="font-size:12px;margin-top:8px">YouTube（VIBES BILLIARDS TV）でひらきます。</p></section>` : '';
  const res = (t.winner || t.results || rt || (Array.isArray(t.result_images) && t.result_images.length)) ? `<section class="sec"><div class="sec-h"><h2>試合結果</h2><time datetime="${resultDay(t)}">${esc(ymdJa(resultDay(t)))}</time></div>${!rt && !restTxt && t.winner ? '<p>優勝　' + esc(t.winner) + '</p>' : ''}${rtHtml}${restTxt ? `<div class="card pad prose" style="white-space:pre-line">${esc(restTxt)}</div>` : ''}${(Array.isArray(t.result_images) ? t.result_images : []).filter((g) => g && /^\/img\//.test(g.src || '')).map((g) => `<figure style="margin:14px 0 0">${g.label ? `<figcaption style="font-size:13px;font-weight:900;margin-bottom:6px">${esc(g.label)}</figcaption>` : ''}<a href="${esc(g.src)}" target="_blank" rel="noopener"><img src="${esc(g.src)}" alt="${esc(g.label || t.title)}" loading="lazy" style="width:100%;height:auto;border-radius:10px;background:#fff"></a></figure>`).join('')}${t.results_url ? `<a href="${esc(t.results_url)}" target="_blank" rel="noopener" style="font-size:13px;font-weight:900">結果の詳細</a>` : ''}</section>` : '';
  const station = t.shop?.station || '';
  const body = `
<div class="band"><div class="wrap band-in">
<p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/tournaments">大会をさがす</a></p>
<div style="display:flex;gap:6px;flex-wrap:wrap">${catBadge(t)}<span class="badge b-soft">${fdot(t.disc)}&nbsp;${DISC[t.disc].ja}</span>${st && t.entry_status !== 'unknown' ? `<span class="badge ${t.dead ? 'b-closed' : 'b-soft'}">${st}</span>` : ''}</div>
<span class="bigdate" style="margin-top:6px"><b style="font-size:clamp(72px,12vw,140px)">${md(t.d)}</b><span>${wdEn(wdOf(t.d))}${t.end !== t.d ? '〜' : ''}</span></span>
<h1 style="font-size:clamp(22px,3vw,34px);font-weight:900;line-height:1.4">${esc(t.title)}</h1>
<p class="hero-sub">${esc(gamesLabel(t))}${t.classes.length ? '・' + esc(classLabel(t)) : ''}${daysTo > 0 ? `・あと${daysTo}日` : daysTo === 0 ? '・今日' : ''}</p>
</div></div>
<main class="wrap"><div class="cols">
<div style="display:flex;flex-direction:column;gap:14px;padding-top:20px">
${broadcast?.href === t.url ? watchBroadcast() : ''}
${t.dead ? `<div class="msg ng">この大会は「${st}」となっています。最新情報は主催者にご確認ください。</div>` : ''}
<dl class="card dl">${rows.join('')}</dl>
${flyer ? `<a href="${flyer}" target="_blank" rel="noopener" class="card" style="display:block;overflow:hidden"><img src="${flyer}" alt="${esc(t.title)}の大会要項" loading="lazy" style="display:block;width:100%"></a>` : ''}
<div class="btns">${t.upcoming && !t.dead ? calendarButtons : ''}<a class="btn btn-line" href="https://line.me/R/share?text=${encodeURIComponent(t.title + ' ' + SITE + t.url)}" target="_blank" rel="noopener">LINEで送る</a></div>
${t.upcoming && !t.dead && reminders.length ? `<p class="muted" style="font-size:12px;margin:0">※開始時刻の登録用（15分枠）。大会の終了時刻ではありません。</p>` : ''}
${res}
${vidHtml}
${enHtml}
</div>
<div style="display:flex;flex-direction:column;gap:14px;padding-top:20px">
<a class="card pad" href="${LINE_ADD}" target="_blank" rel="noopener" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;background:var(--lime);box-shadow:none;text-decoration:none"><span><b style="display:block;font-size:15px">結果をLINEで受け取る</b><small style="font-size:12px">公式LINEで大会情報と結果を配信中</small></span><span class="go-c" style="background:var(--night)">${svg('next', 16, '#C0FC09', 2.6)}</span></a>
${transitBlock(station.replace(/駅$/, ''), '電車でこの会場へ', station ? `最寄り：${station}` : '会場の最寄り駅を入力')}
${same.length ? `<div class="sec-h"><h2 style="font-size:16px">近い日程の${t.cat === 'official' ? '公式戦' : t.cat === 'monthly' ? '月例会' : t.cat === 'event' ? 'イベント' : 'ハウストーナメント'}</h2></div><div class="card list">${same.map((x) => tRow(x, { showDate: true })).join('')}</div>` : ''}
</div></div></main>`;
  const ld = { '@context': 'https://schema.org', '@type': 'SportsEvent', name: t.title, startDate: t.starts_at, endDate: reminders.length ? undefined : t.ends_at || undefined, eventStatus: t.entry_status === 'cancelled' ? 'https://schema.org/EventCancelled' : t.entry_status === 'postponed' ? 'https://schema.org/EventPostponed' : 'https://schema.org/EventScheduled', location: { '@type': 'Place', name: t.venue || '会場', address: [t.pref, t.city].filter(Boolean).join('') || undefined }, sport: 'Billiards', url: SITE + t.url };
  put(t.url, page({ title: `${t.title}（${mdJa(t.d)}）`, desc: `${mdJa(t.d)} ${t.venue}${t.pref ? '（' + t.pref + '）' : ''}・${gamesLabel(t)}。${t.summary || ''}`.slice(0, 160), path: t.url, cur: 't', body, extraHead: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, scripts: `<script src="/js/transit.js?v=${VER}" defer></script>` }));
}

/* ================= SHOPS (venues) ================= */
function venue(s) {
  const up = (s.tours || []).filter((t) => t.upcoming).slice(0, 10);
  const past = withResults.filter(t => t.shop === s).slice(0, 5);
  const rows = [];
  const add = (k, v) => { if (v) rows.push(`<dt>${k}</dt><dd>${v}</dd>`); };
  add('住所', esc(s.address || (s.prefecture || '') + (s.city || '')));
  add('最寄り', esc(s.station || s.access));
  add('営業', esc([s.hours, s.hours_note].filter(Boolean).join('\n')));
  add('電話', s.phone ? `<a href="tel:${s.phone.replace(/[^\d]/g, '')}">${esc(s.phone)}</a>` : '');
  add('台', esc(s.tables.join('・')));
  add('料金', esc(s.fees));
  add('駐車場', esc(s.parking));
  add('定例会', esc(s.events.join('\n')));
  add('Web', s.website ? `<a href="${esc(s.website)}" target="_blank" rel="noopener">${esc(s.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>` : '');
  add('LINE', s.line_url ? `<a href="${esc(s.line_url)}" target="_blank" rel="noopener">お店のLINE</a>` : '');
  const isWind = s.handle === 'billiard-wind';
  const q = encodeURIComponent(s.name + ' ' + (s.address || s.prefecture + s.city));
  const body = `
<div class="band"><div class="wrap band-in">
<p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/near">ビリヤード場</a>${s.prefecture ? ` ／ <a href="/pages/near?pref=${encodeURIComponent(s.prefecture)}">${esc(s.prefecture)}</a>` : ''}</p>
<div style="display:flex;gap:6px;flex-wrap:wrap">${isWind ? '<span class="badge b-off">VIBES DIGITAL LAB導入（キャロム）</span><span class="badge b-soft">旋盤あり</span>' : ''}${s.tables.map((x) => `<span class="badge b-soft">${esc(x)}</span>`).join('')}</div>
<h1 style="font-size:clamp(26px,3.4vw,40px);font-weight:900">${esc(s.name)}</h1>
<p class="hero-sub">${esc(s.address || (s.prefecture || '') + (s.city || ''))}</p>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;max-width:520px">
${s.phone ? `<a class="btn btn-lime btn-sm" href="tel:${s.phone.replace(/[^\d]/g, '')}" style="flex-direction:column;gap:2px;min-height:64px">${svg('phone', 20)}電話</a>` : ''}
<a class="btn btn-sm" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener" style="background:var(--night2);color:var(--chalk);flex-direction:column;gap:2px;min-height:64px">${svg('pin', 20)}地図</a>
<a class="btn btn-sm" href="#t" style="background:var(--night2);color:var(--chalk);flex-direction:column;gap:2px;min-height:64px">${svg('cal', 20)}大会</a>
</div></div></div>
<main class="wrap"><div class="cols">
<div style="display:flex;flex-direction:column;gap:14px;padding-top:20px">
<dl class="card dl">${rows.join('')}</dl>
<section class="sec" id="t" style="padding-top:10px"><div class="sec-h"><h2 style="font-size:18px">このお店の大会</h2></div>
${up.length ? `<div class="card list">${up.map((t) => tRow(t, { showDate: true })).join('')}</div>` : `<div class="empty"><b>予定されている大会はまだありません。</b><a class="btn btn-dark btn-sm" href="/pages/tournament-form">お店の方：大会を掲載する</a></div>`}
${past.length ? `<div class="card dark list" style="margin-top:8px">${past.map(rRow).join('')}</div>` : ''}</section>
${isWind ? `<section class="sec" style="padding-top:10px"><div class="sec-h"><h2 style="font-size:18px">キューのメンテナンス</h2></div><div class="card list">${[['タップ交換', '¥1,000〜'], ['先角交換', '¥5,000〜'], ['木のシャフト テーパー整備', '¥3,000〜'], ['シャフトのジョイント交換', 'ASK']].map(([a, b]) => `<div class="row" style="grid-template-columns:minmax(0,1fr) auto"><span class="tt">${a}</span><span class="disp" style="font-size:20px">${b}</span></div>`).join('')}</div><p class="muted" style="font-size:11px">価格は税込。お店の旋盤でその場で作業します。</p>
<a class="dc" href="/pages/shaft"><span><span class="cue-pair">このお店で注文できます</span><span class="tx" style="font-size:15px;font-weight:900">Vibes Carbon Shaft　¥25,000</span></span><span class="go-c">${svg('next', 16, '#171A22', 2.6)}</span></a></section>` : ''}
</div>
<div style="display:flex;flex-direction:column;gap:14px;padding-top:20px">
${transitBlock((s.station || '').replace(/駅$/, '').replace(/\s.*$/, ''), '電車でこのお店へ', s.station ? `最寄り：${s.station}` : 'お店の最寄り駅を入力')}
<div class="empty"><b>情報がちがう・閉店した</b><p>営業時間や台数の変更、閉店・移転に気づいたら、公式LINEで教えてください。確認して更新します。</p><a class="btn btn-lineapp btn-sm" href="${LINE_ADD}" target="_blank" rel="noopener">LINEで知らせる</a></div>
${s.source === 'billi-walker' ? `<p class="muted" style="font-size:11px">店舗情報の出典：<a href="${esc(s.source_url || 'https://billi-walker.jp/bwpoolhall/')}" target="_blank" rel="noopener">ビリウォーカー</a>ほか</p>` : ''}
</div></div></main>`;
  put(s.url, page({ title: `${s.name}（${s.prefecture || ''}${s.city || ''}）`, desc: `${s.name}：${s.address || ''} ${s.hours || ''} ${s.tables.join('・')}。大会情報と乗換案内。`.slice(0, 160), path: s.url, cur: 's', body, scripts: `<script src="/js/transit.js?v=${VER}" defer></script>` }));
}

function near() {
  const ev = '~' + upcoming.filter((t) => t.shop).map((t) => '~' + t.shop.handle + '~').join('') + 'x';
  const body = `
<div class="band"><div class="wrap band-in narrow">
<div class="ph"><h1>近くのビリヤード場</h1><p>現在地から近い順に、全国のビリヤード場と開催予定の大会を表示します。位置情報はこの画面の中だけで使い、保存や送信はしません。</p></div>
<button class="btn btn-lime btn-block" id="nr-go" type="button">${svg('pin', 22, 'currentColor', 2.4)}<span>現在地から探す</span></button>
<a class="btn btn-line btn-block btn-sm" id="nr-gm" href="https://www.google.com/maps/search/%E3%83%93%E3%83%AA%E3%83%A4%E3%83%BC%E3%83%89%E5%A0%B4" target="_blank" rel="noopener">Googleマップで周辺をすべて見る</a>
</div></div>
<main class="wrap narrow">
<form class="search-m" id="nr-q" role="search" action="/pages/near" style="display:flex;margin-top:18px">${svg('search', 20, '#5B5F6B')}<input type="search" name="q" id="nr-qi" placeholder="店名・駅・市区町村で探す" aria-label="店名・駅・市区町村で探す" autocomplete="off"><button type="submit" class="btn btn-dark btn-sm">検索</button></form>
<p class="count" id="nr-msg" aria-live="polite" style="margin-top:14px"></p>
<div id="nr-list"></div>
<div id="nr-prefbox" hidden><p class="count" style="margin-top:14px">位置情報を使わない場合は、都道府県からえらべます。</p><div class="chips" id="nr-pref" style="margin-top:8px"></div></div>
<div class="empty" style="margin-top:22px"><b>全国 ${shops.length.toLocaleString()} 店を掲載</b><p>ビリウォーカーの公開情報・店舗からの情報・読者からの情報をもとに随時更新しています。新しいお店や閉店・移転を見つけたら、<a href="${LINE_ADD}" target="_blank" rel="noopener">公式LINE</a>で教えてください。距離は直線距離の目安です。お店の位置は国土地理院の住所検索で求めています。</p></div>
<div class="sec"><div class="sec-h"><h2>都道府県から探す</h2></div><div class="chips">${PREFS.filter((p) => shops.some((s) => s.prefecture === p)).map((p) => `<a class="chip" href="/pages/near?pref=${encodeURIComponent(p)}">${p.replace(/[都府県]$/, '')}</a>`).join('')}</div></div>
</main>
<script type="application/json" id="nr-ev">${JSON.stringify(ev)}</script>`;
  put('/pages/near', page({ title: '近くのビリヤード場', desc: `現在地・駅名・店名から全国${shops.length}店のビリヤード場を検索。開催予定の大会も表示。`, path: '/pages/near', cur: 's', body, scripts: `<script src="/js/near.js?v=${VER}" defer></script>` }));
  // per-prefecture index pages for search engines
  for (const p of PREFS) {
    const list = shops.filter((s) => s.prefecture === p);
    if (!list.length) continue;
    const url = `/pages/near/${encodeURIComponent(p)}`;
    put(url, page({ title: `${p}のビリヤード場（${list.length}店）`, desc: `${p}のビリヤード場${list.length}店の一覧。住所・営業時間・台数・大会情報。`, path: url, cur: 's', body: `<div class="band"><div class="wrap band-in"><p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/near">ビリヤード場</a></p><div class="ph"><h1>${p}のビリヤード場</h1><p>${list.length}店を掲載しています。</p></div><a class="btn btn-lime" href="/pages/near?pref=${encodeURIComponent(p)}">近い順・大会の多い順で探す</a></div></div><main class="wrap narrow"><div class="card list" style="margin-top:18px">${list.sort((a, b) => String(a.city).localeCompare(String(b.city), 'ja')).map((s) => `<a class="near-row" href="${s.url}"><span><b>${esc(s.name)}</b><small>${esc((s.city || '') + (s.station ? '・' + s.station : ''))}${s.tables.length ? '・' + esc(s.tables.join('・')) : ''}</small></span>${(s.tours || []).some((t) => t.upcoming) ? '<span class="badge b-off">大会あり</span>' : ''}</a>`).join('')}</div></main>` }));
  }
}

/* ================= BLOGS ================= */
function blogIndex(b) {
  const list = artsOf(b).filter(a => b !== 'live' || !updates.some(x => x.url === a.url));
  const intro = { news: '公式戦のスケジュール・エントリー情報と、VIBESのお知らせ。', results: '公式戦とハウストーナメントの試合結果。', 'house-tournament': '各店のハウストーナメント情報。', live: '会場から届いた試合速報。' }[b];
  let extra = '';
  if (b === 'results') extra = `<section class="sec"><div class="sec-h"><h2>最新の結果</h2></div><div class="card dark list">${withResults.slice(0, 30).map(rRow).join('')}</div></section>`;
  if (b === 'house-tournament') extra = `<section class="sec"><div class="sec-h"><h2>これからのハウストーナメント</h2><a href="/pages/tournaments?k=house">すべて</a></div><div class="card list">${upcoming.filter((t) => t.cat === 'house' && t.d >= today).slice(0, 20).map((t) => tRow(t, { showDate: true })).join('')}</div></section>`;
  const bulletin = b === 'live' && updates.length ? `<section class="sec"><div class="sec-h"><h2>最新の速報・試合結果</h2></div><div class="card list">${updates.map(a => nRow({ ...a, date:a.d })).join('')}</div></section>` : '';
  const liveTop = b === 'live' ? `<section class="sec"><div class="cols eq">
<div class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 style="font-size:18px">送り方</h2><ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px">${['公式LINEで「速報」と送る', 'スコア表・トーナメント表の写真を送る', 'VIBESが確認して、ここと大会ページに掲載'].map((x, i) => `<li style="display:grid;grid-template-columns:40px 1fr;gap:12px;align-items:center"><span class="disp" style="font-size:26px">0${i + 1}</span><b style="font-size:14px">${x}</b></li>`).join('')}</ol><a class="btn btn-lime" href="https://line.me/R/oaMessage/${encodeURIComponent(LINE_ID)}/?${encodeURIComponent('速報')}" target="_blank" rel="noopener">LINEで速報を送る</a></div>
<div class="card dark pad" style="display:flex;flex-direction:column;gap:8px"><b class="disp" style="font-size:20px;color:var(--lime);letter-spacing:.04em">LIVE</b><p style="font-size:13px;line-height:1.7">台のスコアをそのまま中継する機能は、準備ができ次第リリースします。</p><span class="badge b-soft" style="align-self:flex-start">VIBES DIGITAL LAB 開発中</span></div>
</div></section>` : '';
  const body = `<div class="band"><div class="wrap band-in"><p class="crumb"><a href="/">トップ</a></p><div class="ph"><h1>${blogs[b]}</h1><p>${intro}</p></div></div></div>
<main class="wrap">${bulletin}${liveTop}${b === 'results' ? extra : ''}${b === 'news' ? annualScheduleBanner() : ''}
<section class="sec">${b === 'results' ? '<div class="sec-h"><h2>結果の記事・まとめ</h2></div>' : b === 'live' ? '<div class="sec-h"><h2>過去の会場速報</h2></div>' : ''}${list.length ? `<div class="card list">${list.map(nRow).join('')}</div>` : `<div class="empty"><b>まだ記事はありません。</b><p>最初の1枚を送ってくれた方の速報から、ここに並びます。</p></div>`}</section>
${b === 'results' ? '' : extra}</main>`;
  put(`/blogs/${b}`, page({ title: blogs[b], desc: intro, path: `/blogs/${b}`, cur: cur[b], body }));
}

function article(a) {
  const rel = artsOf(a.blog).filter((x) => x !== a).slice(0, 5);
  const body = `<div class="band"><div class="wrap band-in narrow"><p class="crumb"><a href="/">トップ</a> ／ <a href="/blogs/${a.blog}">${blogs[a.blog] || a.blogTitle}</a></p>
<p class="disp" style="font-size:22px;color:var(--sub-d)">${a.date.replace(/-/g, '.')}</p><h1 style="font-size:clamp(22px,3vw,34px);font-weight:900;line-height:1.4">${esc(a.title)}</h1></div></div>
<main class="wrap narrow"><article class="prose" style="padding-top:24px">${fixHtml(a.body)}</article>
<div class="btns" style="margin-top:20px"><a class="btn btn-line btn-sm" href="https://line.me/R/share?text=${encodeURIComponent(a.title + ' ' + SITE + a.url)}" target="_blank" rel="noopener">LINEで送る</a><a class="btn btn-lineapp btn-sm" href="${LINE_ADD}" target="_blank" rel="noopener">公式LINEで受け取る</a></div>
${rel.length ? `<section class="sec"><div class="sec-h"><h2>${blogs[a.blog] || ''}の記事</h2></div><div class="card list">${rel.map(nRow).join('')}</div></section>` : ''}</main>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, datePublished: a.publishedAt, dateModified: a.updatedAt, publisher: { '@type': 'Organization', name: 'VIBES BILLIARDS' } };
  put(a.url, page({ title: a.title, desc: a.excerpt, path: a.url, cur: cur[a.blog], body, image: a.image?.url && !/cdn\.shopify/.test(a.image.url) ? a.image.url : undefined, extraHead: `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` }));
}

const LOCAL_FILES = ['vibes-kids-open-pc.jpg', 'vibes-kids-open-sq.jpg', 'vibes-live-table-pc.jpg', 'vibes-live-table-sq.jpg', 'vibes-og-new-features-2026-11.jpg', 'tee-v2-01.webp', 'tee-v2-02.webp', 'tee-v2-03.webp', 'tee-v2-04.webp', 'tee-v2-05.webp', 'tee-v2-06.webp', 'tee-v2-07.webp', 'tee-v2-08.webp', 'cap-v1-01.webp', 'Official_LOGO.png', 'vibes-icon-official-512.png', 'nba-kansai-20261129-tankyori-open.jpg'];
function fixHtml(h) {
  return String(h || '')
    .replace(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0792\/5533\/9107\/files\/([^"'?\s)]+)(\?[^"'\s)]*)?/g, (m, f) => (f === 'Official_LOGO.png' ? '/img/vibes-logo.png' : f === 'vibes-icon-official-512.png' ? '/img/icon-512.png' : LOCAL_FILES.includes(f) ? `/img/${f}` : m))
    .replace(/https:\/\/vibesbilliards\.com\//g, '/')
    .replace(/#FA4E02/gi, '#C0FC09');
}

/* ================= PLAYERS ================= */
function playersPages() {
  /* プロフィール＝①登録フォームから自動で届いたもの（data/inbox/players。lib/player-inbox.mjs）②運営者が確認して入れたもの（data/player-profiles.json。同じ名前はこちらの項目が優先） */
  let PROF = {}; try { PROF = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/player-profiles.json'), 'utf8')); } catch (e) {}
  const inbox = playerInbox(ROOT);
  const profKey = new Map(inbox.map);
  for (const k of Object.keys(PROF)) { if (k[0] === '_') continue; const kk = k.replace(/[\s　]/g, ''); profKey.set(kk, { ...(profKey.get(kk) || { name: k }), ...PROF[k] }); }
  console.log(`player entries: ${inbox.n} from the form · ${inbox.bad} skipped · ${profKey.size} profiles`);
  /* 大会の結果がまだ無い登録選手：プロフィールだけの選手ページを作る */
  const known = new Set([...players.values()].flatMap((p) => [String(p.name).replace(/[\s　]/g, ''), p.key]));
  const regOnly = [...profKey.entries()].filter(([k]) => !known.has(k)).map(([k, f]) => ({ name: f.name || k, key: k, url: `/pages/player/${k}`, disc: DISC[f.disc] ? f.disc : 'pocket', hasDisc: !!DISC[f.disc], f }));
  const list = [...players.values()].sort((a, b) => (a.last.d < b.last.d ? 1 : a.last.d > b.last.d ? -1 : b.wins.length - a.wins.length));
  const champs = list.filter((p) => p.wins.length), placed = list.filter((p) => !p.wins.length);
  const body = `<div class="band"><div class="wrap band-in"><p class="crumb"><a href="/">トップ</a></p><div class="ph"><h1>選手</h1><p>VIBESに載った大会の優勝者と入賞者を、選手ごとにまとめています。結果を掲載するたびに自動で増えていきます。</p></div></div></div>
<main class="wrap"><section class="sec"><div class="sec-h"><h2>優勝した選手</h2></div><div class="count">${champs.length}人</div><div class="hscroll" style="flex-wrap:wrap">${champs.map(pCard).join('')}</div></section>
${placed.length ? `<section class="sec"><div class="sec-h"><h2>入賞した選手</h2></div><div class="count">${placed.length}人（公式戦などの準優勝・3位）</div><div class="hscroll" style="flex-wrap:wrap">${placed.map(pCard).join('')}</div></section>` : ''}
${regOnly.length ? `<section class="sec"><div class="sec-h"><h2>登録した選手</h2></div><div class="count">${regOnly.length}人（ご本人の登録）</div><div class="chips">${regOnly.map((p) => `<a class="chip" href="${p.url}">${esc(p.name)}</a>`).join('')}</div></section>` : ''}
<section class="sec"><div class="empty"><b>ご本人の方へ</b><p>所属・ホームのお店・使用キュー・主な戦績・SNS などを、選手ページに追加できます。</p><a class="btn btn-lime btn-sm" href="/pages/player-entry">選手情報を登録する</a></div></section></main>`;
  put('/pages/players', page({ title: '選手', desc: 'ビリヤード大会の優勝者・入賞者を選手ごとに。成績が自動でたまる選手ページ。', path: '/pages/players', cur: 'p', body }));
  const FEATURE = { '西本優子': '/pages/yuko-nishimoto', '宮下綾香': '/pages/ayaka-miyashita' };
  /* 選手のプロフィール（本人の申請を運営者が確認して data/player-profiles.json に入れたもの）。項目は特集ページと同じ並び：肩書き・所属 → 使用用具 → 戦績 → SNS */
  const profCard = (p) => {
    const f = profKey.get(String(p.name).replace(/[\s　]/g, '')) || profKey.get(p.key); if (!f) return '';
    const row = (l, v) => (v ? `<div style="display:grid;grid-template-columns:7.5em minmax(0,1fr);gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><span style="font-size:12px;font-weight:700;color:var(--sub)">${l}</span><span style="font-size:14px;line-height:1.7">${v}</span></div>` : '');
    const lines = (a) => [].concat(a || []).filter(Boolean).map((x) => esc(x)).join('<br>');
    const sns = [f.insta && `<a href="https://www.instagram.com/${esc(String(f.insta).replace(/^@/, ''))}/" target="_blank" rel="noopener">Instagram @${esc(String(f.insta).replace(/^@/, ''))}</a>`, f.x && `<a href="https://x.com/${esc(String(f.x).replace(/^@/, ''))}" target="_blank" rel="noopener">X @${esc(String(f.x).replace(/^@/, ''))}</a>`, f.yt && (/^https:\/\//.test(f.yt) ? `<a href="${esc(f.yt)}" target="_blank" rel="noopener">YouTube</a>` : `YouTube ${esc(f.yt)}`)].filter(Boolean).join('　');
    const body = row('よみ', [f.kana, f.en].filter(Boolean).map(esc).join('／')) + row('区分', esc(f.kind || '')) + row('所属', [f.org, f.shop].filter(Boolean).map(esc).join('／')) + row('契約', esc(f.sponsor || '')) + row('プロ入り', esc(f.pro_year || '')) + row('クラス', esc(f.cls || '')) + row('キュー', esc(f.cue || '')) + row('シャフト', esc(f.shaft || '')) + row('タップ', esc(f.tip || '')) + row('主な成績', lines(f.titles)) + row('国際大会', lines(f.world)) + row('自己記録', esc(f.best || '')) + row('SNS', sns) + row('ひとこと', esc(f.msg || ''));
    return body ? `<section class="sec"><div class="sec-h"><h2>プロフィール</h2></div><div class="card pad" style="padding-top:6px;padding-bottom:6px">${body}</div><p class="muted" style="font-size:12px">ご本人の登録をもとに掲載しています。</p></section>` : '';
  };
  /* 特集ページ「ストリート」（男性の選手用のデザイン。2026-12-09）：プロフィールに "feature":"street" を入れた選手だけ /pages/feature/<名前> に出す */
  put('/pages/feature-sample-street', { raw: featureStreet('山田 太郎', STREET_SAMPLE, { sample: true, noindex: true, discEn: 'CAROM / 3-CUSHION' }) });
  for (const p of list) { const f = profKey.get(String(p.name).replace(/[\s　]/g, '')) || profKey.get(p.key); if (f && f.feature === 'street') { const u = `/pages/feature/${encodeURIComponent(p.key)}`; put(u, { raw: featureStreet(p.name, f, { url: u, player: p.url, wins: p.wins.length, recs: p.recs.length, discEn: DISC[p.disc].en }) }); FEATURE[p.key] = u; } }
  for (const p of regOnly) {
    const f = p.f; if (f.feature === 'street') { const u = `/pages/feature/${encodeURIComponent(p.key)}`; put(u, { raw: featureStreet(p.name, f, { url: u, player: p.url, discEn: p.hasDisc ? DISC[p.disc].en : 'BILLIARDS' }) }); FEATURE[p.key] = u; }
    const body = `<div class="band"><div class="wrap band-in narrow"><p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/players">選手</a></p>
<div style="display:flex;align-items:center;gap:16px">${ball(p.name, p.disc === 'carom', true)}<div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:11px;font-weight:700;color:var(--sub-d)">PLAYER</span><h1 style="font-size:28px;font-weight:900">${esc(p.name)}</h1>${p.hasDisc ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--sub-d)">${fdot(p.disc)}${esc(f.discJa || DISC[p.disc].ja)}</span>` : ''}</div></div></div></div>
<main class="wrap narrow">${profCard(p)}
${FEATURE[p.key] ? `<section class="sec"><a class="card dark pad" href="${FEATURE[p.key]}" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;text-decoration:none"><span><b style="display:block;font-size:15px">特集ページ</b><span style="display:block;font-size:12px;color:var(--sub-d);margin-top:4px">プロフィールと使用用具をまとめました。</span></span><span class="btn btn-sm" style="background:var(--chalk);color:var(--night)">見る</span></a></section>` : ''}
<section class="sec"><p class="muted" style="font-size:12px">このページは、ご本人の登録をもとに作成しました。VIBESに大会の結果が載ると、成績がここに追加されます。</p></section></main>`;
    put(p.url, page({ title: `${p.name}（ビリヤード選手）`, desc: `${p.name}選手のプロフィール。`, path: p.url, cur: 'p', body }));
  }
  const INSTA = { '西本優子': 'yuko.nishimoto.10' }; /* players' Instagram accounts (given by the operator): shown on their player page */ /* players with a feature page: a link is added to their player page */
  for (const p of list) {
    const carom = p.disc === 'carom';
    const body = `<div class="band"><div class="wrap band-in narrow"><p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/players">選手</a></p>
<div style="display:flex;align-items:center;gap:16px">${ball(p.name, carom, true)}<div style="display:flex;flex-direction:column;gap:4px"><span style="font-size:11px;font-weight:700;color:var(--sub-d)">PLAYER</span><h1 style="font-size:28px;font-weight:900">${esc(p.name)}</h1><span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--sub-d)">${fdot(p.disc)}${DISC[p.disc].ja}</span></div></div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">
<div style="display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:16px;background:var(--night2)"><span class="disp" style="font-size:34px;color:var(--lime)">${p.wins.length}</span><span style="font-size:10px;font-weight:700;color:var(--sub-d)">優勝</span></div>
<div style="display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:16px;background:var(--night2)"><span class="disp" style="font-size:34px">${p.recs.length}</span><span style="font-size:10px;font-weight:700;color:var(--sub-d)">掲載大会</span></div>
<div style="display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:16px;background:var(--night2)"><span class="disp" style="font-size:34px">${md(p.last.d)}</span><span style="font-size:10px;font-weight:700;color:var(--sub-d)">最新の結果</span></div></div>
<a class="btn btn-lime btn-block" href="${LINE_ADD}" target="_blank" rel="noopener">${svg('plus', 18, 'currentColor', 2.4)}フォローして結果をLINEで受け取る</a></div></div>
<main class="wrap narrow"><section class="sec"><div class="sec-h"><h2>VIBESに載った成績</h2></div>
<div class="card list">${p.recs.map(({ t, rank }) => `<a class="row" href="${t.url}" style="grid-template-columns:64px minmax(0,1fr) auto"><span class="tm" style="font-size:20px">${md(t.d)}</span><span><span class="tt">${esc(t.title)}</span><span class="vv" style="display:block">${catBadge(t)} ${esc(DISC[t.disc].ja)}・${esc(t.venue)}</span></span><b style="font-size:14px${rank === '優勝' ? '' : ';font-weight:700;color:var(--sub)'}">${rank}</b></a>`).join('')}</div>
<p class="muted" style="font-size:12px">VIBESが掲載した大会の結果から、自動でこのページに追加されます。</p></section>
${profCard(p)}
${INSTA[p.key] ? `<section class="sec"><a class="card pad" href="https://www.instagram.com/${INSTA[p.key]}/" target="_blank" rel="noopener" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;text-decoration:none"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/></svg><span><span style="display:block;font-size:11px;font-weight:700;color:var(--sub)">Instagram</span><b style="display:block;font-size:15px">@${INSTA[p.key]}</b></span><span class="btn btn-sm">見る</span></a></section>` : ''}
${FEATURE[p.key] ? `<section class="sec"><a class="card dark pad" href="${FEATURE[p.key]}" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;text-decoration:none"><span><b style="display:block;font-size:15px">特集ページ</b><span style="display:block;font-size:12px;color:var(--sub-d);margin-top:4px">これまでの戦績と記録をまとめました。</span></span><span class="btn btn-sm" style="background:var(--chalk);color:var(--night)">見る</span></a></section>` : ''}
<section class="sec"><div class="card dark pad" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center"><span><b style="display:block;font-size:14px">ご本人の方へ</b><span style="display:block;font-size:12px;color:var(--sub-d);margin-top:4px">所属・使用キュー・主な戦績・SNS を追加できます。</span></span><a class="btn btn-sm" style="background:var(--chalk);color:var(--night)" href="/pages/player-entry">登録する</a></div></section></main>`;
    put(p.url, page({ title: `${p.name}（ビリヤード選手）`, desc: `${p.name}選手の成績：${p.recs.map(({ t, rank }) => `${md(t.d)} ${t.title} ${rank}`).join('、')}`.slice(0, 160), path: p.url, cur: 'p', body }));
  }
}

/* ================= DISCIPLINE PAGES ================= */
/* banner that leads to VIBES 3C LAB (/pages/3c-lab) */
const LAB_BANNER = `<section class="sec"><a class="lab-bn" href="/pages/3c-lab"><span class="k">はじめての人へ</span><span class="t">VIBES 3C LAB</span><b>スリークッションを、これから楽しみたい人へ。</b><small>ルールと「取り口」8の形が分かる、取り口辞典。</small><span class="btn btn-lime">3C LAB をひらく</span><span class="bl" aria-hidden="true"><i></i><i></i><i></i></span></a></section>`;
/* banner on the carom page that leads to VIBES PERSONAL DATA NOTE (/pages/personal-data-note) */
const NOTE_BANNER = `<section class="sec"><a class="note-bn" href="/pages/personal-data-note"><span class="tx"><span class="k">VIBES PERSONAL DATA NOTE　無料・登録なし</span><b>普段の練習ゲームから自分の記録をつけてみませんか？</b><small>得点とイニングを入れるだけ。アベレージの伸びと勝ち負けが、グラフで見えます。</small></span><span class="bt"><span class="btn btn-lime">記録をはじめる</span><svg viewBox="0 0 200 116" aria-hidden="true"><rect width="200" height="116" rx="12" fill="#262A35"/><rect x="10" y="10" width="180" height="96" rx="4" fill="#1E5AA8"/><circle cx="10.0" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="10.0" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="32.5" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="32.5" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="55.0" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="55.0" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="77.5" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="77.5" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="100.0" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="100.0" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="122.5" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="122.5" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="145.0" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="145.0" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="167.5" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="167.5" cy="111" r="1.4" fill="#F3F4EF"/><circle cx="190.0" cy="5" r="1.4" fill="#F3F4EF"/><circle cx="190.0" cy="111" r="1.4" fill="#F3F4EF"/><polyline points="26,86 52,78 78,82 104,62 130,66 156,44 176,30" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/><circle cx="26" cy="86" r="4.2" fill="#fff"/><circle cx="52" cy="78" r="4.2" fill="#fff"/><circle cx="78" cy="82" r="4.2" fill="#fff"/><circle cx="104" cy="62" r="4.2" fill="#fff"/><circle cx="130" cy="66" r="4.2" fill="#fff"/><circle cx="156" cy="44" r="5.4" fill="#F2C200"/><circle cx="176" cy="30" r="6.4" fill="#D7262E"/></svg></span></a></section>`;
function discPage(key, handle) {
  const d = DISC[key];
  const pg = pages[handle];
  const up = upcoming.filter((t) => t.disc === key && t.d >= today);
  const res = withResults.filter((t) => t.disc === key).slice(0, 12);
  const kw = key === 'carom' ? /キャロム|スリークッション|3C|3C|関東アマ|NBA|バンド|ADAM/ : key === 'heyball' ? /ヘイボール|HEYBALL|HeyBall/i : /ナインボール|9ボール|10ボール|JPBA|JAPA|ポケット|プール/;
  const news = currentArticles.filter((a) => a.blog !== 'house-tournament' && kw.test(a.title)).slice(0, 8);
  const body = `<div class="band band-disc bd-${key}"><div class="wrap band-in"><p class="crumb"><a href="/" style="color:#fff">トップ</a></p>
<span class="disp bd-en" style="font-size:clamp(56px,10vw,120px)">${d.en}</span><div class="ph" style="padding-top:0"><h1>${esc(pg?.title || d.ja)}</h1><p style="color:#fff;opacity:.85">${esc(stripTxt(pg?.body))}</p></div>
<a class="btn btn-lime" href="/pages/tournaments?g=${key}">${d.ja}の大会をさがす</a></div></div>
<main class="wrap">${key === 'carom' ? LAB_BANNER + NOTE_BANNER : ''}<section class="sec"><div class="sec-h"><h2>これからの大会</h2><a href="/pages/tournaments?g=${key}">すべて（${up.length}件）</a></div>${up.length ? `<div class="card list">${up.slice(0, 15).map((t) => tRow(t, { showDate: true })).join('')}</div>` : '<div class="empty"><b>開催予定の大会はまだありません。</b></div>'}</section>
<section class="sec"><div class="cols"><div style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2>試合結果</h2><a href="/blogs/results">すべて</a></div>${res.length ? `<div class="card dark list">${res.map(rRow).join('')}</div>` : '<div class="empty"><b>まだ結果はありません。</b></div>'}</div>
<div style="display:flex;flex-direction:column;gap:12px"><div class="sec-h"><h2>NEWS</h2><a href="/blogs/news">すべて</a></div>${news.length ? `<div class="card list">${news.map(nRow).join('')}</div>` : '<div class="empty"><b>関連するNEWSはまだありません。</b></div>'}</div></div></section>
${key === 'heyball' ? '<section class="sec"><a class="tile" href="/pages/heyball"><b>HEYBALL（ヘイボール）とは？</b><small>ルール・テーブル・はじめ方</small></a></section>' : ''}
<section class="sec">${discTiles()}</section></main>`;
  put(`/pages/${handle}`, page({ title: pg?.title || d.ja, desc: stripTxt(pg?.body), path: `/pages/${handle}`, cur: { pocket: 'pk', carom: 'cr', heyball: 'hb' }[key], body }));
}
const stripTxt = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();

/* ================= PORTED CONTENT PAGES ================= */
/* shaft page (ported from the old theme): the site's own .hero/.card/.badge rules must not reach inside it, and the old orange accent becomes lime (as a background, with night-colour text) */
const SHAFT_FIX = `.sx .hero{display:block;gap:0}.sx .card{box-shadow:none}.sx .card.paper{box-shadow:inset 0 0 0 1px var(--line)}.sx .badge{font-size:inherit;white-space:normal}
.sx .card.acc,.sx .pill.acc,.sx .btn.acc,.sx .badge,.sx details[open] summary::after,.sx .mtl .pr.ask,.sx .opts a:hover .arr{color:#171A22}
.sx .card.acc .sm,.sx .card.acc .micro,.sx .card.acc .idx{color:#171A22}
.sx .ast,.sx .ast.on-dark{color:#fff}.sx .flow .s{color:inherit}
.sx .cmp td.me::before{background:#171A22}.sx .cmpfig .lg .b::before{background:#1E5AA8}
.sx .cmpfig svg [stroke="#C0FC09"]{stroke:#1E5AA8}.sx .cmpfig svg [fill="#C0FC09"]{fill:#1E5AA8}
.sx img,.sx svg{max-width:100%}.sx .w>*,.sx section>*{min-width:0}`;
function port(file, { upcomingHtml = '', snippets = {}, orange, css = '' } = {}) {
  let h = fs.readFileSync(path.join(THEME, file), 'utf8');
  if (orange) h = h.replace(/#FA4E02/gi, orange);
  h = h.replace(/\{%-?\s*schema\s*-?%\}[\s\S]*?\{%-?\s*endschema\s*-?%\}/g, '')
    .replace(/\{%-?\s*comment\s*-?%\}[\s\S]*?\{%-?\s*endcomment\s*-?%\}/g, '')
    .replace(/\{%-?\s*paginate[\s\S]*?\{%-?\s*endpaginate\s*-?%\}/g, '')
    .replace(/\{%-?\s*if keys\.size > 0\s*-?%\}[\s\S]*?\{%-?\s*else\s*-?%\}([\s\S]*?)\{%-?\s*endif\s*-?%\}/g, (m, empty) => upcomingHtml || empty)
    .replace(/\{\{\s*'[^']+'\s*\|\s*asset_url\s*\|\s*stylesheet_tag\s*\}\}/g, '')
    .replace(/\{%-?\s*render '([^']+)'\s*-?%\}/g, (m, n) => snippets[n] ?? '')
    .replace(/\{%-?\s*assign[\s\S]*?%\}/g, '')
    .replace(/\{\{\s*shaft_url\s*\}\}/g, '/products/vibes-carbon-shaft')
    .replace(/\{\{\s*shaft_delivered\s*\}\}/g, () => shaftServiceNotice(true) + shaftDelivSx())
    .replace(/\{\{\s*icon\s*\}\}&width=\d+/g, '/img/icon-512.png').replace(/\{\{\s*icon\s*\}\}/g, '/img/icon-512.png');
  h = fixHtml(h).replace(/Shopifyのカートは使いません。/g, '').replace(/#C6FF1F/gi, '#C0FC09').replace(/#0A0A09/gi, '#171A22');
  const left = h.match(/\{[{%][^}]*[}%]\}/g);
  if (left) console.warn('Liquid left in', file, left.slice(0, 3));
  return h + (css ? `<style>${css}</style>` : '');
}
function contentPages() {
  const hbUp = upcoming.filter((t) => t.disc === 'heyball' && t.d >= today);
  const jpaUp = upcoming.filter((t) => /JPA/.test(t.source_name || '') && t.d >= today);
  const list = (l) => (l.length ? `<div class="card list" style="margin:8px 0">${l.map((t) => tRow(t, { showDate: true })).join('')}</div>` : '');
  const legacyPage = (url, file, title, desc, curK, opt) => put(url, page({ title, desc, path: url, cur: curK, legacy: true, body: `<main>${port(file, opt)}</main>` }));
  legacyPage('/pages/heyball', 'sections/vibes-heyball.liquid', 'HEYBALL（ヘイボール）とは？', stripTxt(pages.heyball?.body).slice(0, 150), 'hb', { upcomingHtml: list(hbUp) });
  legacyPage('/pages/jpa', 'sections/vibes-jpa.liquid', 'JPA（プールリーグ）とは？', stripTxt(pages.jpa?.body).slice(0, 150), '', { upcomingHtml: list(jpaUp) });
  legacyPage('/pages/app', 'sections/vibes-app.liquid', 'VIBESアプリ', 'VIBESはスマホのホーム画面に置いて使える無料アプリです。', '');
  legacyPage('/pages/wear', 'sections/vibes-wear-page.liquid', 'Wear Vibes（オフィシャルTシャツ）', stripTxt(pages.wear?.body).slice(0, 150), '', { snippets: { 'vibes-wear': fs.readFileSync(path.join(THEME, 'snippets/vibes-wear.liquid'), 'utf8') }, css: '.vb .tees .tee-in img{background:#E4E5DF linear-gradient(100deg,#E4E5DF 40%,#F4F4F0 50%,#E4E5DF 60%) 0 0/200% 100%;animation:vbph 1.4s linear infinite}@keyframes vbph{to{background-position:-200% 0}}@media(prefers-reduced-motion:reduce){.vb .tees .tee-in img{animation:none}}' });
  legacyPage('/pages/shaft', 'sections/vibes-shaft-page.liquid', 'Vibes Carbon Shaft｜パターンオーダーのカーボンシャフト', stripTxt(pages.shaft?.body).slice(0, 150), '', { snippets: { 'vibes-gallery': '' }, orange: '#C0FC09', css: SHAFT_FIX });

  // standalone apps (own full-screen layout)
  const lt = fs.readFileSync(path.join(THEME, 'templates/page.live-table.liquid'), 'utf8')
    .replace('{% layout none %}', '').replace(/\{\{\s*canonical_url\s*\}\}/g, SITE + '/pages/live-table').replace(/\{%-? if settings\.favicon[\s\S]*?endif -?%\}/, '<link rel="icon" href="/img/favicon-64.png">').replace('{{ content_for_header }}', '')
    .replace(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0792\/5533\/9107\/files\/vibes-live-table-v3\.css\?v=\d+/, '/apps/live-table/vibes-live-table-v3.css').replace(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0792\/5533\/9107\/files\/vibes-live-table-v4\.js\?v=\d+/, '/apps/live-table/vibes-live-table-v4.js');
  const ltHtml = fixHtml(lt).replace('</head>', '<style>#lt-root input,#lt-root select{min-width:0;max-width:100%;box-sizing:border-box}</style></head>');
  /* the old phone scoreboard stays at its URL but is no longer linked from the site (DIGITAL LAB is in development) */
  /* the old carom counter (VIBES LIVE TABLE) is closed (2026-11-17): 3-cushion scoring is DIGITAL LAB, used with a usage code. The code stays; these addresses send people on. */
  put('/pages/live-table', { raw: ltHtml.replace('<head>', `<head><script>location.replace(/[?&]mode=pocket/.test(location.search)?'/pages/bowlard/?mode=pocket':'/pages/digital-lab')</script>`).replace('</head>', '<meta name="robots" content="noindex"></head>') });
  /* ポケットビリヤード練習プログラム：ボーラードスコア = the same app opened on the pocket tab with ボーラード preselected and the carom tab hidden */
  put('/pages/bowlard', { raw: ltHtml.split(SITE + '/pages/live-table').join(SITE + '/pages/bowlard').replace(/<title>[^<]*<\/title>/, '<title>ボーラードスコア｜ポケットビリヤード練習プログラム｜VIBES BILLIARDS</title>')
    .replace('<head>', `<head><script>if(/[?&]mode=carom/.test(location.search))location.replace('/pages/digital-lab');</script><script>try{var k='vibes-live-table-v1',d=JSON.parse(localStorage.getItem(k)||'{}')||{};d.prefs=d.prefs||{};d.prefs.pocket=d.prefs.pocket||{};if(!d.pocket)d.prefs.pocket.disc='bowl';localStorage.setItem(k,JSON.stringify(d));if(!/[?&]mode=/.test(location.search))history.replaceState(null,'',location.pathname+'?mode=pocket')}catch(e){}</script><style>.tab[data-v="carom"]{display:none!important}body .tabs .tab{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;box-sizing:border-box}@media (max-width:560px){body .tabs{grid-template-columns:repeat(3,1fr)}}@media (orientation:landscape) and (max-height:540px){body.ingame .tabs .tab{min-height:0}}.to3c{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 16px;background:#1E5AA8;color:#fff;font:900 14px/1.4 "Noto Sans JP",system-ui,sans-serif;text-decoration:none;text-align:center}.to3c span{background:#fff;color:#171A22;border-radius:999px;padding:4px 10px;font-size:12px;white-space:nowrap}</style>`).replace('<div id="lt-root">', '<a class="to3c" href="/pages/digital-lab">スリークッションのスコアボードは DIGITAL LAB FOR CAROM へ<span>見る</span></a><div id="lt-root">') });
  const kids = fs.readFileSync(path.join(THEME, 'templates/page.kids.liquid'), 'utf8')
    .replace('{% layout none %}', '').replace(/\{\{\s*canonical_url\s*\}\}/g, SITE + '/pages/kids').replace(/\{%-? if settings\.favicon[\s\S]*?endif -?%\}/, '<link rel="icon" href="/img/favicon-64.png">').replace('{{ content_for_header }}', '')
    .replace(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0792\/5533\/9107\/files\/vibes-kids-v2\.css\?v=\d+/, '/apps/kids/vibes-kids-v2.css').replace(/https:\/\/cdn\.shopify\.com\/s\/files\/1\/0792\/5533\/9107\/files\/vibes-kids-v2\.js\?v=\d+/, '/apps/kids/vibes-kids-v2.js');
  /* KIDS brain games (static/apps/kids-brain.html, one source, three pages) + the cards that lead to them on the KIDS page */
  const KB = [['kids-memory', 'memory', 'ボールあわせ', 'ビリヤードの球で遊ぶ神経衰弱。同じ番号・同じ色の球を2枚さがす、子ども向けの脳トレゲーム。', 'しんけいすいじゃく', 'おなじ たまを 2まい さがす。きおくりょくの ゲーム'],
    ['kids-pocket', 'pocket', 'どの ポケットに はいる？', '白い球がクッションではね返って、どのポケットに入るかを当てる、子ども向けの脳トレゲーム。', 'よそう パズル', 'クッションで はねかえる みちを かんがえる ゲーム'],
    ['kids-order', 'order', 'じゅんばん タッチ', '1番から順番に球をタッチ。9ボールのルールで遊ぶ、子ども向けの脳トレゲーム。', 'スピード', '1ばんから じゅんばんに すばやく タッチする ゲーム']];
  const kbSrc = fs.readFileSync(path.join(ROOT, 'static/apps/kids-brain.html'), 'utf8');
  KB.forEach(([p, g, t, d]) => put('/pages/' + p, { raw: kbSrc.replace('__GAME__', g).replace('__TITLE__', t).replace('__DESC__', d).replace('__PATH__', p) }));
  const kbCards = `<section id="brain" style="margin-top:22px;padding:46px clamp(16px,4vw,40px) 42px;background:#1F2C38;color:#FFF8EA"><div style="max-width:1000px;margin:0 auto"><h2 class="st" style="--hd:#FFF8EA;--hs:#F2B43A">Brain</h2><p style="margin:0 0 20px;text-align:center;font:700 15px/1.8 var(--body)">のうトレ ゲーム ─ あたまを つかって あそぼう。あそんだら、おうちの人と ほんものの ビリヤードへ！</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">${KB.map(([p, g, t, d, k, j]) => `<a href="/pages/${p}" style="display:block;background:#FFF8EA;color:#1F2C38;border-radius:18px;padding:16px 16px 14px;text-decoration:none;border:3px solid #F2B43A"><span style="display:inline-block;font:700 12px var(--body);background:#F2B43A;border-radius:999px;padding:3px 10px">${k}</span><b style="display:block;font:400 22px/1.35 var(--pop);margin:8px 0 4px">${t}</b><span style="display:block;font:700 13px/1.6 var(--body)">${j}</span></a>`).join('')}</div></div></section>`;
  put('/pages/kids', { raw: fixHtml(kids).replace('</body>', `<script>(function(){var h=${JSON.stringify(kbCards)},n=0,t=setInterval(function(){var g=document.getElementById('game');if(g||++n>40){clearInterval(t);if(document.getElementById('brain'))return;if(g)g.insertAdjacentHTML('beforebegin',h);else document.getElementById('kids-root').insertAdjacentHTML('beforeend',h);if(location.hash==='#brain'){var b=document.getElementById('brain');if(b)b.scrollIntoView();}}},100);})();</script></body>`) });
  /* DIGITAL LAB 利用コード: the gate script goes into the <head> of the scoreboard pages (not the phone remote) */
  const gateSrc = fs.readFileSync(path.join(ROOT, 'static/js/lab-gate.js'), 'utf8');
  const gated = (f) => { const h = fs.readFileSync(path.join(ROOT, 'static/apps/' + f), 'utf8'); if (!h.includes('<head>')) throw new Error('no <head> in ' + f); return h.replace('<head>', () => '<head><script>' + gateSrc + '</script>'); };
  put('/pages/count-3c', { raw: gated('count-3c.html') });
  /* studio monitor (camera + score + super shot). The phone remote (?r=<6 digits>) of the same page must open without a shop code. */
  put('/pages/count-studio', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/count-studio.html'), 'utf8').replace('<head>', () => '<head><script>if(!/[?&]r=\\d{6}/.test(location.search)){' + gateSrc + '}</script>') });
  put('/pages/digilab-intro', { raw: '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="https://vibesbilliards.com/pages/digital-lab"><meta http-equiv="refresh" content="0;url=/pages/digital-lab#studio"><title>VIBES DIGITAL LAB</title><a href="/pages/digital-lab#studio">VIBES DIGITAL LAB の紹介ページへ</a>' });
  /* guide page is unpublished for now (static/apps/count-3c-guide.html). Re-add put('/pages/count-3c-guide', …) to publish. */
  // Keep the start menu and its startup scripts in one offline-cached document.
  // Installed monitors can still have an older cache-first service worker.
  const countHome = gated('count-home.html').replace(
    /<script src="\/js\/([\w-]+\.js)"><\/script>/g,
    (_, name) => {
      const source = fs.readFileSync(path.join(ROOT, 'static/js', name), 'utf8');
      return '<script>' + source.replace(/<\/script/gi, '<\\/script') + '</script>';
    }
  );
  put('/pages/count', { raw: countHome });
  put('/pages/count-pocket', { raw: gated('count-pocket.html') });
  put('/pages/count-remote', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/count-remote.html'), 'utf8') });
  put('/pages/count-tour', { raw: gated('count-tour.html') });
  /* VIBES LIVE: the address told to people (/live). data/config.json "youtubeLive" = channel URL; empty = 準備中 */
  {
    let yt = ''; try { yt = String(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/config.json'), 'utf8')).youtubeLive || ''); } catch {}
    const ok = /^https:\/\/(www\.)?youtube\.com\//.test(yt);
    const body = `<div class="band"><div class="wrap band-in"><p class="crumb"><a href="/" style="color:#fff">トップ</a></p><span class="disp" style="font-size:clamp(56px,13vw,120px);color:var(--chalk)">VIBES LIVE</span><div class="ph" style="padding-top:0"><h1>ビリヤードの試合を、ライブ配信で。</h1><p style="color:#fff;opacity:.85">スリークッションやポケットの試合を、スコアつきの映像で YouTube から配信します。</p></div>${ok ? `<a class="btn btn-lime" href="${esc(yt)}" target="_blank" rel="noopener">YouTube で見る</a>` : '<span class="btn" style="background:var(--night2);color:var(--chalk);cursor:default">配信は準備中です</span>'}</div></div>
<main class="wrap"><section class="sec"><div class="card pad" style="display:flex;flex-direction:column;gap:10px"><b style="font-size:17px">${ok ? '配信の見かた' : '配信開始のお知らせを受け取る'}</b><span style="font-size:14px;line-height:1.8;color:var(--sub)">${ok ? '上のボタンから YouTube のチャンネルを開き、「チャンネル登録」をすると、配信が始まったときに通知が届きます。' : '配信の開始は、NEWS と公式LINE でお知らせします。'}</span><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-dark btn-sm" href="/blogs/news">NEWS を見る</a><a class="btn btn-sm" style="background:#06C755;color:#fff" href="${LINE_ADD}" target="_blank" rel="noopener">公式LINE を友だち追加</a></div></div></section></main>`;
    const lv = page({ title: 'VIBES LIVE｜ビリヤードの試合ライブ配信', desc: 'VIBES BILLIARDS のライブ配信。スリークッションやポケットの試合を、スコアつきの映像で YouTube から配信します。', path: '/live', body });
    put('/live', lv);
  }
  /* VIBES 3C LAB: beginners' page = a text dictionary of the 15 patterns (no video). data/3c-lab.json patterns; empty fields are left out */
  {
    const lab = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/3c-lab.json'), 'utf8'));
    const labPos = labPositions(); /* position cards: paths worked out from data/3c-lab-shots.json */
    const courses = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/3c-lab-courses.json'), 'utf8'));
    buildLabCourses(put, courses, labPos.cards);
    const nm = (v) => { const k = String(v || '').match(/^(.*?)（(.*)）$/); return k ? [k[1], k[2]] : [String(v || ''), '']; };
    const P = lab.patterns.map((x, i) => ({ ...x, no: String(i + 1).padStart(2, '0'), nm: nm(x.pattern_jp) }));
    const chips = P.map((x) => `<a href="#pat-${x.no}">${esc(x.nm[0])}</a>`).join('');
    const row = (k, v, c) => (v ? `<div><dt>${k}</dt><dd${c ? ` class="${c}"` : ''}>${esc(v)}</dd></div>` : '');
    const card = (x) => `<article class="l3-c" id="pat-${x.no}"><header><span class="n">${x.no} / ${P.length}</span><h3>${esc(x.nm[0])}${x.nm[1] ? `<small>${esc(x.nm[1])}</small>` : ''}</h3><p class="lg" style="margin:0">${x.pattern_en ? `<span lang="en">${esc(x.pattern_en)}</span>` : ''}${x.pattern_kr ? `<span lang="ko">${esc(x.pattern_kr)}</span>` : ''}</p></header><dl>${row('ひとこと定義', x.summary, 'sm')}${LAB_FIG ? fig(x) : ''}${row('軌道（クッションの入り方）', x.cushion_route, 'rt')}${row('狙い方・実戦のポイント', x.key_point)}</dl></article>`;
    const LAB_FIG = false; /* 軌道図は運営者の指示で取り下げ中（2026-11-16「取り口と図が違う」）。正しい図ができたら true に */
    const fig = (x) => { const g = labSvg(x.id, esc(x.nm[0] + 'の軌道図。' + (x.cushion_route || ''))); return g ? `<div class="fg">${g}</div>` : ''; };
    const cats = [...new Set(P.map((x) => x.category))];
    const cards = cats.map((c) => `<h3 class="l3-cat">${esc(c)}</h3><div class="l3-dic">${P.filter((x) => x.category === c).map(card).join('')}</div>`).join('');
    put('/pages/3c-lab', page({ title: 'VIBES 3C LAB｜スリークッションの取り口辞典・基礎理論・システム計算', desc: `スリークッションの取り口を学ぶ実戦講座と配置カード${labPos.cards.length}枚。厚み・回転・キスの見直し、空クッション、3つのシステム計算を実台の練習につなげます。`, path: '/pages/3c-lab', cur: 'cr', body: fs.readFileSync(path.join(ROOT, 'static/apps/3c-lab.html'), 'utf8').replace('__CHIPS__', () => chips).replace('__CARDS__', () => cards).replaceAll('__POSN__', () => String(labPos.cards.length)).replace('__POS__', () => JSON.stringify(labPos).replace(/</g, '\\u003c')) }));
  }
  /* VIBES DIGITAL LAB: intro pages (screens only for now; the flow to start using it is published once decided) */
  {
    /* opens the official LINE chat with a ready-made first message. Its first line and wording are chosen so the LINE auto-reply (house tournament / shop report) does not mistake it for something else */
    const LINE_LAB = 'https://line.me/R/oaMessage/%40361mehjz/?' + encodeURIComponent('【デジラボ相談】\n店名：\n地域：\n台数：\n種目（キャロム／ポケット）：\nご要望：');
    const fig = (f, t, d) => `<figure class="dl-f"><img src="/img/dlab/${f}.jpg" alt="${esc(t)}" width="1280" height="720" loading="lazy"><figcaption><b>${esc(t)}</b><span>${esc(d)}</span></figcaption></figure>`;
    const dl = (o) => `<div class="band" style="background:var(--night)"><div class="wrap band-in"><p class="crumb"><a href="/" style="color:#fff">トップ</a></p><span class="disp" style="font-size:clamp(44px,11vw,104px);color:var(--chalk)">DIGITAL LAB</span><div class="ph" style="padding-top:0"><h1>${o.h1}</h1><p style="color:#fff;opacity:.85">${o.lead}</p></div><span class="badge b-off" style="align-self:flex-start">${o.badge}</span></div></div>
<main class="wrap"><section class="sec"><div class="dl-cz"><span class="k">いちばんの特徴</span><b class="t">カスタマイズ</b><p>お店の要望を、そのまま画面と機能に反映します。決まった形を押しつけるのではなく、お店ごとに作り変える。それが VIBES DIGITAL LAB です。</p>
<div class="ex"><div><span>A店の場合</span><b>「数字をもっと大きくしてほしい」</b><small>離れた席からも見えるよう、点数の表示を大きくします。</small></div><div><span>B店の場合</span><b>「リーグ戦をやるので、その機能がほしい」</b><small>リーグ表や組み合わせなど、お店の大会に合わせた機能を足します。</small></div></div>
<p class="e">お店の要望に応えるのが、VIBES DIGITAL LAB。</p></div></section>
<section class="sec"><div class="dl-two"><div class="n"><span class="k">用意するもの</span><b>必要なものは、お店でそろえていただきます</b><ul class="dl-ul"><li>モニター（画面を映すもの）</li><li>パソコン、またはタブレット</li><li>テンキー（操作に使います）</li><li>マウス（パソコンのとき。最初の設定に使います）</li><li>Wi-Fi などのインターネット</li></ul><small>すでにお店にあるものは、そのまま使えます。</small></div>
<div class="n"><span class="k">導入のご相談</span><b>お店に合わせた使い方をご案内します</b><small>お店の名前・台数・ご要望を、公式LINE からお知らせください。</small><a class="btn btn-sm" style="background:#06C755;color:#fff;align-self:flex-start" href="${LINE_LAB}" target="_blank" rel="noopener">公式LINE で相談する</a></div></div></section>
<section class="sec"><a class="tile" href="/pages/digital-lab-check"><b>導入診断（1分）</b><small>Wi-Fi・モニター・パソコンなど、お店にあるものを選ぶだけ。買い足す機材と、設定のお手伝いの方法が分かります。</small></a></section>
${o.extra || ''}<section class="sec"><div class="sec-h"><h2>${o.h2}</h2></div><div class="dl-g">${o.figs.map((x) => fig(...x)).join('')}</div></section>
<section class="sec"><div class="sec-h"><h2>できること</h2></div><div class="card pad"><ul class="dl-ul">${o.can.map((x) => `<li>${x}</li>`).join('')}</ul></div></section>
<section class="sec"><div class="sec-h"><h2>導入の流れ</h2></div><ol class="dl-flow">${[['公式LINE に登録して、相談する', 'VIBES BILLIARDS の公式LINE に友だち登録し、お店の名前・台数・ご要望を送ってください。お問い合わせフォームからでも受け付けます。'], ['ご要望をうかがう', '画面の見え方や、ほしい機能をお聞きします。「数字を大きく」「リーグ戦の機能がほしい」など、そのままお伝えください。'], ['お申し込み', 'お店の台数やご要望を確認し、導入の進め方をご案内します。お申し込みから使えるまで、約1週間です。'], ['利用コードをお送りします', 'お店専用の12けたの利用コードを、公式LINE でお送りします。'], ['機材をつないで、コードを入れる', 'モニターとパソコン（またはタブレット）、テンキーをつなぎ、最初の1回だけ利用コードを入れます。設定ガイドをお渡しします。'], ['利用スタート', 'その日からお店で使えます。使いはじめてからのご要望も、公式LINE でお聞きします。']].map(([t, d], n) => `<li><i>${n + 1}</i><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ol></section>
<section class="sec"><div class="card dark pad" style="display:flex;flex-direction:column;gap:10px"><span class="badge b-off" style="align-self:flex-start">${o.rel || '提供開始日は調整中'}</span><b style="font-size:18px">ご相談は、先に受け付けています</b><span style="font-size:14px;line-height:1.8;color:var(--sub-d)">「うちの店ではこうしたい」というご要望をお聞かせください。お返事は平日に行います（土日祝日はお休みをいただきます）。</span><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-sm" style="background:#06C755;color:#fff" href="${LINE_LAB}" target="_blank" rel="noopener">公式LINE で相談する</a><a class="btn btn-sm" style="background:var(--chalk);color:var(--night)" href="/pages/contact?about=digital-lab">フォームで相談する</a></div></div></section>
<section class="sec"><a class="tile" href="${o.other[0]}"><b>${o.other[1]}</b><small>${o.other[2]}</small></a></section></main>`;
    put('/pages/digital-lab', page({ title: 'VIBES BILLIARDS DIGITAL LAB FOR CAROM｜スリークッションのデジタルスコアボード', desc: 'スリークッション用のデジタルスコアボード「VIBES BILLIARDS DIGITAL LAB FOR CAROM」。ビリヤード・WIND で使っている画面を紹介します。お店の要望に合わせてカスタマイズします。', path: '/pages/digital-lab', cur: 'cr', body: dl({ h1: 'VIBES BILLIARDS DIGITAL LAB　FOR CAROM', lead: 'スリークッションの点数・イニング・アベレージを、お店のモニターに大きく映すデジタルスコアボード。お店の要望に合わせてカスタマイズします。', badge: 'ビリヤード・WIND で使用中', h2: 'WIND で使っている画面', figs: [['carom-1-title', '最初の画面', '電源を入れると出る画面。公式LINE とサイトのQRコードが入ります。'], ['carom-2-menu', 'メニュー', 'ニューゲーム、同じ人とゲーム、リーグ戦、選手登録、各種設定。お店の名前が上に出ます。'], ['carom-3-score', 'スコア画面', '点数、イニング、ハイラン、アベレージ、残りの秒数。撞いている人の枠が光ります。'], ['carom-4-win', '試合終了', '勝者と、2人の得点・イニング・ハイラン・アベレージをまとめて表示します。']], can: ['テンキーだけで操作できます（スマホやタブレットをリモコンにすることもできます）', '点数・イニング・ハイラン・アベレージを自動で計算します', '秒数カウントと、点数の音声コールに対応しています', '持ち点に合わせたハンデキャップのリーグ戦（リーグ分け・対戦表・リーグ表）を進行できます'], extra: `<section class="sec" id="studio"><div class="card dark pad" style="display:flex;flex-direction:column;gap:10px"><span class="badge b-off" style="align-self:flex-start">新機能・試験公開中</span><b style="font-size:20px;line-height:1.5">スタジオモニター（カメラ映像つきのスコア画面）</b><span style="font-size:15px;line-height:1.9">既存の大型壁掛けモニターとWebカメラをつなぎ、ブラウザで使えます。タッチ操作・ショットクロック・スーパーショットのリプレイに対応したスタジオモニターです。</span><ul class="dl-ul" style="color:var(--sub-d)"><li>まん中に台のライブ映像、左右に2人の点数、下にショットクロックを1画面で表示します</li><li>「スーパーショット」を押すと、直前の約20秒をその場でリプレイできます（映像は外へ送りません）</li><li>スマホをリモコンにして、モニターにさわらず操作できます</li><li>画面にさわって操作するには、タッチ対応のモニターが必要です（スマホのリモコンやテンキーでも操作できます）</li></ul></div></section>`, other: ['/pages/digital-lab-pocket', 'DIGITAL LAB FOR POCKET を見る', 'ポケット（9ボール・10ボール・ボーラード）の画面'] }) }));
    put('/pages/digital-lab-pocket', page({ title: 'VIBES BILLIARDS DIGITAL LAB FOR POCKET｜ポケットのデジタルスコアボード', desc: 'ポケットビリヤード用のデジタルスコアボード「VIBES BILLIARDS DIGITAL LAB FOR POCKET」。9ボール・10ボール・ボーラードの画面を紹介します。', path: '/pages/digital-lab-pocket', cur: 'pk', body: dl({ h1: 'VIBES BILLIARDS DIGITAL LAB　FOR POCKET', lead: 'ポケットビリヤードのスコアを、お店のモニターに大きく映すデジタルスコアボード。お店の要望に合わせてカスタマイズします。', badge: '準備中・いまは画面の紹介のみです', rel: '準備中（提供の時期は、決まりしだいお知らせします）', h2: 'FOR POCKET の画面（紹介）', figs: [['pocket-1-title', '最初の画面', '電源を入れると出る画面。公式LINE とサイトのQRコードが入ります。'], ['pocket-2-menu', 'メニュー', 'ニューゲーム、同じ人とゲーム、選手登録、各種設定。お店の名前が上に出ます。'], ['pocket-3-games', 'ゲームをえらぶ', 'ボーラード、9ボール、10ボールから選びます。'], ['pocket-4-nine', '9ボール', 'セットマッチと 5-9 に対応しています。'], ['pocket-5-score', 'スコア画面（ボーラードの例）', 'フレームごとの点数を、ボウリングと同じ形で表示します。']], can: ['9ボール（セットマッチ・5-9）、10ボール、ボーラードに対応しています', 'テンキーだけで操作できます（スマホやタブレットをリモコンにすることもできます）', '1人〜4人で使えます'], other: ['/pages/digital-lab', 'DIGITAL LAB FOR CAROM を見る', 'スリークッションの画面（ビリヤード・WIND で使用中）'] }) }));
  }
  put('/pages/player-entry', page({ title: '選手情報の登録｜選手ページにプロフィールを追加', desc: '選手ご本人の情報（所属・使用キュー・主な戦績・SNSなど）を、VIBES の選手ページに追加する申請フォーム。入力した内容を公式LINEで送り、確認後に掲載します。', path: '/pages/player-entry', cur: 'p', body: fs.readFileSync(path.join(ROOT, 'static/apps/player-entry.html'), 'utf8') }));
  put('/pages/digital-lab-check', page({ title: 'DIGITAL LAB 導入診断｜お店にあるもので使えるかを1分でチェック', desc: 'VIBES DIGITAL LAB をお店に入れるときの導入診断。台数、Wi-Fi、モニター、パソコン、タブレット、テンキーの有無を選ぶと、買い足す機材と設定のお手伝いの方法が分かります。', path: '/pages/digital-lab-check', cur: 'cr', body: fs.readFileSync(path.join(ROOT, 'static/apps/digital-lab-check.html'), 'utf8') }));
  put('/pages/straight-pool-guide', page({ title: '14-1（ストレートプール）超入門ガイド｜ルール・得点と減点', desc: 'ポケットビリヤードの14-1（ストレートプール）を初心者向けに解説。ゲームの流れ4ステップ、得点と減点のルール、最初に覚える3つの重要ルール（コールショット・セーフティブレイク・15個目の残し方）。無料のスコアボードつき。', path: '/pages/straight-pool-guide', cur: 'pk', body: fs.readFileSync(path.join(ROOT, 'static/apps/straight-pool-guide.html'), 'utf8') }));
  put('/pages/3c-self-data-guide', page({ title: 'VIBES PERSONAL DATA NOTE の使い方｜スリークッションのアベレージを記録', desc: 'スリークッションの成績をためる「VIBES PERSONAL DATA NOTE」の使い方を、画面の図つきで説明。持ち点の登録、得点・イニング・ハイランの入れ方、アベレージの計算、数字の意味、よくある質問。', path: '/pages/3c-self-data-guide', cur: 'cr', body: fs.readFileSync(path.join(ROOT, 'static/apps/3c-self-data-guide.html'), 'utf8') }));
  // 2026-11-24 ヘッダーの「ツール」の行き先（運営者の指定でボーラード単体のリンクをまとめた）。中身は lib/layout.mjs の TOOLS
  // 2026-11-24 VIBES BILLIARDS TV（運営者「VIBES BILLIARDS TV のコンテンツページの作成」）。中身は data/tv.json
  {
    const ch = tv.channel || config.youtubeChannel || '';
    const nx = tv.next;
    const next = nx?.watchUrl ? `<section><div class="h"><h2>${esc(nx.title)}</h2></div><p>${esc(nx.note)}</p>${watchBroadcast()}</section>` : nx ? `<section><div class="h"><h2>${esc(nx.label || '次のライブ配信')}</h2><span class="k mono">NEXT LIVE</span></div><a class="next" href="${esc(nx.href || ch)}"><span class="cd" data-until="${esc(nx.date)}"><b>${+nx.date.slice(8)}</b><small>${+nx.date.slice(5, 7)}月</small></span><span><span class="d mono">${esc(nx.date.replace(/-/g, '.'))}　${esc(nx.place || '')}</span><span class="t">${esc(nx.title)}</span><span class="n">${esc(nx.note || '')}</span></span></a></section>` : '';
    const programs = (tv.programs || []).map((x) => `<div><span class="c mono">CH.${esc(x.ch)}</span><span class="st${x.st ? ' soon' : x.on ? '' : ' off'}">${esc(x.st || (x.on ? '公開中' : '準備中'))}</span><span class="e">${esc(x.en)}</span><b>${esc(x.ja)}</b><p>${esc(x.note || '')}</p></div>`).join('');
    const videos = (tv.videos || []).map((v) => `<a class="v" href="${esc(v.url || ch)}" target="_blank" rel="noopener"><span class="th"><span class="bg" aria-hidden="true">${esc(v.cat || '')}</span><span class="ct">${esc(v.cat || '')}</span><span class="pl"><span class="tri"></span></span>${v.len ? `<span class="ln2 mono">${esc(v.len)}</span>` : ''}</span><span class="tx"><b>${esc(v.title)}</b><small>${esc(v.note || '')}</small></span></a>`).join('');
    const body = fs.readFileSync(path.join(ROOT, 'static/apps/tv.html'), 'utf8').replace(/\{\{CH\}\}/g, esc(ch)).replace('{{NEXT}}', next).replace('{{PROGRAMS}}', programs).replace('{{VIDEOS}}', videos).replace('{{LINE}}', LINE_ADD);
    put('/pages/tv', page({ title: 'VIBES BILLIARDS TV｜公式YouTubeチャンネル', desc: 'ビリヤードの「いま」を、映像で。大会ライブ配信、サイトやツールの使い方、シャフト検証、スリークッションのシステム解説。VIBES BILLIARDS の公式YouTubeチャンネルの番組表と公開中の動画。', path: '/pages/tv', body }));
  }

  put('/pages/tools', page({ title: 'ツール｜スコア表・練習記録・ガイド', desc: 'ボーラードスコア、14-1 スコアボード、VIBES 3C LAB、VIBES PERSONAL DATA NOTE など、VIBES BILLIARDS の無料ツールの一覧。', path: '/pages/tools', cur: 'c', body: `<main class="wrap"><section class="sec"><div class="sec-h"><h1 style="font-size:22px;margin:0">ツール</h1></div><p class="sub" style="margin:0 0 12px">スコア表・練習の記録・ルールのガイド。どれも無料で使えます。</p><div class="tiles">${TOOLS.map(([h, t, d]) => `<a class="tile" href="${h}"><b>${t}</b><small>${d}</small></a>`).join('')}</div></section></main>` }));
  put('/pages/straight-pool', page({ title: '14-1 スコアボード｜ストレートプールのスコア表（無料）', desc: 'ポケットビリヤードの14-1（ストレートプール）専用の無料スコアボード。イニングごとの得点を入れるだけで合計と残り点数を自動計算。連続ファウルのリーチ警告と3ファウルの自動ペナルティ、スコアシートつき。登録なし。', path: '/pages/straight-pool', cur: 'pk', body: fs.readFileSync(path.join(ROOT, 'static/apps/straight-pool.html'), 'utf8') }));
  // 2026-11-27 運営者「3C NOTE と 3C 自己データ帳の良いところを組み合わせ、1つに」→ VIBES PERSONAL DATA NOTE。前の2つのアドレスはここへ移動させる（#タブ はそのまま渡す）
  put('/pages/personal-data-note', page({ title: 'VIBES PERSONAL DATA NOTE｜スリークッションの成績・アベレージを記録（無料）', desc: 'スリークッションのゲームを1ゲームずつ記録する無料のノート。得点・イニング・ハイランを入れるだけで、通算アベレージ、直近のアベレージ、勝ち負け、ベストゲーム、ハイランがグラフで見えます。目標・称号・自己ベストのお知らせ、記録のファイル保存つき。1か月のゲーム数も自動で出ます。登録なし。記録は端末の中だけに保存。', path: '/pages/personal-data-note', cur: 'cr', body: fs.readFileSync(path.join(ROOT, 'static/apps/personal-data-note.html'), 'utf8') }));
  for (const old of ['/pages/3c-note', '/pages/3c-self-data']) put(old, { raw: `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><link rel="canonical" href="${SITE}/pages/personal-data-note"><script>location.replace('/pages/personal-data-note' + location.hash)</script><meta http-equiv="refresh" content="0;url=/pages/personal-data-note"><title>VIBES PERSONAL DATA NOTE</title><a href="/pages/personal-data-note">VIBES PERSONAL DATA NOTE へ</a>` });
  /* event scoreboard (hidden pages, opened only by address): tablet input + OBS overlay, kept apart by ?match=<id>; realtime through the scoreboard relay */
  put('/event-score-pad', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/event-score-pad.html'), 'utf8') });
  put('/event-score-referee', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/event-score-referee.html'), 'utf8') });
  put('/event-score-obs', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/event-score-obs.html'), 'utf8') });
  put('/event-board', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/event-board.html'), 'utf8') });
  /* organiser's control panel for the event scoreboard (hidden page, simple 4-digit lock) */
  put('/pages/digital-lab-admin', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/digital-lab-admin.html'), 'utf8') });
  /* player feature page (stand-alone poster design, its own colours: yellow / black / white) */
  {
    // Photo slot of the feature page (02 SIGNATURE GEAR): put static/img/players/yuko-nishimoto-gear.(jpg|webp|png) and a frame with the photo appears (auto mono retouch in CSS). No file = no frame.
    let raw = fs.readFileSync(path.join(ROOT, 'static/apps/yuko-nishimoto.html'), 'utf8');
    const ext = ['jpg', 'webp', 'png'].find(e => fs.existsSync(path.join(ROOT, `static/img/players/yuko-nishimoto-gear.${e}`)));
    raw = raw.replace('<!--PHOTO:gear-->', ext ? `<div class="af"><img src="/img/players/yuko-nishimoto-gear.${ext}" alt="" loading="lazy"></div>` : '');
    put('/pages/yuko-nishimoto', { raw });
  }
  /* player feature page: Ayaka Miyashita (stand-alone poster design, vivid colour fields + geometric shapes; no photo slot) */
  put('/pages/ayaka-miyashita', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/ayaka-miyashita.html'), 'utf8') });
  put('/pages/count-overlay', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/count-overlay.html'), 'utf8') });
  put('/pages/count-cam', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/count-cam.html'), 'utf8') });
  put('/pages/count-live', { raw: fs.readFileSync(path.join(ROOT, 'static/apps/count-live.html'), 'utf8') });
  const nd = fs.readFileSync(path.join(ROOT, 'static/apps/nine-drop.html'), 'utf8');
  put('/pages/nine-drop', { raw: `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="icon" href="/img/favicon-64.png"><link rel="canonical" href="${SITE}/pages/nine-drop"><meta name="description" content="ナインボールのルールで遊ぶ落ち物パズル。"><style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>${nd.replace('<title>Nine Drop</title>', '<title>NINE DROP｜VIBES BILLIARDS</title>')}</body></html>` });

  // simple text pages from Shopify page bodies
  for (const h of ['legal-notice', 'privacy-policy', 'refund-policy']) {
    const p = pages[h];
    put(`/pages/${h}`, page({ title: p.title, path: `/pages/${h}`, body: `<div class="band"><div class="wrap band-in narrow"><div class="ph"><h1>${esc(p.title)}</h1></div></div></div><main class="wrap narrow"><div class="prose card pad" style="margin-top:20px">${fixHtml(p.body).replace(/当ストアは Shopify のプラットフォーム上で運営されており、/, '当サイトは、')}</div></main>` }));
  }
  for (const h of ['tournament-form', 'tournament-entry']) {
    const p = pages[h];
    put(`/pages/${h}`, page({ title: p.title, path: `/pages/${h}`, desc: '店舗様向け：ハウストーナメントをVIBESに無料で掲載できます。', body: `<div class="band"><div class="wrap band-in narrow"><div class="ph"><h1>${esc(p.title)}</h1><p>送信すると受付番号が発行され、大会掲載処理が順次行われます。掲載は無料です。</p></div></div></div><main class="wrap narrow" style="padding-top:20px">${fixHtml(p.body)}</main>` }));
  }
}

/* ================= CONTACT / ORDER / GUIDE ================= */
function contact() {
  const body = `<div class="band"><div class="wrap band-in narrow"><div class="ph"><h1>お問い合わせ</h1><p>${stripTxt(pages.contact?.body).replace(/メール：.*$/, '')}</p></div></div></div>
<main class="wrap narrow"><div class="cols eq" style="padding-top:20px">
<form class="card pad form" data-hook="${esc(config.contactHook || '')}" data-backup="${esc(config.backupFormKey || '')}" data-kind="contact" novalidate>
<label>お名前<span class="req">必須</span><input name="name" required autocomplete="name"></label>
<label>メールアドレス<span class="req">必須</span><input type="email" name="email" required autocomplete="email"></label>
<label>内容<span class="req">必須</span><textarea name="message" required></textarea></label>
<div class="hp"><input name="hp" tabindex="-1" autocomplete="off"></div>
<button class="btn btn-dark" type="submit">送信する</button><div class="msg" hidden data-msg></div></form>
<div style="display:flex;flex-direction:column;gap:10px"><div class="card pad"><b>メール</b><p style="font-size:16px;font-weight:900;margin-top:4px">${EMAIL}</p><p class="muted" style="font-size:12px;margin-top:6px">ジョイント規格が分からない場合は、バット側のピンを横から撮影した写真を添付してください。</p></div>
<a class="btn btn-lineapp" href="${LINE_ADD}" target="_blank" rel="noopener">公式LINEで問い合わせる</a></div>
</div></main>`;
  put('/pages/contact', page({ title: 'お問い合わせ', path: '/pages/contact', body: body.replace(/<label([^>]*)>([^<]+)<span class="req">必須<\/span>/g, '<label$1><span>$2<span class="req">必須</span></span>'), scripts: `<script src="/js/forms.js?v=${VER}" defer></script><script>(function(){if(!/[?&]about=digital-lab/.test(location.search))return;var t=document.querySelector('form[data-kind="contact"] textarea[name="message"]');if(t&&!t.value)t.value='【DIGITAL LAB 導入の相談】\\n店名：\\n地域：\\n台数：\\n種目（キャロム／ポケット）：\\nご要望：\\nいまお店にある機材（モニター・パソコン・タブレット・テンキー）：';})();</script>` }));
}

function order() {
  const sel = (id, name, label, opts, def, hint = '') => `<label id="${id}">${label}<span class="req">必須</span><select name="${name}" required${hint ? ` aria-describedby="${id}-hint"` : ''}>${opts.map((o) => `<option${o === def ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>${hint ? `<span class="hint" id="${id}-hint">${esc(hint)}</span>` : ''}</label>`;
  const body = `<div class="band"><div class="wrap band-in narrow"><p class="crumb"><a href="/">トップ</a> ／ <a href="/pages/shaft">Vibes Carbon Shaft</a></p>
<div class="ph"><h1>Vibes Carbon Shaft をつくる</h1><p>仕様を選んで、公式LINEで送信してください。スタッフがLINEでご注文内容を確認し、お届け先と振込先をご案内します。お支払いは銀行振込のみです（ご入金確認後に工場へ発注します）。カード決済は12月から対応予定です。</p></div>
<span class="disp" style="font-size:52px;color:var(--lime)">¥25,000</span><span class="hero-sub">税込・送料込・刻印込み・納期3〜4週間</span></div></div>
<main class="wrap narrow">${shaftServiceNotice()}<form class="form" style="padding-top:20px" id="vb-order" novalidate>
<div class="card pad form">
${sel('vb-len', 'length', '01 長さ', ['27in（68.6cm）標準', '28in（71.1cm）', '29in（73.7cm）', '30in（76.2cm）', '31in（78.7cm）'])}
${sel('vb-taper', 'taper', '02 テーパー', ['MELLOW（ストレート・ポケット向き）', 'JAZZY（コニカル・スリークッション向き）'])}
${sel('vb-tip', 'tip', '03 先端径', ['10.5mm', '11.8mm', '12.0mm', '12.4mm', '12.5mm', '12.8mm'], '12.4mm')}
${sel('vb-joint', 'joint', '04 ジョイント', ['Radial', '3/8×10', '3/8×11', '3/8×14', '5/16×14', 'United', '5/16×18', 'Uni-Loc', 'VP2（Longoni）', '分からない（写真で相談）'])}
${sel('vb-weight', 'weight', '05 ウェイト', ['110g', '112g', '114g', '115g'], '115g', '※重量には多少の誤差が生じます。')}
${sel('vb-engrave', 'engrave', '06 刻印', ['① なし（Vibesの刻印のみ）', '② なし＋自分の名前', '③ あり（オリジナルロゴのみ）', '④ あり＋自分の名前'])}
<label>刻印する名前（ローマ字）<input name="engrave_name" placeholder="例：TATSUYA ANDO" autocomplete="off"><span class="hint">②④を選んだ方のみ</span></label>
<p class="hint">オリジナルロゴの刻印は単色です。③④を選んだ方は、ご注文のあとロゴデータ（PNG・PDF）を公式LINEでお送りください。</p>
<label>お使いのキュー<input name="cue" placeholder="例：Predator / Longoni / Mezz など"></label>
</div>
<div class="card pad form">
<label>ご質問・ご希望<textarea name="note" style="min-height:80px" placeholder="分からない項目や、ご希望があればお書きください"></textarea></label>
<p class="hint" style="margin:0">お名前・お届け先は、ご注文のあとLINEでうかがいます。この画面では入力しません。</p>
</div>
<div class="card pad" style="font-size:13px;line-height:1.75">パターンオーダーのため、お客様都合による返品はお受けできません。初期不良（振れ、刻印ミス、仕様違い）は交換いたします。<a href="/pages/refund-policy">返品・交換ポリシー</a>／<a href="/pages/legal-notice">特定商取引法に基づく表記</a></div>
<button class="btn btn-lime" type="submit">この仕様でLINEから注文する</button>
<a class="btn btn-line btn-sm" id="vb-ask" href="https://line.me/R/oaMessage/%40361mehjz/?" target="_blank" rel="noopener">注文の前に、LINEで質問する</a>
<div class="card pad" id="vb-fb" hidden style="font-size:13px;line-height:1.75"><b>LINEが開かないときは</b><br>下の文面をコピーして、公式LINE（@361mehjz）に送ってください。<textarea id="vb-txt" readonly style="width:100%;min-height:210px;margin-top:8px;font-size:13px"></textarea><button class="btn btn-sm" type="button" id="vb-cp" style="margin-top:8px">文面をコピー</button> <a class="btn btn-line btn-sm" href="${LINE_ADD}" target="_blank" rel="noopener" style="margin-top:8px">公式LINEを友だち追加</a></div>
<p class="muted" style="font-size:12px">ご注文・ご質問へのお返事は、平日も土日祝日も公式LINEで対応しています。</p>
</form>${shaftDeliv()}</main>`;
  put('/products/vibes-carbon-shaft', page({ title: 'Vibes Carbon Shaft をつくる（ご注文）', desc: 'パターンオーダーのカーボンシャフト。¥25,000（税込・送料込）。仕様を選んでご注文ください。', path: '/products/vibes-carbon-shaft', body: body.replace(/<label([^>]*)>([^<]+)<span class="req">必須<\/span>/g, '<label$1><span>$2<span class="req">必須</span></span>'), scripts: `<script>(function(){var f=document.getElementById('vb-order');if(!f)return;var L='https://line.me/R/oaMessage/%40361mehjz/?';
function v(n){var e=f.querySelector('[name="'+n+'"]');return e?String(e.value||'').trim():''}
function text(){var a=['【シャフト注文】','長さ：'+v('length'),'テーパー：'+v('taper'),'先端径：'+v('tip'),'ジョイント：'+v('joint'),'ウェイト：'+v('weight'),'刻印：'+v('engrave')];if(v('engrave_name'))a.push('刻印する名前：'+v('engrave_name'));if(v('cue'))a.push('お使いのキュー：'+v('cue'));if(v('note'))a.push('ご質問・ご希望：'+v('note'));a.push('合計：25,000円（税込・送料込）');return a.join('\\n')}
document.getElementById('vb-ask').href=L+encodeURIComponent('【シャフトの質問】\\n質問：');
f.addEventListener('submit',function(e){e.preventDefault();var t=text();document.getElementById('vb-txt').value=t;document.getElementById('vb-fb').hidden=false;window.open(L+encodeURIComponent(t),'_blank','noopener');});
document.getElementById('vb-cp').addEventListener('click',function(){var b=this,t=document.getElementById('vb-txt');function ok(){b.textContent='コピーしました'}if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t.value).then(ok,function(){t.select()})}else{t.select();try{document.execCommand('copy');ok()}catch(x){}}});
})();</script>` }));
}

function guide() {
  const cls = [['P', 'プロ'], ['A', '上級'], ['B', '中級'], ['C', '初級'], ['L', 'レディース'], ['ビギナー', 'はじめたばかりの人']];
  const steps = [['大会をさがす', '大会カレンダーで、エリア・種目・自分の級で絞り込みます。'], ['要項を確かめる', '参加費、申込の締切、試合の形式（何先か、ハンデの有無）を見ます。'], ['申し込む', '申し込み方法はお店ごとに違います（店頭・電話・フォームなど）。大会ページに書いてあります。'], ['当日は早めに受付', 'キューがなくても、お店の貸しキューで出られることが多いです。']];
  const body = `<div class="band"><div class="wrap band-in narrow"><p class="crumb"><a href="/">トップ</a></p><span class="disp" style="font-size:22px;color:var(--lime);letter-spacing:.04em">FIRST TOURNAMENT</span><div class="ph" style="padding-top:0"><h1>大会に出てみよう</h1><p>はじめての方は、お店が開く「ハウストーナメント」からがおすすめ。級の見方と、申し込みから当日までの流れをまとめました。</p></div></div></div>
<main class="wrap narrow">
<section class="sec"><div class="sec-h"><h2>大会名の「PABC級」とは</h2></div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px">${cls.map(([k, v]) => `<div class="card pad" style="display:flex;flex-direction:column;gap:4px"><span class="disp" style="font-size:30px">${k}</span><b style="font-size:12px">${v}</b></div>`).join('')}</div>
<p class="muted" style="font-size:13px">「BC級戦」ならB級とC級の人が出られる大会。級の決め方はお店ごとに違うので、迷ったらお店に聞くのがいちばん確実です。</p></section>
<section class="sec"><div class="sec-h"><h2>2種類の大会</h2></div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
<div class="card pad" style="display:flex;flex-direction:column;gap:6px"><span class="badge b-house" style="align-self:flex-start">ハウス</span><b style="font-size:13px;line-height:1.6">お店が開く大会。週1回や月1回あり、はじめてでも出やすい。</b></div>
<div class="card pad" style="display:flex;flex-direction:column;gap:6px"><span class="badge b-off" style="align-self:flex-start">公式戦</span><b style="font-size:13px;line-height:1.6">協会や団体が開く大会。参加条件や締切を要項で確認。</b></div></div></section>
<section class="sec"><div class="sec-h"><h2>申し込みから当日まで</h2></div><ol style="margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px">${steps.map(([t, d], i) => `<li class="card pad" style="display:grid;grid-template-columns:44px minmax(0,1fr);gap:12px"><span class="disp" style="font-size:28px">0${i + 1}</span><span><b style="display:block;font-size:14px">${t}</b><span class="muted" style="display:block;font-size:12px;line-height:1.65;margin-top:2px">${d}</span></span></li>`).join('')}</ol></section>
<section class="sec"><a class="band-lime" href="/pages/tournaments?c=C" style="text-decoration:none;color:var(--night)"><span class="t" style="font-size:18px">C級・ビギナー向けの大会をさがす</span><span class="btn btn-dark">大会カレンダーを開く</span></a></section>
</main>`;
  put('/pages/guide', page({ title: '大会に出てみよう（P・A・B・C級の見方）', desc: 'ビリヤードのハウストーナメントに初めて出る方へ。PABC級の見方、申し込みから当日までの流れ。', path: '/pages/guide', body }));
}

/* ================= DATA FEEDS, SEO FILES ================= */
function feeds() {
  const tf = upcoming.map((t) => ({ d: t.d, e: t.end, p: t.pref, c: t.cat, g: t.games, h: t.handle }));
  fs.mkdirSync(path.join(DIST, 'data'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'data/tfeed.json'), JSON.stringify(tf));
  /* 公式LINE の自動配信（Make「VIBES 公式LINE配信」）が読む一覧：前後35日の公式戦・月例会・イベント（ハウスは Make 側の受付データから）。
     events＝これからの大会、results＝結果の入った大会（1行にまとめた入賞者）。2026-11-30 運営者の指示で、配信の中身をサイトのデータに合わせる */
  {
    const dd = (iso, n) => { const x = new Date(iso + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const lo = dd(D.today, -35), hi = dd(D.today, 35);
    const offi = D.tours.filter((t) => t.cat !== 'house' && !t.dead && t.end >= lo && t.d <= hi).sort((x, y) => x.d.localeCompare(y.d));
    const one = (t) => { const r = String(t.results || '').split('\n').map((x) => x.trim()).find((x) => /🥇/.test(x)); return (r || (t.winner ? '🥇 ' + t.winner : '結果をサイトに掲載しました')).slice(0, 160); };
    const lf = {
      updated: D.today,
      events: offi.filter((t) => t.end >= D.today).map((t) => ({ s: t.d, e: t.end, t: t.title, v: [t.venue, t.pref && !String(t.venue).includes(t.pref) ? t.pref : ''].filter(Boolean).join('・').slice(0, 60), n: t.entry_status === 'open' ? '受付中' : '', u: SITE + t.url })),
      results: offi.filter((t) => t.end <= D.today && (t.results || t.winner)).map((t) => ({ d: t.end, t: t.title, w: one(t), u: SITE + t.url })),
    };
    fs.writeFileSync(path.join(DIST, 'data/line-feed.json'), JSON.stringify(lf));
  }
  /* DIGITAL LAB（お店のモニター）の「次の公式戦」が読む一覧：種目ごとに、これからの公式戦・月例会を近い順に8件。
     lab_pin の付いた大会は先頭に出す。img＝大会要項や組合せの画像（サイト内の画像だけ）。2026-11-30 運営者の依頼 */
  {
    const isImg = (u) => (u && /^\/img\/.+\.(jpe?g|png|webp)$/i.test(u) ? u : '');
    const nx = {};
    for (const disc of ['carom', 'pocket']) {
      nx[disc] = D.tours.filter((t) => t.disc === disc && (t.cat === 'official' || t.cat === 'monthly') && !t.dead && t.end >= D.today)
        .sort((x, y) => (y.lab_pin ? 1 : 0) - (x.lab_pin ? 1 : 0) || x.d.localeCompare(y.d)).slice(0, 8)
        .map((t) => ({ d: t.d, e: t.end, dl: t.date_label || '', t: t.title, v: [t.venue, t.pref && !String(t.venue).includes(t.pref) ? t.pref : ''].filter(Boolean).join('・'), img: isImg(t.source_url) || isImg(t.results_url), st: t.entry_status === 'open' ? '受付中' : '' }));
    }
    fs.writeFileSync(path.join(DIST, 'data/lab-next.json'), JSON.stringify({ updated: D.today, ...nx }));
  }
  /* usage codes for DIGITAL LAB: only the derived values go out, never names */
  fs.writeFileSync(path.join(DIST, 'data/lab-codes.json'), JSON.stringify({ codes: (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/lab-codes.json'), 'utf8')).codes || []).map((c) => ({ h: c.h, on: c.on !== false })) }));
  const nearItems = shops.map((s) => ({ h: s.handle, n: s.name, a: s.address || (s.prefecture || '') + (s.city || ''), p: s.prefecture || '', c: s.city || '', st: s.station || '', tel: s.phone || '', hr: s.hours || '', tb: s.tables.join('・'), u: s.url, lat: s.lat || '', lng: s.lng || '', exact: !!s.address }));
  fs.writeFileSync(path.join(DIST, 'data/near.json'), JSON.stringify({ next: false, nu: null, items: nearItems }));
  fs.writeFileSync(path.join(DIST, 'manifest.webmanifest'), JSON.stringify({ name: 'VIBES BILLIARDS', short_name: 'VIBES', start_url: '/?source=app', display: 'standalone', background_color: '#171A22', theme_color: '#171A22', icons: [{ src: '/img/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/img/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }));
}

function notFound() {
  put('/404.html', page({ title: 'ページが見つかりません', path: '/404', noindex: true, body: `<div class="band"><div class="wrap band-in"><span class="disp" style="font-size:120px;color:var(--lime)">404</span><div class="ph"><h1>ページが見つかりません</h1><p>URLが変わったか、ページが削除された可能性があります。</p></div><div class="btns"><a class="btn btn-lime" href="/">トップへ</a><a class="btn btn-line" href="/pages/tournaments">大会をさがす</a></div></div></div><main></main>` }));
}

/* ================= RUN ================= */
home(); tournaments(); tours.forEach(tDetail); shops.forEach(venue); near();
Object.keys(blogs).forEach(blogIndex); articles.filter((a) => blogs[a.blog]).forEach(article);
playersPages(); discPage('pocket', 'pocket'); discPage('carom', 'carom'); discPage('heyball', 'heyball-news');
contentPages(); contact(); order(); guide(); notFound(); feeds();

/* locale copies: same page + dictionary translator (static/i18n) */
const I18N = { en: 'en', ko: 'ko', 'zh-CN': 'zh', vi: 'vi' };
const NO_PREFIX = /^\/(css|js|img|data|apps|i18n|manifest)/;
function localize(html, code, prefix) {
  const file = I18N[code];
  return html
    .replace('<html lang="ja">', `<html lang="${code}">`)
    .replace(/href="(\/[^"]*)"/g, (m, u) => (NO_PREFIX.test(u) || u.startsWith('//') ? m : `href="${prefix}${u}"`))
    .replace(/action="(\/[^"]*)"/g, (m, u) => `action="${prefix}${u}"`)
    .replace('※開始時刻の登録用（15分枠）。大会の終了時刻ではありません。', ({
      en: 'Start reminder only (15 minutes); this is not the event end time.',
      ko: '시작 시간 알림용(15분)이며 대회 종료 시간이 아닙니다.',
      'zh-CN': '仅用于提醒开始时间（15分钟），并非比赛结束时间。',
      vi: 'Chỉ nhắc giờ bắt đầu (15 phút), không phải giờ kết thúc giải.'
    })[code])
    .replace('予選通過者のみ出場（一般申込なし）。1月24日の予選は店舗単位で申し込み（1月18日締切）。CSカード必須。', ({
      en: 'Qualified players only; no public entry. Register for the Jan 24 qualifier through your billiards venue by Jan 18. CS card required.',
      ko: '예선 통과자만 출전(일반 신청 없음). 1월 24일 예선은 1월 18일까지 당구장을 통해 신청. CS 카드 필수.',
      'zh-CN': '仅限预选晋级选手参加（不接受公开报名）。1月24日预选须由球房统一报名，1月18日截止。须持CS卡。',
      vi: 'Chỉ dành cho cơ thủ vượt qua vòng loại; không đăng ký tự do. Đăng ký vòng loại ngày 24/1 qua CLB trước ngày 18/1. Cần thẻ CS.'
    })[code])
    .replace('>予選通過者のみ</span>', '>' + ({en:'Qualified players only',ko:'예선 통과자만','zh-CN':'仅限预选晋级选手',vi:'Chỉ cơ thủ vượt qua vòng loại'})[code] + '</span>')
    .replace('>出場資格</dt>', '>' + ({en:'Eligibility',ko:'출전 자격','zh-CN':'参赛资格',vi:'Điều kiện tham dự'})[code] + '</dt>')
    .replace(/(<a class="qualified-guidelines"[^>]*>)大会要項<\/a>/, (_, tag) => tag + ({en:'Tournament details',ko:'대회 요강','zh-CN':'比赛规程',vi:'Điều lệ giải'})[code] + '</a>')
    .replace('</body>', `<script src="/i18n/vibes-i18n-${file}.js?v=${VER}"></script></body>`);
}
let n = 0;
const urls = [];
for (const [url, v] of out) {
  const html = v.raw ?? v.html;
  write(DIST, url, html); n++;
  if (url !== '/404.html' && !/^\/pages\/count(-3c|-remote|-pocket|-cam|-live|-tour|-overlay|-studio)?$/.test(url) && url !== '/pages/digilab-intro' && url !== '/pages/3c-note' && url !== '/pages/3c-self-data' && !/^\/event-(score-|board)/.test(url) && url !== '/pages/digital-lab-admin' && url !== '/pages/feature-sample-street') urls.push(url); /* count-3c: in private testing, not listed */
  for (const [code, , prefix] of LANGS.slice(1)) { write(DIST, prefix + (url === '/' ? '/' : url), localize(html, code, prefix)); n++; }
}
const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${encodeURI(decodeURI(u))}</loc></url>`).join('\n')}\n</urlset>`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sm);
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(DIST, '_redirects'), [
  '/products/vibes-tee /pages/wear 301', '/collections/* /pages/shaft 301', '/collections /pages/shaft 301', '/cart /pages/shaft 302', '/account* / 302',
  '/blogs/ニュース /blogs/news 301', '/blogs/house /blogs/house-tournament 301', '/pages/pour-femme / 302', '/pages/near-data /data/near.json 302', '/search /pages/tournaments 302',
  '/zh-CN/* /zh/:splat 301', '/zh-cn/* /zh/:splat 301',
].join('\n') + '\n');
/* static hosts without _redirects (GitHub Pages): stub pages for exact redirects, JS for wildcards in 404 */
const STUBS = { '/products/vibes-tee': '/pages/wear', '/collections': '/pages/shaft', '/cart': '/pages/shaft', '/account': '/', '/blogs/ニュース': '/blogs/news', '/blogs/house': '/blogs/house-tournament', '/pages/pour-femme': '/', '/pages/near-data': '/data/near.json', '/search': '/pages/tournaments' };
for (const [from, to] of Object.entries(STUBS)) {
  const f = path.join(DIST, from.slice(1), 'index.html');
  if (fs.existsSync(f)) continue;
  write(DIST, from, `<!doctype html><meta charset="utf-8"><title>移動しました</title><link rel="canonical" href="${SITE}${to}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${to}"><script>location.replace(${JSON.stringify(to)}+location.search+location.hash)</script><a href="${to}">${to}</a>`);
}
{
  const f = path.join(DIST, '404.html');
  const js = `<script>(function(){var p=location.pathname,m;if(/^\\/collections(\\/|$)/.test(p))return location.replace('/pages/shaft');if(/^\\/account/.test(p))return location.replace('/');if((m=p.match(/^\\/zh-cn(\\/.*)?$/i)))return location.replace('/zh'+(m[1]||'/')+location.search);if(p.length>1&&p.slice(-1)==='/')return location.replace(p.slice(0,-1)+location.search);})()</script>`;
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<head>', '<head>' + js));
}
fs.writeFileSync(path.join(DIST, '_headers'), `/data/*\n  Cache-Control: public, max-age=300\n/css/*\n  Cache-Control: public, max-age=31536000, immutable\n/js/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
console.log(`built ${n} pages (${out.size} unique) · ${tours.length} tournaments · ${shops.length} venues · ${articles.length} articles · ${players.size} players`);
