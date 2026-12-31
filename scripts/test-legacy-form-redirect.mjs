import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const pages=JSON.parse(read('../data/pages.json'));
const config=JSON.parse(read('../data/config.json'));
const old=pages.find(p=>p.handle==='tournament-entry');
test('legacy alias contains only the canonical same-site link, no sender or form',()=>{
  assert.match(old.body,/href="\/pages\/tournament-form\/"/);
  assert.doesNotMatch(old.body,/make\.com|hook\.|fetch\s*\(|<form\b|vf-form/);
  assert.match(old.body,/location\.replace\(a\.href\+location\.search\+location\.hash\)/);
});
test('legacy redirect uses the localized DOM link and leaves query/hash on the same site',()=>{
  const code=old.body.match(/<script>([\s\S]*?)<\/script>/)[1];
  let result;
  vm.runInNewContext(code,{document:{getElementById:id=>{assert.equal(id,'vb-current-tournament-form');return {href:'https://vibesbilliards.com/en/pages/tournament-form/'}}},location:{search:'?from=bookmark',hash:'#form',replace:u=>result=u}});
  assert.equal(result,'https://vibesbilliards.com/en/pages/tournament-form/?from=bookmark#form');
});
test('generated JA / EN / KO / ZH / VI routes link to the matching new form',()=>{
  for(const prefix of ['','en/','ko/','zh/','vi/']){
    const alias=read('../dist/'+prefix+'pages/tournament-entry/index.html');
    const canonical=read('../dist/'+prefix+'pages/tournament-form/index.html');
    const link=alias.match(/<a id="vb-current-tournament-form"[^>]*href="([^"]+)"/)?.[1];
    assert.equal(link,'/'+prefix+'pages/tournament-form/');
    assert.doesNotMatch(alias,/make\.com|id="vf-form"/);
    assert.match(canonical,/https:\/\/vibes-intake-preflight\.mocotaro\.chatgpt\.site\/live\/tournament/);
  }
});
test('unused orderHook is not consumed; current direct contact and backup route remain',()=>{
  assert.doesNotMatch(read('../build.mjs'),/orderHook/);
  assert.doesNotMatch(read('../static/js/forms.js'),/orderHook/);
  assert.equal(config.contactHook,'https://vibes-intake-preflight.mocotaro.chatgpt.site/live/contact');
  assert.ok(typeof config.backupFormKey==='string'&&config.backupFormKey.length>0);
});
