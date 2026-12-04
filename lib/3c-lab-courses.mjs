import { page } from './layout.mjs';
import { esc } from './util.mjs';
import { board, BALLS } from '../static/js/3c-lab-board.mjs';

const lab = '/pages/3c-lab';
const guide = lab + '/lessons';
const css = '<link rel="stylesheet" href="/css/3c-lab-courses.css">';
const url = (chapter) => guide + '/' + chapter.id + '/';
const labels = {
  cards: '配置カードを探す', 'th-thick': '厚みの実験', 'th-spin': '撞点と回転', 'th-cushion': 'クッションの特性', 'th-mirror': '鏡の狙い点を計算',
  'sys-fh': 'ファイブ＆ハーフ計算', 'sys-plus': 'プラス計算', 'sys-sls': '短・長・短計算'
};
const symptoms = [
  ['最初の接点が散る', 'aim', 'line'], ['赤球の横を抜ける', 'routes', 'arrival'],
  ['戻ってきた的球にキスする', 'kiss', 'traffic'], ['空クッションで厚く入る', 'banks', 'three'],
  ['計算どおりに走らない', 'systems', 'calibrate'], ['外した原因が分からない', 'match', 'review']
];

function header(title, intro, chapter) {
  return `<header class="course-head"><div class="wrap">
    <nav aria-label="パンくず"><a href="${lab}/">VIBES 3C LAB</a> ／ ${chapter ? `<a href="${guide}/">実戦講座</a>` : '実戦講座'}</nav>
    <h1>${esc(title)}</h1><p>${esc(intro)}</p></div></header>`;
}

function practiceCard(card) {
  const coords = BALLS.map(([key, label]) => {
    const [x, y] = card.geo[key];
    return `<tr><th scope="row">${esc(label)}</th><td>${x.toFixed(1)}</td><td>${y.toFixed(1)}</td></tr>`;
  }).join('');
  return `<article class="course-position">${board(card.geo, card.name + 'の模式図。' + card.route, { trace: true })}
    <div><h3>${esc(card.name)}</h3><p class="course-route">${esc(card.route)}</p><p>${esc(card.lead)}</p>
    <dl class="course-shot"><dt>厚み</dt><dd>${esc(card.thick)}</dd><dt>撞点</dt><dd>${esc(card.tip)}</dd></dl>
    <details class="course-coords"><summary>実台に3球を並べる</summary><p>図の左上を0として、球の中心を右・下へ何ポイント置くかの目安です。長辺は8、短辺は4。</p>
    <table><thead><tr><th scope="col">球</th><th scope="col">右へ</th><th scope="col">下へ</th></tr></thead><tbody>${coords}</tbody></table></details>
    <a href="${lab}/#practice-${card.id}">この配置の軌道を再生 <span aria-hidden="true">›</span></a></div></article>`;
}

export function buildLabCourses(put, chapters, cards) {
  const byId = new Map(cards.map(c => [c.id, c]));
  const byChapter = new Map(chapters.map(c => [c.id, c]));
  const total = chapters.reduce((n, c) => n + c.lessons.length, 0);
  const render = (path, title, desc, content) => put(path, page({
    title: title + '｜VIBES 3C LAB', path, desc, cur: 'cr', extraHead: css, scripts: path === guide ? '<script src="/js/3c-lab-course-search.js" defer></script>' : '', body: `<div class="lab-guide">${content}</div>`
  }));

  const index = chapters.map(c => {
    const first = byId.get(c.cards[0]);
    return `<a class="course-tile" href="${url(c)}">${board(first.geo, first.name, { trace: true })}
       <div><small>${esc(c.level)} ／ ${c.lessons.length}レッスン</small><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p></div></a>`;
  }).join('');
  const searchItems = chapters.flatMap(c => c.lessons.map(l => {
    const terms = [c.title, c.level, l.title, l.read, l.practice, l.adjust].join(' ');
    return `<li data-terms="${esc(terms)}"><a href="${url(c)}#${l.id}">${esc(l.title)}<small>${esc(c.title)}</small></a></li>`;
  })).join('');
  const issues = symptoms.map(([name, id, lesson]) => {
    const c = byChapter.get(id);
    if (!c?.lessons.some(l => l.id === lesson)) throw Error('Unknown 3C LAB lesson: ' + id + '/' + lesson);
    return `<a href="${url(c)}#${lesson}">${esc(name)} <span aria-hidden="true">›</span></a>`;
  }).join('');
  render(guide, 'スリークッション実戦講座', '取り口の選び方とミスの直し方を、配置図と実台ドリルで学べるスリークッション講座。',
    header('スリークッション実戦講座', `${chapters.length}章・${total}レッスン。練習したい取り口か、前の試合で困った場面から選べます。`) +
    `<main class="wrap course-main"><section data-course-search hidden><label for="course-query">レッスンを検索</label><input id="course-query" type="search" placeholder="例：キス、球足、半球" autocomplete="off"><p role="status"></p><ul hidden>${searchItems}</ul></section>
    <section><h2>ミスから選ぶ</h2><nav class="course-issues" aria-label="ミスからレッスンを選ぶ">${issues}</nav></section>
    <section><h2>テーマから選ぶ</h2><div class="course-grid">${index}</div></section>
    <section><h2>今日の練習メニュー</h2><div class="course-plans">
    <article><h3>10分 ／ 厚みをそろえる</h3><p>2分で半球の配置を作り、5分で第1クッションを記録。残り3分で一番そろった構えを試します。</p><a href="${guide}/aim/#half">半球のドリルへ ›</a></article>
    <article><h3>20分 ／ キスの原因を探す</h3><p>5分で2球の交点を予測。10分で厚みを変えて比較し、最後の5分で元の厚みを再現します。</p><a href="${guide}/kiss/#return">キス回避のドリルへ ›</a></article>
    <article><h3>30分 ／ 試合前の台合わせ</h3><p>10分で基準線を記録し、10分で補正前後を比較。最後の10分は試合で使う取り口に戻します。</p><a href="${guide}/systems/#calibrate">台合わせのドリルへ ›</a></article></div></section>
    <footer class="course-foot"><a href="${lab}/#search">自分の3球に近い配置を探す</a><a href="https://billiard-bible.com/lecture">参考にした講座構成：당구백서（韓国語）</a></footer></main>`);

  chapters.forEach((c, i) => {
    const nav = c.lessons.map(l => `<a href="#${l.id}">${esc(l.title)}</a>`).join('');
    const lessons = c.lessons.map(l => `<article id="${l.id}" class="course-lesson">
      <h3>${esc(l.title)}</h3><p>${esc(l.read)}</p><dl><dt>台で試す</dt><dd>${esc(l.practice)}</dd>
      <dt>外れたら</dt><dd>${esc(l.adjust)}</dd></dl></article>`).join('');
    const related = c.links.map(link => {
      const label = labels[link] || byId.get(link.replace(/^practice-/, ''))?.name;
      if (!label) throw Error('Unknown 3C LAB link: ' + link);
      return `<a href="${lab}/#${link}">${esc(label)}</a>`;
    }).join('');
    const next = chapters[i + 1];
    render(url(c).slice(0, -1), c.title, c.summary, header(c.title, c.summary, c) +
      `<main class="wrap course-main"><nav class="course-jump" aria-label="章内の目次">${nav}</nav>
      <section><h2>台で試す配置</h2><p class="course-key">白が手球、黄が第1的球、赤が第2的球。番号は手球がクッションに触れる順番です。軌道は練習用の模式図です。</p>
      <div class="course-pair">${c.cards.map(id => practiceCard(byId.get(id))).join('')}</div></section>
      <section><h2>練習と修正</h2><div class="course-reading">${lessons}</div></section>
      <section class="course-check"><h2>理解度チェック</h2><p>${esc(c.question)}</p><details><summary>答えと理由を見る</summary><p>${esc(c.answer)}</p></details></section>
      <section><h2>関連する練習</h2><nav class="course-jump">${related}</nav>
      ${c.id === 'banks' ? '<p class="course-source"><a href="https://files.umb-carom.org/Public/Rules/Carom_Rules.pdf#page=17">競技規則の出典：UMB 世界キャロム競技規則 第83条</a></p>' : ''}</section>
      <footer class="course-foot"><a href="${guide}/">全講座に戻る</a>${next ? `<a href="${url(next)}">次の章：${esc(next.title)} ›</a>` : `<a href="${lab}/#practice">ランダム練習へ ›</a>`}</footer></main>`);
  });
}
