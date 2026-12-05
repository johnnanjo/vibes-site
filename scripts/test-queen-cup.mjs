/* Exercise the shipped inline match logic without cameras, credentials or a live relay. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const shared = read('static/js/queen-cup.js');
const menuShared = read('static/js/count-menu.js');
const pad = read('static/apps/event-score-pad.html');
const overlay = read('static/apps/event-score-obs.html');
const studio = read('static/apps/count-studio.html');
const home = read('static/apps/count-home.html');

function section(source, start, end) {
  const left = source.indexOf(start);
  const right = source.indexOf(end, left);
  assert(left >= 0 && right > left, `Missing source section ${start}`);
  return source.slice(left, right);
}

function environment(query = '') {
  const elements = new Map();
  const storage = new Map(), session = new Map();
  const events = {};
  let now = 100000;
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      elements.set(id, {
        hidden: false, value: '', textContent: '', innerHTML: '', style: {}, options: [],
        classList: { toggle(key, on) { if (on) classes.add(key); else classes.delete(key); },
          remove(key) { classes.delete(key); }, contains(key) { return classes.has(key); } },
        setAttribute() {}, addEventListener() {}, querySelectorAll() { return []; }, focus() {}
      });
    }
    return elements.get(id);
  }
  const context = vm.createContext({
    window: {}, Date: class extends Date { static now() { return now; } },
    match: 'test', qs: () => '', q: new URLSearchParams(query),
    document: { body: element('body'), activeElement: null,
      addEventListener(type, handler) { events[type] = handler; } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
    sessionStorage: { getItem: key => session.get(key) || null, setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) },
    URL, location: { origin: 'https://vibesbilliards.com' },
    $: element, $$: () => [], setInterval() {}, setTimeout() {}, clearInterval() {}, clearTimeout() {},
    navigator: {}, addEventListener() {}, toast() {}, store() {}, save() {},
    sock(code, role, receive) { events.receive = receive; events.role = role; return { send() {} }; }
  });
  vm.runInContext(shared, context);
  vm.runInContext(menuShared, context);
  context.QC = context.window.VibesQueenCup;
  return { context, elements, element, events, storage, session, advance(ms) { now += ms; } };
}

function operator() {
  const env = environment();
  vm.runInContext(section(pad, '  var CFG0 =', '  /* ---- drawing:'), env.context);
  vm.runInContext(section(pad, '  function idle()', '  function applyAssign('), env.context);
  vm.runInContext(section(pad, '  var setupConfig =', '  /* ---- player list'), env.context);
  vm.runInContext(section(pad, "  document.addEventListener('click'", "  document.addEventListener('input'"), env.context);
  vm.runInContext(section(pad, '  function snap() {', '  function push() {'), env.context);
  env.context.S.cfg = env.context.cfgOf(env.context.QC.preset());
  env.context.S.p.forEach(player => { player.h = 25; });
  env.clickExtension = (player, slot) => env.events.click({
    target: { closest: () => ({ dataset: { ext: `${player},${slot}` } }) }
  });
  return env;
}

function display(match = 'test', query = '') {
  const env = environment();
  const logos = [];
  Object.assign(env.element('sp'), {
    querySelector: () => logos[0],
    appendChild: img => logos.push(img),
    children: logos
  });
  Object.assign(env.context, { match, q: query, Image: class {}, c: env.element('card'), queen: false, clockLength: 0,
    CM: true, CK: null, showRes: false, boardShow() {}, esc: String });
  vm.runInContext(section(overlay, '  var CMNOW =', '  function cmStop()'), env.context);
  vm.runInContext(section(overlay, '  var eventSponsors =', '  /* Between games'), env.context);
  vm.runInContext(section(overlay, '  function draw(m, live)', '  function connect() {'), env.context);
  return env;
}

function studioMonitor(query = '') {
  const env = environment(query);
  vm.runInContext(section(studio, "  $('app').hidden = false;", '  /* ---- camera ---- */'), env.context);
  return env;
}

let passed = 0;
function test(name, run) {
  run(); passed++;
  console.log(`ok ${passed} - ${name}`);
}

function menuLaunch(id) {
  const env = environment();
  Object.assign(env.context, { CM: env.context.window.VibesCountMenu, TB: 2, U: { '3c': '/pages/count-3c/', pocket: '/pages/count-pocket/' }, btoa, atob, escape, unescape });
  vm.runInContext(section(home, '  var MENU = {', '  function edMenu()'), env.context);
  vm.runInContext(section(home, '  function prequeenUrl(', '  function open('), env.context);
  const address = new URL(env.context.url(id), 'https://vibesbilliards.com');
  env.context.match = address.searchParams.get('match');
  env.context.qs = key => address.searchParams.get(key) || '';
  vm.runInContext(section(pad, '  var CFG0 =', '  /* ---- drawing:'), env.context);
  env.context.takeCfg();
  env.context.entryLoading = false;
  return { ...env, address };
}

function beginEntry(p) {
  assert.equal(p.prepSelect(0, { key: 'test-a', n: 'テスト選手 A' }), true);
  assert.equal(p.prepSelect(1, { key: 'test-b', n: 'テスト選手 B' }), true);
  assert.equal(p.prepBank(), true);
  assert.equal(p.prepBegin(), true);
}

function reloadEntry(env) {
  vm.runInContext(section(pad, '  function store() {', '  /* ---- connection:'), env.context);
  env.context.store();
  const restored = environment();
  for (const [key, value] of env.storage) restored.storage.set(key, value);
  Object.assign(restored.context, { match: env.context.match, qs: env.context.qs, atob, escape });
  vm.runInContext(section(pad, '  var CFG0 =', '  /* ---- drawing:'), restored.context);
  restored.context.takeCfg();
  return restored;
}

test('new-game menu replaces band with Pre Queen and preserves the regular 3C route', () => {
  const { context: p, address } = menuLaunch('prequeen-qual');
  assert.deepEqual(Array.from(p.MENU.carom.items, x => x.b), ['スリークッション', 'プレクイーン']);
  assert.deepEqual(Array.from(p.MENU.prequeen.items, x => x.id), ['prequeen-qual', 'prequeen-final', 'prequeen-semi', 'prequeen-referee']);
  assert.equal(p.url('prequeen-w3c'), '');
  assert.equal(p.url('3c'), '/pages/count-3c/?g=three&n=new&t=2');
  assert.equal(address.pathname, '/event-score-pad/');
  assert.equal(address.searchParams.get('from'), 'count');
  assert.equal(address.searchParams.get('t'), '2');
});

test('qualifying gives both players their 20th visit and records both losses below seven', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  beginEntry(p);
  assert.deepEqual(Array.from(p.S.p, x => x.h), [7, 7]);
  assert.equal(p.S.cfg.limit, 20); assert.equal(p.S.cfg.clk, 0);
  assert.equal(p.S.round, 'ゼッケン決定戦');
  p.S.inn = 20; p.S.p[0].s = 6; p.S.p[1].s = 5; p.next();
  assert.equal(p.S.turn, 1); assert.equal(p.S.over, null); p.next();
  assert.equal(p.S.over.w, -2);
});

test('qualifying target at the cap still grants the equalizing visit', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  beginEntry(p); p.S.inn = 20;
  for (let i = 0; i < 8; i++) p.add(0, 1);
  assert.equal(p.S.p[0].s, 7); p.next();
  assert.equal(p.S.rep, true); assert.equal(p.S.over, null);
  for (let i = 0; i < 7; i++) p.add(1, 1);
  assert.equal(p.S.over.w, -1);
});

for (const [id, stage, target, limit, referee] of [['prequeen-final', 'ベスト8まで', 7, 20, false], ['prequeen-semi', '準決勝', 10, 25, true]]) {
  test(stage + ' applies the correct target, cap and existing tie-break', () => {
    const { context: p } = menuLaunch(id);
    beginEntry(p);
    assert.equal(p.S.round, stage); assert.deepEqual(Array.from(p.S.p, x => x.h), [target, target]);
    assert.equal(p.S.cfg.back, false); assert.equal(p.S.cfg.referee, referee);
    assert.equal(p.S.cfg.limit, limit); assert.equal(p.S.cfg.clk, 0);
    p.S.inn = limit; p.next(); assert.equal(p.S.over, null); p.next();
    assert.equal(p.S.sd, true); p.add(0, 1); assert.equal(p.S.over.w, 0);
    const second = menuLaunch(id).context;
    beginEntry(second); second.S.inn = limit; second.S.turn = 1;
    second.add(1, 1); second.next(); assert.equal(second.S.over.w, 1);
  });
}

test('refereed final continues through inning 26 until the tenth point without an answering visit', () => {
  const { context: p } = menuLaunch('prequeen-referee');
  beginEntry(p);
  assert.equal(p.S.cfg.referee, true); assert.equal(p.S.round, '決勝');
  assert.deepEqual(Array.from(p.S.p, x => x.h), [10, 10]);
  assert.equal(p.S.cfg.limit, 0); assert.equal(p.S.cfg.clk, 0); assert.equal(p.S.cfg.back, false);
  p.S.inn = 25; p.S.p[1].s = 2; p.next(); p.next();
  assert.equal(p.S.inn, 26); assert.equal(p.S.sd, false); assert.equal(p.S.over, null);
  for (let i = 0; i < 10; i++) p.add(0, 1);
  assert.equal(p.S.over.w, 0);
});

test('legacy final reload keeps players and score but discards the obsolete sudden death state', () => {
  const match = menuLaunch('prequeen-referee'), p = match.context;
  beginEntry(p); p.S.cfg.limit = 25; p.S.cfg.end = 'sd'; p.S.sd = true;
  p.S.inn = 26; p.S.p[0].s = 8; p.S.p[1].s = 8;
  const { context: r } = reloadEntry(match);
  assert.equal(r.S.cfg.limit, 0); assert.equal(r.S.cfg.referee, true);
  assert.equal(r.S.inn, 26); assert.equal(r.S.sd, false); r.add(0, 1);
  assert.equal(r.S.p[0].s, 9); assert.equal(r.S.over, null); r.add(0, 1); assert.equal(r.S.over.w, 0);
});

test('Pre Queen games use independent rooms and rereading their setup preserves the score', () => {
  const first = menuLaunch('prequeen-qual'), second = menuLaunch('prequeen-qual');
  const p = first.context;
  beginEntry(p);
  assert.notEqual(first.address.searchParams.get('match'), second.address.searchParams.get('match'));
  assert.deepEqual(Array.from(p.S.p, x => x.h), [7, 7]);
  assert.equal(p.S.cfg.limit, 20); assert.equal(p.S.cfg.clk, 0);
  p.add(0, 1); p.takeCfg();
  assert.equal(p.S.p[0].s, 1); assert.equal(p.S.p[0].h, 7);
});

test('carom home includes the next event and keeps pocket and shop settings available', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  p.ED = 'carom';
  vm.runInContext(section(home, '  var TOOLS =', '  var MENU ='), p);
  vm.runInContext(section(home, '  function edMenu()', '  var COL ='), p);
  p.ED = 'carom'; p.edMenu();
  assert.deepEqual(Array.from(p.MENU.top.items, x => x.id), ['carom', 'again', 'tour', 'prequeen', 'next', 'config']);
  p.ED = 'pocket'; p.edMenu();
  assert.equal(p.MENU.top.items.length, 6);
  assert.equal(p.MENU.top.items[2].id, 'next');
  assert.equal(p.MENU.top.items[5].id, 'shop');
  assert.match(home, /id="cfShop">店名登録/);
});

test('player setup blocks scoring and rejects an empty, duplicate or unconfirmed pair', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  assert.equal(p.prepActive(), true); assert.equal(p.S.prep.stage, 'players');
  p.add(0, 1); p.next();
  assert.equal(p.S.p[0].s, 0); assert.equal(p.S.turn, 0); assert.equal(p.S.inn, 1);
  assert.equal(p.prepBank(), false); assert.equal(p.prepBegin(), false);
  assert.equal(p.prepSelect(0, { key: 'a', n: '選手A' }), true);
  assert.equal(p.prepSelect(1, { key: 'a', n: '選手A' }), false);
  assert.equal(p.prepBank(), false);
  assert.equal(p.prepSelect(1, { key: 'b', n: '選手B' }), true);
  assert.equal(p.prepBegin(), false);
  assert.deepEqual(Array.from(p.S.p, x => x.h), [7, 7]);
});

test('banking swaps the complete pair, then starts with white on the left and a score of zero', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  p.prepSelect(0, { key: 'a', n: '選手A' }); p.prepSelect(1, { key: 'b', n: '選手B' });
  assert.equal(p.prepSwap(), false);
  assert.equal(p.prepBank(), true); assert.equal(p.prepSwap(), true);
  assert.deepEqual(Array.from(p.S.p, x => x.n), ['選手B', '選手A']);
  assert.equal(p.S.prep.players[0].key, 'b');
  p.add(0, 1); assert.equal(p.S.p[0].s, 0);
  assert.equal(p.prepBegin(), true); assert.equal(p.prepActive(), false);
  assert.equal(p.S.startedAt, 100000); assert.equal(p.S.turn, 0); assert.equal(p.S.inn, 1);
  assert.equal(p.prepSwap(), false); assert.equal(p.prepBegin(), false);
  p.add(0, 1); assert.equal(p.S.p[0].s, 1); assert.equal(p.S.p[1].s, 0);
});

test('picking the second name enables banking and Start on the same screen without a Next button', () => {
  const env = menuLaunch('prequeen-qual'), p = env.context;
  p.window.addEventListener = () => {};
  p.window.matchMedia = () => ({ matches: false });
  p.document.querySelector = selector => env.element(selector);
  vm.runInContext(section(pad, '  var prepChoosing =', '  /* ---- actions ---- */'), p);
  p.save = () => p.prepDraw();
  const players = [{ key: 'a', n: 'テスト選手 A' }, { key: 'b', n: 'テスト選手 B' }];
  p.prepList = players; p.prepChoosing = 0; p.prepClick({ prePick: '0' });
  assert.equal(p.S.prep.stage, 'players'); assert.equal(env.element('pgStart').disabled, true);
  p.prepClick({ pre: 'start' }); assert.equal(p.prepActive(), true);
  p.prepList = players; p.prepChoosing = 1; p.prepClick({ prePick: '1' });
  assert.equal(p.S.prep.stage, 'bank'); assert.equal(env.element('pgStart').disabled, false);
  assert.equal(env.element('pgPlayers').hidden, false); assert.equal(env.element('pgSwap').hidden, false);
  assert.equal(env.element('pgLabel0').textContent, '先攻・白球（左）');
  assert.doesNotMatch(pad, /id="pgBank"|data-pre="bank"|バンキングへ/);
  p.prepClick({ pre: 'swap' });
  assert.equal(env.element('pgName0').textContent, 'テスト選手 B');
  p.prepClick({ preChoose: '0' }); p.prepClick({ pre: 'back' });
  assert.equal(p.S.prep.stage, 'bank'); assert.equal(env.element('pgName0').textContent, 'テスト選手 B');
  p.prepClick({ pre: 'start' });
  assert.equal(p.prepActive(), false); assert.equal(p.S.turn, 0);
  assert.deepEqual(Array.from(p.S.p, x => x.s), [0, 0]);
});

test('older saved setups with both names can start without a retired banking button', () => {
  const env = menuLaunch('prequeen-final'), p = env.context;
  p.prepSelect(0, { key: 'a', n: 'テスト選手 A' }); p.prepSelect(1, { key: 'b', n: 'テスト選手 B' });
  const reloaded = reloadEntry(env), r = reloaded.context;
  r.window.addEventListener = () => {};
  vm.runInContext(section(pad, '  var prepChoosing =', '  /* ---- actions ---- */'), r);
  r.prepDraw();
  assert.equal(r.S.prep.stage, 'bank'); assert.equal(reloaded.element('pgStart').disabled, false);
  assert.equal(r.prepBegin(), true); assert.deepEqual(Array.from(r.S.p, x => x.h), [7, 7]);
});

test('reload preserves selected names, banking order and a started match', () => {
  const first = menuLaunch('prequeen-final'); let p = first.context;
  p.prepSelect(0, { key: 'a', n: '選手A' });
  const picking = reloadEntry(first); p = picking.context;
  assert.equal(p.S.prep.players[0].n, '選手A'); assert.equal(p.S.prep.stage, 'players');
  p.prepSelect(1, { key: 'b', n: '選手B' }); p.prepBank(); p.prepSwap();
  const banking = reloadEntry(picking); p = banking.context;
  assert.equal(p.S.prep.stage, 'bank'); assert.equal(p.S.p[0].n, '選手B');
  p.prepBegin(); p.add(0, 1);
  const running = reloadEntry(banking); p = running.context;
  assert.equal(p.prepActive(), false); assert.equal(p.S.p[0].n, '選手B');
  assert.equal(p.S.p[0].s, 1); assert.equal(p.S.p[0].h, 7); assert.equal(p.S.cfg.back, false);
  p.newGame(); assert.equal(p.prepActive(), true); assert.equal(p.S.prep.stage, 'players');
});

test('the player list includes every registered player without applying personal handicaps', () => {
  const env = menuLaunch('prequeen-qual'), p = env.context;
  const players = Array.from({ length: 137 }, (_, i) => ({ id: 'player-' + i, sei: 'テスト' + i, mei: '選手', ys: String(i).padStart(3, '0'), gs: { three: 30 } }));
  env.storage.set('vibes-players-v3', JSON.stringify(players));
  const list = p.prepRoster();
  assert.equal(list.length, 137); assert.equal(list[136].n, 'テスト136 選手');
  p.prepSelect(0, list[0]); p.prepSelect(1, list[136]); p.prepBank();
  assert.deepEqual(Array.from(p.S.p, x => x.h), [7, 7]);
  env.storage.set('vibes-players-v3', '{broken');
  env.storage.set('vibes-count-3c-players-v2', JSON.stringify([null, {}, { sei: '旧登録', mei: '選手' }]));
  assert.deepEqual(Array.from(p.prepRoster(), x => x.n), ['旧登録 選手']);
});

test('fresh-entry recovery blocks controls while legacy and W3C matches have no new setup gate', () => {
  const { context: p } = menuLaunch('prequeen-qual');
  p.entryLoading = true; p.add(0, 1); p.next();
  assert.equal(p.S.p[0].s, 0); assert.equal(p.S.turn, 0);
  const { context: normal } = operator();
  assert.equal(normal.prepBlocked(), false); normal.add(0, 1);
  assert.equal(normal.S.p[0].s, 1);
  normal.S.cfg.entry = ''; normal.newGame(); assert.equal(normal.prepActive(), false);
});

test('Pre Queen rematch uses the selected pair in a new room and retains banking across reload', () => {
  const original = menuLaunch('prequeen-qual'); beginEntry(original.context);
  const cm = original.context.window.VibesCountMenu;
  const past = cm.recent('carom', 2)[0]; assert(past);
  const next = new URL(cm.prepare(past, 2), 'https://vibesbilliards.com');
  assert.notEqual(next.searchParams.get('match'), original.address.searchParams.get('match'));
  assert.equal(next.searchParams.has('cfg'), false);
  const replay = environment();
  for (const [key, value] of original.session) replay.session.set(key, value);
  Object.assign(replay.context, { match: next.searchParams.get('match'), qs: key => next.searchParams.get(key) || '', atob, escape });
  vm.runInContext(section(pad, '  var CFG0 =', '  /* ---- drawing:'), replay.context);
  assert.equal(replay.context.S.prep.stage, 'bank');
  assert.deepEqual(Array.from(replay.context.S.p, p => p.n), ['テスト選手 A', 'テスト選手 B']);
  assert.deepEqual(Array.from(replay.context.S.p, p => p.h), [7, 7]);
  assert.deepEqual(Array.from(replay.context.S.p, p => p.s), [0, 0]);
  const reloaded = reloadEntry(replay); assert.equal(reloaded.context.S.prep.stage, 'bank');
  assert.equal(cm.recent('carom', 2).length, 1);
});

test('preset defaults and custom 30-second clock', () => {
  const { context: p } = operator();
  assert.equal(p.S.cfg.limit, 35); assert.equal(p.S.cfg.clk, 40);
  assert.equal(p.S.cfg.back, true); assert.equal(p.S.cfg.to, 2);
  p.S.cfg = p.cfgOf({ ...p.QC.preset(), limit: 42, clk: 30 });
  assert.equal(p.S.cfg.limit, 42); assert.equal(p.S.cfg.clk, 30);
});

test('setup applies individual targets and blocks changing an ongoing game', () => {
  const { context: p, element } = operator();
  p.setupConfig = p.QC.preset();
  element('setupH0').value = '18'; element('setupH1').value = '23';
  element('setupLimit').value = '28'; element('setupClock').value = '30';
  p.applySetup();
  assert.equal(p.S.p[0].h, 18); assert.equal(p.S.p[1].h, 23);
  assert.equal(p.S.cfg.limit, 28); assert.equal(p.S.cfg.clk, 30);
  assert.equal(p.S.title, 'W3C PRE QUEEN CUP 2026');
  p.add(0, 1); element('setupH0').value = '99'; p.applySetup();
  assert.equal(p.S.p[0].h, 18); assert.equal(p.S.p[0].s, 1);
});

test('first player reaching target immediately shows equalizing status', () => {
  const { context: p } = operator();
  for (let i = 0; i < 25; i++) p.add(0, 1);
  assert.equal(p.S.over, null); assert.equal(p.S.turn, 0);
  assert.equal(p.QC.status(p.S).equalizing, true); assert.equal(p.S.ck.run, false);
  p.add(0, 1); assert.equal(p.S.p[0].s, 25);
  p.next(); assert.equal(p.S.turn, 1); assert.equal(p.S.rep, true);
  p.next(); assert.equal(p.S.over.w, 0);
});

test('equalizing player reaching their own target produces a draw', () => {
  const { context: p } = operator();
  p.S.p[0].h = 2; p.S.p[1].h = 3;
  p.add(0, 1); p.add(0, 1); p.next();
  p.add(1, 1); p.add(1, 1); p.add(1, 1);
  assert.equal(p.S.over.w, -1);
  assert.equal(p.QC.status(p.S).equalizing, false);
});

test('35th inning allows both visits, then ends without creating inning 36', () => {
  const { context: p } = operator();
  p.S.inn = 35; p.S.p[0].s = 12; p.S.p[1].s = 10;
  assert.equal(p.QC.status(p.S).final, true);
  p.next(); assert.equal(p.S.over, null); assert.equal(p.S.inn, 35);
  p.next(); assert.equal(p.S.over.w, 0); assert.equal(p.S.inn, 35);
});

test('extension slots are independent and cannot be used twice, including after reload', () => {
  const env = operator(), p = env.context;
  p.ckSet(30000, true); p.S.cfg.clk = 30;
  env.clickExtension(0, 1);
  assert.equal(p.ckLeft(), 70000); assert.equal(p.S.p[0].ext, 2); assert.equal(p.S.p[0].to, 1);
  env.clickExtension(0, 1); assert.equal(p.ckLeft(), 70000);
  env.clickExtension(1, 0); assert.equal(p.S.p[1].to, 0);
  p.S = p.fix(JSON.parse(JSON.stringify(p.S)));
  env.clickExtension(0, 1); assert.equal(p.ckLeft(), 70000);
  env.clickExtension(0, 0); assert.equal(p.ckLeft(), 110000); assert.equal(p.S.p[0].to, 2);
  p.newGame(); assert.equal(p.S.p[0].to, 0); assert.equal(p.S.p[0].ext, 0);
});

test('paused extension remains paused and legacy used counts migrate', () => {
  const env = operator(), p = env.context;
  p.ckSet(8000, false); env.clickExtension(0, 0);
  assert.equal(p.ckLeft(), 48000); assert.equal(p.S.ck.run, false);
  assert.equal(p.QC.usedMask({ to: 1 }), 1);
  assert.equal(p.QC.usedMask({ to: 2 }), 3);
});

test('OBS receives title, cap, both status badges and the exact used EXT slot', () => {
  const env = operator(), p = env.context, output = display();
  p.S.inn = 35; env.clickExtension(0, 1); p.S.p[0].s = 25;
  output.context.draw(p.snap(), true);
  assert.equal(output.element('tt').textContent, p.QC.title);
  assert.equal(output.element('of').textContent, '/ 35');
  assert.equal(output.element('queenFinal').hidden, false);
  assert.equal(output.element('queenEqual').hidden, false);
  assert.match(output.element('oA').innerHTML, /^<u><\/u><u class="used">/);
});

test('Pre Queen streams display the three sponsors once and honor the hide option', () => {
  for (const [match, cfg, query, visible] of [
    ['w3c-1205-t2', {}, '', true], ['pq-round', { entry: 'prequeen' }, '', true],
    ['w3c-1205', {}, '?sponsor=0', false], ['other-event', {}, '', false]
  ]) {
    const out = display(match, query);
    out.context.showSponsors(cfg);
    out.context.showSponsors(cfg);
    const strip = out.element('sp');
    assert.equal(strip.hidden, !visible);
    assert.deepEqual(strip.children.map(i => i.alt), visible ? ['3seconds', 'La Beaute', 'マルトモ'] : []);
    for (const image of strip.children) assert(fs.existsSync(new URL('static' + image.src, root)));
  }
});

test('OBS gauge turns red only below 10 seconds and stops flashing after extension', () => {
  const { context: p } = operator(), output = display();
  p.ckSet(10000, true); output.context.draw(p.snap(), true);
  assert.equal(output.element('body').classList.contains('clock-warning'), false);
  output.advance(1); output.context.tick();
  assert.equal(output.element('body').classList.contains('clock-warning'), true);
  p.ckSet(49000, true); output.context.draw(p.snap(), true);
  assert.equal(output.element('body').classList.contains('clock-warning'), false);
});

test('existing Queen Cup qualifying and final rules stay compatible', () => {
  const { context: p } = operator();
  p.S.cfg = p.cfgOf({ mode: '3c', back: true, limit: 25, end: 'both', clk: 0, to: 0 });
  p.S.inn = 25; p.next(); p.next(); assert.equal(p.S.over.w, -2);
  p.newGame(); p.S.cfg = p.cfgOf({ mode: '3c', back: false, limit: 25, end: 'sd', clk: 0 });
  p.S.p[0].h = 10; p.S.p[0].s = 9; p.add(0, 1); assert.equal(p.S.over.w, 0);
  p.newGame(); p.S.inn = 25; p.next(); p.next(); assert.equal(p.S.sd, true);
  p.add(0, 1); assert.equal(p.S.over.w, 0);
});

test('standalone studio follows equalizing and capped-innings rules', () => {
  const env = studioMonitor(), p = env.context;
  env.element('queenPreset').onclick();
  p.S.h = [1, 1]; p.plus(0);
  assert.equal(p.S.over, -1); assert.equal(p.QC.status(p.queenState()).equalizing, true);
  p.next(); p.plus(1); assert.equal(p.S.over, 2);
  p.newGame(true); p.S.inn = 35; p.next(); p.next(); assert.equal(p.S.over, 2);
});

test('standalone studio EXT adds 40 seconds with a 30-second clock and undo restores it', () => {
  const env = studioMonitor(), p = env.context;
  env.element('queenPreset').onclick(); p.S.len = 30; p.S.left = 12;
  p.timeout(0, 1); assert.equal(p.S.left, 52); assert.equal(p.S.ext[0], 2);
  p.timeout(0, 1); assert.equal(p.S.left, 52);
  p.undo(); assert.equal(p.S.left, 12); assert.equal(p.S.ext[0], 0);
});

test('studio settings cannot restore spent EXT slots during the match', () => {
  const env = studioMonitor(), p = env.context;
  env.element('queenPreset').onclick(); p.timeout(0, 0);
  env.element('toSel').onclick({ target: { closest: () => ({ dataset: { v: '2' } }) } });
  assert.equal(p.S.to[0], 1); assert.equal(p.S.ext[0], 1);
});

test('admin issues the new mode separately from the existing qualifying and final presets', () => {
  const env = environment();
  const admin = read('static/apps/digital-lab-admin.html');
  vm.runInContext(section(admin, '  var QC = window.VibesQueenCup;', "  var C = null, pre = '';"), env.context);
  const presets = env.context.PRE;
  const queen = presets.find(preset => preset.id === 'w3c-queen');
  assert.equal(queen.c.preset, 'w3c-queen');
  assert.equal(queen.c.title, 'W3C PRE QUEEN CUP 2026');
  assert.equal(queen.c.h[0], 25); assert.equal(queen.c.to, 2);
  for (const [id, points, cap, control] of [['queenL',7,20,'pad'], ['queenF',7,20,'pad'], ['queenS',10,25,'phone'], ['queenZ',10,0,'phone']]) {
    const c = presets.find(preset => preset.id === id).c;
    assert.equal(c.h[0], points); assert.equal(c.limit, cap); assert.equal(c.clk, 0); assert.equal(c.ctl, control);
  }
  assert.equal(presets.find(preset => preset.id === 'queenF').c.h[0], 7);
  assert.equal(presets.find(preset => preset.id === 'queenS').c.h[0], 10);
});

test('matched studio is a remote viewer and never overwrites the operator score', () => {
  const sender = operator(), viewer = studioMonitor('match=test'), p = viewer.context;
  sender.context.add(0, 1); sender.clickExtension(0, 1);
  viewer.events.receive(sender.context.snap());
  assert.equal(viewer.events.role, 'remote');
  assert.equal(p.S.preset, 'w3c-queen'); assert.equal(p.S.sc[0], 1);
  assert.equal(p.S.to[0], 1); assert.equal(p.S.ext[0], 2);
  p.plus(0); p.next(); p.timeout(0, 0); p.undo();
  assert.equal(p.S.sc[0], 1); assert.equal(p.S.turn, 0); assert.equal(p.S.to[0], 1);
  const finished = sender.context.snap(); finished.over = { w: -2, why: 'limit' };
  viewer.events.receive(finished);
  assert.equal(viewer.element('wN').textContent, '両者負け');
});

test('a scoreless first visit cannot restore spent EXT through setup', () => {
  const env = operator(), p = env.context;
  env.clickExtension(0, 0);
  assert.equal(p.idle(), false);
  p.setupConfig = p.QC.preset();
  env.element('setupH0').value = '25'; env.element('setupH1').value = '25';
  env.element('setupLimit').value = '35'; env.element('setupClock').value = '40';
  p.applySetup();
  assert.equal(p.S.p[0].ext, 1); assert.equal(p.S.p[0].to, 1);
});

test('a running first shot blocks setup before the first point', () => {
  const { context: p } = operator();
  p.ckSet(40000, true);
  assert.equal(p.idle(), false);
});

test('studio preset cannot replenish EXT before the first point', () => {
  const env = studioMonitor(), p = env.context;
  env.element('queenPreset').onclick();
  p.timeout(0, 0);
  assert.equal(p.studioIdle(), false);
  env.element('queenPreset').onclick();
  assert.equal(p.S.to[0], 1); assert.equal(p.S.ext[0], 1);
});

test('manual turn correction preserves the equalizing last visit', () => {
  const { context: p } = operator();
  p.S.p[0].h = 1; p.add(0, 1); p.S.turn = 1; p.S.rep = false;
  p.next();
  assert.equal(p.S.over.w, 0); assert.equal(p.S.inn, 1);
  const env = studioMonitor(), s = env.context;
  env.element('queenPreset').onclick();
  s.S.h = [1, 1]; s.plus(0); s.S.turn = 1; s.S.rep = false;
  s.next();
  assert.equal(s.S.over, 0); assert.equal(s.S.inn, 1);
});

console.log(`${passed} W3C regression checks passed (${fileURLToPath(root)}).`);
