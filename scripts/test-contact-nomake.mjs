import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../static/js/forms.js',import.meta.url),'utf8');
const newURL='https://vibes-intake-preflight.mocotaro.chatgpt.site/live/contact',mailURL='https://api.web3forms.com/submit';
const receipt='11111111-1111-4111-8111-111111111111';
function fixture({queue=[],mail=[],hook=newURL,route='BROWSER',kind='contact',hp=''}={}){
 const calls=[],msg={hidden:true,scrollIntoView(){}},btn={disabled:false,textContent:'送信'},input={name:'架空',email:'test@example.invalid',message:'TEST ONLY',hp};let handler,resets=0,ids=0;
 const form={getAttribute:k=>({'data-kind':kind,'data-hook':hook,'data-backup':'test-only-key','data-mail-route':route}[k]??null),querySelector:k=>k==='[data-msg]'?msg:k==='button[type=submit]'?btn:null,querySelectorAll:()=>[],addEventListener:(e,h)=>handler=h,reset:()=>resets++};
 const document={querySelectorAll:()=>[form],querySelector:()=>null};const window={crypto:{randomUUID:()=>{ids++;return receipt}}};
 const reply=(x,b,isQueue)=>{if(x==='lost')throw Error('test timeout');return {ok:x!==false,json:async()=>x==='bad'?{success:false,ok:false}:isQueue?{ok:true,accepted:true,receipt:b.submissionId,mailRoute:'BROWSER'}:{success:true}}};
 const fetch=async(u,o)=>{let b=JSON.parse(o.body);calls.push({u,b});return reply(u===mailURL?mail.shift():queue.shift(),b,u!==mailURL)};
 vm.runInNewContext(source,{document,window,location:{href:'https://vibesbilliards.com/pages/contact/',hash:''},FormData:class{forEach(f){for(const[k,v]of Object.entries(input))f(v,k)}},fetch,AbortSignal});
 return {calls,msg,btn,input,get resets(){return resets},get ids(){return ids},async submit(){handler({preventDefault(){}});for(let i=0;i<20&&btn.disabled;i++)await new Promise(r=>setImmediate(r));assert.equal(btn.disabled,false)}};
}
test('one durable receipt, one email, exact receipt correlation, no old Make',async()=>{let f=fixture({queue:[true],mail:[true]});await f.submit();assert.equal(f.calls.length,2);let q=f.calls.find(x=>x.u===newURL),m=f.calls.find(x=>x.u===mailURL);assert.equal(q.b.submissionId,receipt);assert.equal(m.b.receipt_id,receipt);assert.equal(q.b.mailRoute,'BROWSER');assert.equal(f.resets,1);assert.match(f.msg.innerHTML,/受け付けました/)});
test('mail accepted, queue timeout, same receipt retry without re-mail',async()=>{let f=fixture({queue:['lost',true],mail:[true]});await f.submit();assert.equal(f.calls.filter(x=>x.u===mailURL).length,1);assert.deepEqual(f.calls.filter(x=>x.u===newURL).map(x=>x.b.submissionId),[receipt,receipt]);assert.equal(f.resets,1)});
test('both uncertain, manual unchanged retry reuses receipt and never mails again',async()=>{let f=fixture({queue:['lost',true],mail:['lost']});await f.submit();assert.equal(f.resets,0);await f.submit();assert.equal(f.ids,1);assert.equal(f.calls.filter(x=>x.u===mailURL).length,1);assert.equal(f.resets,1);assert.match(f.msg.innerHTML,/再送は不要/)});
test('queue accepted but mail rejected is retained and clearly partial',async()=>{let f=fixture({queue:[true],mail:['bad']});await f.submit();assert.equal(f.resets,1);assert.match(f.msg.innerHTML,/一部の通知経路/)});
test('honeypot does not submit',async()=>{let f=fixture({hp:'bot'});await f.submit();assert.equal(f.calls.length,0)});
test('legacy hook old form stays legacy; no submissionId or new URL',async()=>{let f=fixture({hook:'https://legacy.invalid/hook',queue:[true],mail:[true]});await f.submit();assert.equal(f.calls[0].u,'https://legacy.invalid/hook');assert.equal(f.calls[0].b.submissionId,undefined);assert.equal(f.resets,1)});
