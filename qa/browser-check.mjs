// Local Chrome DevTools Protocol QA. Start an isolated headless Chrome on port 9334 first.
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const targets=await fetch('http://127.0.0.1:9334/json').then(r=>r.json());
const ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const waiting=new Map(),errors=[],requests=[];
ws.addEventListener('message',e=>{const msg=JSON.parse(e.data);if(msg.id){const p=waiting.get(msg.id);waiting.delete(msg.id);msg.error?p.reject(msg.error):p.resolve(msg.result);}if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params);if(msg.method==='Network.requestWillBeSent')requests.push(msg.params.request.url);});
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;waiting.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Runtime.discardConsoleEntries');errors.length=0;
await send('Page.navigate',{url:'http://127.0.0.1:4174'});
await evaluate(`new Promise(resolve=>{const timer=setInterval(()=>{if(document.getElementById('husband')){clearInterval(timer);resolve(true)}},50)})`);
await evaluate(`document.getElementById('example').click()`);
const output=[];
for(const width of [320,375,390,768,1280,1440,1920]){
 await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
 await evaluate(`window.scrollTo({top:0,behavior:'instant'})`);
 const check=await evaluate(`({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflows:[...document.querySelectorAll('main *')].filter(e=>!e.hidden&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().right>innerWidth+1).map(e=>e.id||e.tagName)})`);
 assert.ok(check.scrollWidth<=width,JSON.stringify(check));assert.deepEqual(check.overflows,[],JSON.stringify(check));output.push(check);
 if([375,1280].includes(width)){
  const metrics=await send('Page.getLayoutMetrics');
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:metrics.cssContentSize.height,scale:1}});
  await writeFile(new URL(`./${width===375?'mobile':'desktop'}.png`,import.meta.url),Buffer.from(shot.data,'base64'));
 }
}
assert.equal(await evaluate(`document.getElementById('product-link').hidden`),false);
for(const hide of [true,false]){
 const data=await evaluate(`(async()=>{const {makeImage}=await import('./image.mjs');const {calculate}=await import('./calculator.mjs');const v={husband:3500000,wife:3000000,living:2200000,existing:300000,saving:1000000,buffer:500000,cash:150000000,reserve:20000000,costs:15000000,rate:4,years:30,reduced:4000000,months:12,extra:500000,shock:1};const blob=await makeImage({v,r:calculate(v),isExample:true},${hide});return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)})})()`);
 await writeFile(new URL(`./share-${hide?'private':'full'}.png`,import.meta.url),Buffer.from(data,'base64'));
}
await evaluate(`document.getElementById('save').click()`);
await evaluate(`new Promise(resolve=>{const t=setInterval(()=>{if(!document.getElementById('image-actions').hidden){clearInterval(t);resolve(true)}},50)})`);
assert.equal(await evaluate(`document.getElementById('preview').naturalWidth`),1080);
await evaluate(`document.getElementById('chosen-loan').value='-1';document.getElementById('chosen-loan').dispatchEvent(new Event('input',{bubbles:true}))`);
assert.equal(await evaluate(`document.getElementById('save').disabled`),true);
assert.equal(await evaluate(`document.getElementById('image-actions').hidden`),true);
await evaluate(`document.getElementById('apply-loan').click()`);
assert.equal(await evaluate(`document.getElementById('chosen-loan').getAttribute('aria-invalid')`),'true');
await evaluate(`document.getElementById('edit').click()`);
await evaluate(`document.getElementById('reset').click()`);
assert.equal(await evaluate(`document.getElementById('results').hidden`),true);
assert.equal(await evaluate(`document.getElementById('husband').value`),'');
await evaluate(`document.getElementById('finance').requestSubmit()`);
assert.ok(await evaluate(`document.querySelectorAll('[aria-invalid=true]').length>0`));
assert.deepEqual(errors,[]);
assert.ok(requests.every(url=>url.startsWith('http://127.0.0.1:4174/')||url.startsWith('blob:')||url.startsWith('data:')));
assert.equal(await evaluate(`localStorage.length+sessionStorage.length`),0);
await writeFile(new URL('./report.json',import.meta.url),JSON.stringify({viewports:output,checks:['example calculation','product link configured','PNG private/full','PNG preview button','stale result and image invalidation','negative input','reset','empty validation','no external requests','no web storage','no JS exceptions'],requests,errors},null,2));
console.log('Browser QA passed: 7 widths, image generation, validation, privacy.');ws.close();
