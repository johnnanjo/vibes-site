import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { socialRecords } from '../lib/social-inbox.mjs';

const file = 'x_20261207T010000Z.json';
const x = { title: '例示カップ', source_url: 'https://x.com/example/status/100?s=20', source_sns: 'X',
  date: '2026-12-19', category: '3C', prefecture: '東京都', organization_or_venue: '例示会場', summary: '参加費 1,000円。' };
const fb = { ...x, source_sns: 'Facebook', source_url: 'https://m.facebook.com/permalink.php?story_fbid=101&id=55&ref=share' };
const run = (records, existing = []) => socialRecords([{file, records}], existing);

test('five types and undated notices reach their own destinations', () => {
  const { tours, articles } = run(['OFFICIAL', 'HOUSE', 'RESULT', 'LIVE', 'GEAR'].map(event_type => ({...x, event_type})));
  assert.deepEqual(tours.map(t => t.category), ['official', 'house']);
  assert.deepEqual(tours[0].games, ['3cushion']);
  assert.equal(tours[0].starts_at, '2026-12-19');
  assert.deepEqual(articles.map(a => a.blog), ['results', 'live', 'news']);
  assert.equal(articles[0].publishedAt, '2026-12-07T01:00:00Z');
  assert.match(tours[0].notes, /1,000/);
  assert.deepEqual(run(['OFFICIAL', 'HOUSE'].map(event_type => ({...x, event_type, date: '2026-02-30'}))).articles.map(a => a.blog), ['news','house-tournament']);
});
test('repeated input keeps links stable and distinct events in one post survive', () => {
  const entry = {...x, event_type: 'LIVE'};
  const alias = {...entry, source_url: 'https://twitter.com/other/status/100'};
  const single = run([entry]);
  assert.deepEqual(run([alias,entry]), single);
  assert.equal(run([entry,{...entry,title:'第2会場'}]).articles.length, 2);
  const original = {title:x.title, category:'official', starts_at:x.date+'T12:30:00+09:00', prefecture:x.prefecture, status:'DRAFT'};
  assert.equal(run([{...x,event_type:'OFFICIAL'}], [original]).tours.length, 0);
});
test('Facebook post links, input validation, and plain text in article bodies', () => {
  const grouped = records => socialRecords([{file:'fb_20261207T110000Z.json', records}], []);
  const entry = {...fb,event_type:'GEAR',summary:'<img src=x onerror=alert(1)>'};
  const [a] = grouped([entry]).articles;
  assert.match(a.body,/&lt;img/);
  assert.ok(a.body.includes('id=55&amp;story_fbid=101'));
  assert.ok(!a.body.includes('ref=share'));
  assert.deepEqual(grouped([null, {...entry,source_url:'https://www.facebook.com.evil.invalid/user/posts/1'}, {...entry,source_url:'https://www.facebook.com/l.php?u=bad'}, {...entry,event_type:'INVALID'}, {...entry,source_sns:'X'}]), {tours:[],articles:[]});
  assert.deepEqual(run([]), {tours:[],articles:[]});
});
test('the legacy merge preserves SNS source files and the base when run twice', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(),'vibes-inbox-'));
  t.after(() => fs.rmSync(cwd,{recursive:true,force:true}));
  const data=path.join(cwd,'data'), inbox=path.join(data,'inbox/events');
  fs.mkdirSync(inbox,{recursive:true});
  fs.writeFileSync(path.join(inbox,file),JSON.stringify([{...x,event_type:'LIVE'}]));
  for (const base of ['tournaments.json','tournaments-base.json']) fs.writeFileSync(path.join(data,base),'[]');
  const script=fileURLToPath(new URL('./merge-inbox.mjs',import.meta.url));
  for(let i=0;i<2;i++) execFileSync(process.execPath,[script],{cwd});
  assert.deepEqual(fs.readdirSync(inbox), [file]);
  for (const base of ['tournaments.json','tournaments-base.json']) assert.equal(fs.readFileSync(path.join(data,base),'utf8'),'[]');
});
