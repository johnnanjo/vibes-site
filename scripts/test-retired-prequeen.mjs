import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const startPage = 'dist/pages/count/index.html';
function part(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert(a >= 0 && b > a);
  return source.slice(a, b);
}
function environment() {
  const rows = new Map();
  const context = vm.createContext({ window: {}, localStorage: {
    getItem: k => rows.get(k) || null, setItem: (k, v) => rows.set(k, v)
  }, Date: class extends Date { static now() { return Date.parse('2026-12-06T00:00:00+09:00'); } } });
  vm.runInContext(read('static/js/count-menu.js'), context);
  return { context, cm: context.window.VibesCountMenu };
}
if (fs.existsSync(new URL(startPage, root))) {
  test('published admin offers regular 3C and excludes the four retired event presets', () => {
    const target = 'dist/pages/digital-lab-admin/index.html';
    for (const path of [target, 'dist/apps/digital-lab-admin.html']) {
      const html = read(path);
      assert.match(html, /pick\('official'\)/);
      assert(!html.includes("pick('queenL')"));
      const presetCode = part(html, '  var QC = window.VibesQueenCup;', "  var C = null, pre = '';");
      const context = vm.createContext({ window: {} });
      vm.runInContext(read('static/js/queen-cup.js'), context);
      vm.runInContext(presetCode, context);
      assert.deepEqual(Array.from(context.PRE, p => p.id), ['w3c-queen', 'official', 'pba', 'house', 'pocket', 'free']);
    }
  });
}
test('closed Pre Queen is absent from the home, new game and remote selection data', () => {
  const env = environment();
  const page = read('static/apps/count-home.html');
  vm.runInContext(read('static/js/queen-cup.js'), env.context);
  Object.assign(env.context, { CM: env.cm, ED: 'carom' });
  vm.runInContext(part(page, '  var TOOLS =', '  var COL ='), env.context);
  const choices = level => Array.from(env.context.availableMenu(level).items, item => item.id);
  assert.deepEqual(choices('top'), ['carom', 'again', 'tour', 'next', 'config']);
  assert.deepEqual(choices('carom'), ['3c']);
  assert.deepEqual(choices('prequeen'), []);
});
test('event records are preserved without displacing available rematches', () => {
  const { cm } = environment();
  for (let i = 0; i < 5; i++) {
    const event = i > 2;
    cm.record({ id: String(i), at: i, kind: event ? 'prequeen' : 'carom',
      players: ['A','B'], cfg: event ? { entry: 'prequeen', h: [7,7] } : { g: [15,15] } });
  }
  assert.deepEqual(Array.from(cm.recent('carom', 0), row => row.id), ['4','3','2']);
  assert.deepEqual(Array.from(cm.rematches('carom', 0), row => row.id), ['2','1','0']);
});
