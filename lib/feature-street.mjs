/* 選手の特集ページ「ストリート」（2026-12-09 運営者「男性の場合は、添付のデザインで作成して」）。
   参考に示されたのは市販の SNS テンプレートの見本。その作品そのもの・写真・文字・ロゴは使わず、
   「黒×ライム、横に広い極太の英字、市松の帯、重ねた白抜き文字、貼り紙」という方向だけを取り入れた独自のデザイン。
   文字と図形だけで構成する（写真・人物の絵は入れない）。書体は Archivo（OFL。/fonts に同梱）。 */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arr = (a) => [].concat(a || []).map((x) => String(x).trim()).filter(Boolean);
const at = (s) => String(s || '').replace(/^@/, '');

export function featureStreet(name, f, o = {}) {
  const en = String(f.en || '').toUpperCase().trim();
  const words = en ? en.split(/\s+/) : [];
  const role = [f.org && `${f.org}所属`, f.sponsor, f.pro_year && `${String(f.pro_year).replace(/年$/, '')}年プロ入り`, !f.org && f.kind].filter(Boolean).join('・');
  const gear = [['キュー', f.cue], ['シャフト', f.shaft], ['タップ', f.tip]].filter((g) => g[1]);
  const titles = arr(f.titles), world = arr(f.world);
  const nums = arr(f.nums).length ? f.nums : [o.wins != null && { n: o.wins, label: 'TITLES', sub: 'VIBES掲載の優勝' }, o.recs != null && { n: o.recs, label: 'RESULTS', sub: 'VIBES掲載の入賞' }, f.cls && { n: f.cls, label: 'CLASS', sub: 'クラス・持ち点' }].filter(Boolean);
  const split = (s) => { const m = String(s).match(/^(\d{4})年?\s*(.*)$/); return m ? [m[1], m[2]] : ['', s]; };
  const rows = (list) => list.map((t, i) => { const [y, r] = split(t); return `<li><i>${String(i + 1).padStart(2, '0')}/</i>${y ? `<b>${esc(y)}</b>` : '<b></b>'}<span>${esc(r)}</span></li>`; }).join('');
  const sns = [f.insta && ['INSTAGRAM', `https://www.instagram.com/${esc(at(f.insta))}/`, '@' + at(f.insta)], f.x && ['X', `https://x.com/${esc(at(f.x))}`, '@' + at(f.x)], f.yt && /^https:\/\//.test(f.yt) && ['YOUTUBE', esc(f.yt), 'チャンネルを見る']].filter(Boolean);
  const title = `${name}${en ? `（${en}）` : ''}｜選手特集｜VIBES BILLIARDS`;
  const desc = `${name}選手${role ? `（${role}）` : ''}の戦績と使用用具のページ。`.slice(0, 150);
  const url = o.url || '';
  const tag = arr(f.tagline).length ? arr(f.tagline).slice(0, 2) : [f.kind === 'プロ' ? 'PRO PLAYER' : 'PLAYER', (o.discEn || 'BILLIARDS').replace(/^.*\/\s*/, '') + '.'];
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${o.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="https://vibesbilliards.com${esc(url)}">`}
<meta property="og:type" content="profile"><meta property="og:title" content="${esc(en || name)}｜VIBES BILLIARDS PLAYER FILE"><meta property="og:image" content="https://vibesbilliards.com/img/og-default.png">
<meta name="theme-color" content="#0A0A0A">
<link rel="icon" href="/img/favicon-64.png">
<style>
@font-face{font-family:ArchivoX;src:url(/fonts/archivo-latin-wdth-normal.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%;font-display:swap}
:root{--k:#0A0A0A;--l:#C0FC09;--w:#FFFFFF;--g:#8B8F86;--pad:max(18px,env(safe-area-inset-left))}
*{box-sizing:border-box;margin:0}
html{background:var(--k);-webkit-text-size-adjust:100%}
body{background:var(--k);color:var(--w);font:400 15px/1.75 "Hiragino Sans","Noto Sans JP",system-ui,sans-serif;overflow-x:hidden}
a{color:inherit}
.x{font-family:ArchivoX,"Arial Black",sans-serif;font-weight:900;font-stretch:125%;text-transform:uppercase;letter-spacing:-.01em;line-height:.92}
.wrap{max-width:780px;margin:0 auto}
.chk{height:22px;background:conic-gradient(var(--k) 25%,var(--l) 0 50%,var(--k) 0 75%,var(--l) 0) 0 0/22px 22px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px var(--pad);font-size:11px}
.top a{text-decoration:none;display:inline-flex;align-items:center;gap:8px;min-height:44px}
.top .x{font-size:12px;letter-spacing:.02em}
/* HERO：西本プロのページと同じ組み方（黒地・特大の英字・テープ・紙の数字3つ）。色は黒×ライム×白 */
@font-face{font-family:Anton;src:url(/fonts/anton-latin-400-normal.woff2) format("woff2");font-display:swap}
.a{font-family:Anton,"Arial Narrow",Impact,sans-serif;font-weight:400;line-height:.92;text-transform:uppercase;letter-spacing:.005em}
.tp{display:inline-block;padding:.1em .34em .12em;transform:rotate(-2.2deg);box-shadow:3px 4px 0 rgba(255,255,255,.14)}
.tp.r{transform:rotate(1.6deg)}.tp.s{transform:rotate(-.8deg)}
.tp.l{background:var(--l);color:var(--k)}.tp.w{background:var(--w);color:var(--k)}
.hero{position:relative;overflow:hidden;padding:26px 0 34px}
.hin{position:relative;z-index:2;padding:0 var(--pad)}
.sw{position:absolute;z-index:1;pointer-events:none;border:22px solid var(--l);border-radius:50%;border-left-color:transparent;border-bottom-color:transparent;width:112vw;height:112vw;max-width:760px;max-height:760px;right:-46%;top:2%;transform:rotate(-12deg);opacity:.9}
.sw.b2{border-color:var(--w);border-left-color:transparent;border-bottom-color:transparent;border-width:10px;width:78vw;height:78vw;max-width:520px;max-height:520px;right:-22%;top:9%;transform:rotate(8deg);opacity:.5}
.hero h1{margin:12px 0 14px}
.nm{display:flex;flex-direction:column}
.nm span{display:block;font-size:clamp(92px,30vw,186px);line-height:.84;white-space:nowrap}
.nm .c{color:var(--l)}
.nmj{display:block;font-size:clamp(40px,12vw,72px);font-weight:900;line-height:1.2}
.q{display:flex;flex-direction:column;align-items:flex-start;gap:6px;font-size:clamp(22px,7vw,40px)}
.jn{margin-top:20px;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
.jn b{font-size:30px;font-weight:900;letter-spacing:.12em;line-height:1.2}
.jn small{font-size:11.5px;font-weight:700;color:#D6D6D6}
.rl{margin-top:8px;font-size:12.5px;font-weight:700;color:#D6D6D6;line-height:1.7}
.hg{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start;margin-top:18px}
.hg .tp{font-size:17px}
.hg dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px;border-left:3px solid var(--l);padding-left:12px;font-size:13px;font-weight:800;line-height:1.55}
.hg dt{color:#B9B9B9}.hg dd{margin:0}
.ig{width:30px;height:30px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2}
.igl{display:inline-flex;align-items:center;gap:10px;margin-top:22px;padding:8px 14px 8px 10px;min-height:48px;background:var(--w);color:var(--k);text-decoration:none;transform:rotate(-1.2deg);box-shadow:4px 5px 0 var(--l)}
.igl span{display:flex;flex-direction:column;line-height:1.25}.igl small{font-size:10px;font-weight:900;letter-spacing:.1em}.igl b{font-size:16px;font-weight:900}
.bd{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:24px}
.bd div{padding:10px 8px 9px;display:flex;flex-direction:column;gap:4px;min-width:0;box-shadow:4px 5px 0 rgba(255,255,255,.14)}
.bd div:nth-child(1){background:var(--l);color:var(--k);transform:rotate(-2deg)}.bd div:nth-child(2){background:var(--w);color:var(--k);transform:rotate(1.4deg)}.bd div:nth-child(3){background:#F1EFE8;color:var(--k);transform:rotate(-1deg)}
.bd b{font-size:clamp(27px,8.6vw,46px);line-height:.9;white-space:nowrap}.bd span{font-size:10.5px;line-height:1.4;font-weight:900}
/* 章 */
.sec{padding:34px var(--pad) 10px}
.h{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.h .no{font-size:13px;background:var(--l);color:var(--k);padding:6px 9px 5px}
.h h2{font-size:clamp(24px,7.6vw,46px);color:var(--w)}
.h h2 s{text-decoration:none;color:transparent;-webkit-text-stroke:1.2px var(--l)}
.h p{flex-basis:100%;font-size:12px;color:var(--g);font-weight:700}
ol.tl{list-style:none;padding:0;border-top:1px solid #2A2A2A}
ol.tl li{display:grid;grid-template-columns:2.4em 3.6em minmax(0,1fr);gap:8px;align-items:baseline;padding:13px 0;border-bottom:1px solid #2A2A2A}
ol.tl i{font-style:normal;font-family:ArchivoX,sans-serif;font-weight:900;font-stretch:125%;font-size:11px;color:var(--g)}
ol.tl b{font-family:ArchivoX,sans-serif;font-weight:900;font-stretch:125%;font-size:15px;color:var(--l)}
ol.tl span{font-size:15px;font-weight:700;line-height:1.6}
/* 用具：ライムの面 */
.gear{background:var(--l);color:var(--k);margin:0 var(--pad);padding:18px 16px 8px;position:relative}
.gear dl{display:grid;grid-template-columns:5.2em minmax(0,1fr);border-top:2px solid var(--k)}
.gear dt,.gear dd{padding:13px 0;border-bottom:1px solid rgba(10,10,10,.35)}
.gear dt{font-size:12px;font-weight:900}
.gear dd{font-size:17px;font-weight:900;line-height:1.5}
.gear .x{font-size:12px;display:block;margin-bottom:10px}
.best{margin:18px var(--pad) 0;border:2px solid var(--l);padding:16px}
.best .x{font-size:12px;color:var(--l);display:block;margin-bottom:8px}
.best p{font-size:17px;font-weight:900;line-height:1.6}
.say{margin:22px var(--pad) 0;font-size:clamp(18px,5.2vw,26px);font-weight:900;line-height:1.6;border-left:6px solid var(--l);padding-left:14px}
.sns{display:flex;flex-direction:column;gap:10px;padding:0 var(--pad)}
.sns a{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;text-decoration:none;background:var(--w);color:var(--k);padding:14px 16px;min-height:56px}
.sns a .x{font-size:15px}.sns a span{font-size:13px;font-weight:700}
.sns a:hover,.sns a:focus-visible{background:var(--l);outline:0}
.end{padding:34px var(--pad) 40px;display:flex;flex-direction:column;gap:14px}
.end a.b{display:inline-flex;align-items:center;justify-content:center;min-height:52px;background:var(--l);color:var(--k);font-weight:900;text-decoration:none;padding:0 18px}
.end p{font-size:12px;color:var(--g);line-height:1.8}
.sample{background:var(--w);color:var(--k);font-size:12px;font-weight:900;text-align:center;padding:8px 12px}
@media(min-width:780px){.nm span{font-size:186px}}
</style>
</head>
<body>
${o.sample ? '<div class="sample">これは見本です。名前・成績はすべて架空のものです。</div>' : ''}
<div class="wrap">
<div class="top"><a href="/pages/players"><span aria-hidden="true">←</span><span class="x">VIBES BILLIARDS</span></a><span class="x" style="color:var(--l)">PLAYER FILE</span></div>
<header class="hero">
<i class="sw" aria-hidden="true"></i><i class="sw b2" aria-hidden="true"></i>
<div class="hin">
${role ? `<span class="tp l s a" style="font-size:12.5px">${esc([f.org, f.kind === 'プロ' ? 'PRO' : ''].filter(Boolean).join(' / ') || 'PLAYER')}</span>` : ''}
<h1>${words.length ? `<span class="nm a" data-fit>${words.map((w, i) => `<span${i ? ' class="c"' : ''}>${esc(w)}</span>`).join('')}</span>` : `<span class="nmj">${esc(name)}</span>`}</h1>
<p class="q a">${tag.map((t, i) => `<span class="tp ${i ? 'w r' : 'l'}">${esc(t)}</span>`).join('')}</p>
${words.length ? `<p class="jn"><b>${esc(name)}</b>${f.kana ? `<small>${esc(f.kana)}</small>` : ''}</p>` : ''}
${role || f.shop ? `<p class="rl">${esc([role, f.shop && `ホーム：${f.shop}`].filter(Boolean).join(' ／ '))}</p>` : ''}
${gear.length ? `<div class="hg"><span class="tp l s a">GEAR</span><dl>${gear.map((g) => `<dt>${g[0]}</dt><dd>${esc(g[1])}</dd>`).join('')}</dl></div>` : ''}
${f.insta ? `<a class="igl" href="https://www.instagram.com/${esc(at(f.insta))}/" target="_blank" rel="noopener"><svg class="ig" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/></svg><span><small>Instagram</small><b>@${esc(at(f.insta))}</b></span></a>` : ''}
${nums.length ? `<div class="bd">${nums.slice(0, 3).map((n) => `<div><b class="a" data-fit>${esc(n.n)}</b><span>${esc(n.sub || n.label || '')}</span></div>`).join('')}</div>` : ''}
</div>
</header>
${titles.length ? `<section class="sec"><div class="h"><span class="no x">01</span><h2 class="x">CAREER <s>HIGHLIGHTS</s></h2><p>国内の主なタイトル・成績</p></div><ol class="tl">${rows(titles)}</ol></section>` : ''}
${f.best ? `<div class="best"><span class="x">THE BEST GAME</span><p>${esc(f.best)}</p></div>` : ''}
${gear.length ? `<section class="sec" style="padding-left:0;padding-right:0"><div class="h" style="padding:0 var(--pad)"><span class="no x">02</span><h2 class="x">SIGNATURE <s>GEAR</s></h2><p>使用用具</p></div><div class="gear"><span class="x">EQUIPMENT</span><dl>${gear.map((g) => `<dt>${g[0]}</dt><dd>${esc(g[1])}</dd>`).join('')}</dl></div></section>` : ''}
${world.length ? `<section class="sec"><div class="h"><span class="no x">03</span><h2 class="x">WORLD <s>ARCHIVE</s></h2><p>海外・国際大会の成績</p></div><ol class="tl">${rows(world)}</ol></section>` : ''}
${f.msg ? `<p class="say">${esc(f.msg)}</p>` : ''}
${sns.length ? `<section class="sec" style="padding-left:0;padding-right:0"><div class="h" style="padding:0 var(--pad)"><span class="no x">${world.length ? '04' : '03'}</span><h2 class="x">FOLLOW</h2></div><div class="sns">${sns.map((s) => `<a href="${s[1]}" target="_blank" rel="noopener"><b class="x">${s[0]}</b><span>${esc(s[2])}</span></a>`).join('')}</div></section>` : ''}
<div class="end">${o.player ? `<a class="b" href="${esc(o.player)}">VIBESに載った成績を見る</a>` : ''}<p>戦績は、公式の発表などで確認できたものを掲載しています。ご本人から届いた情報をもとに作成しました。</p></div>
<div class="chk" aria-hidden="true"></div>
</div>
<script>
/* 枠に入らない大きな英字だけを縮める（長い名前・文字を大きくする設定のスマホ） */
(function(){function fit(){[].forEach.call(document.querySelectorAll('[data-fit]'),function(el){var kids=el.children.length?el.children:[el];[].forEach.call(kids,function(k){k.style.fontSize='';var box=(el.children.length?el:el.parentNode).clientWidth-(el.children.length?0:parseFloat(getComputedStyle(el.parentNode).paddingLeft)+parseFloat(getComputedStyle(el.parentNode).paddingRight));var n=0;while(k.scrollWidth>box+1&&n<40){k.style.fontSize=(parseFloat(getComputedStyle(k).fontSize)*.94)+'px';n++;}});});}
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);addEventListener('load',fit);addEventListener('resize',fit);})();
</script>
</body>
</html>`;
}

/* 見本（架空の選手）。/pages/feature-sample-street に出す。検索には出さない */
export const STREET_SAMPLE = { en: 'TARO YAMADA', kana: 'やまだ たろう', kind: 'プロ', org: 'JPBF', sponsor: '◯◯契約プロ', pro_year: '2015', shop: 'ビリヤード見本', cue: 'メーカー名 モデル名', shaft: 'モデル名 690mm', tip: 'メーカー名（M）', titles: ['2026年 第◯回 全日本◯◯選手権 優勝', '2025年 ◯◯オープン 優勝', '2025年 第◯回 ◯◯カップ 準優勝', '2024年 ◯◯選手権 ベスト4'], world: ['2025年 世界選手権（開催地）ベスト16'], best: '2026年 ◯◯選手権 決勝 40点を18イニング（Ave. 2.222）', nums: [{ n: '3', label: 'TITLES', sub: '主要タイトル' }, { n: '2.222', label: 'BEST AVE.', sub: '自己ベスト' }, { n: '14', label: 'HIGH RUN', sub: '最高連続得点' }], insta: '@sample', x: '@sample', msg: 'ひとことが、ここに入ります。' };
