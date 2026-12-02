const {chromium}=require('playwright');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),site=fs.mkdtempSync(path.join(os.tmpdir(),'matvey-upgrade17-')),port=18717,origin='http://localhost:'+port;let browser,server;
(async()=>{
 const archive=path.join(site,'old.tar');execFileSync('git',['archive','--format=tar','--output='+archive,'5bbc689'],{cwd:root});execFileSync('tar',['-xf',archive,'-C',site]);fs.unlinkSync(archive);
 server=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:site,stdio:'ignore'});for(let n=0;n<40;n++){try{await fetch(origin);break}catch{await new Promise(r=>setTimeout(r,100));}}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;while(r.active.state!=='activated')await new Promise(resolve=>setTimeout(resolve,30));});await p.reload();assert.equal(await p.locator('script[src*="release/v16"]').count(),1);
 await p.evaluate(async()=>{
  const s=window.__sp.S();s.stars=23;s.reviewCards={cow:{status:'ok',note:'synthetic QA note'}};s.speechProfile={version:1,level:4,skills:{},variants:{},review:{},disabled:[],observations:{},suggestions:false};localStorage.setItem('speechplay.v3',JSON.stringify(s));
  const db=await new Promise(resolve=>{const r=indexedDB.open('speechplay-voice',1);r.onsuccess=()=>resolve(r.result)});await new Promise(resolve=>{const tx=db.transaction('clips','readwrite');tx.objectStore('clips').put(new Blob(['synthetic old bytes'],{type:'audio/wav'}),'ещё');tx.oncomplete=resolve;});db.close();
  const optional=await caches.open('matvey-optional-v1');await optional.put(new URL('optional/qa-keep.txt',location.href),new Response('keep package bytes'));
 });
 fs.cpSync(root,site,{recursive:true,filter:src=>!src.includes('/.git')&&!src.includes('/node_modules')});await p.goto(origin+'/release-v17.html');await p.waitForFunction(()=>!!window.__speechProfile);await p.evaluate(()=>window.__matveyVoice.ready);
 const deadline=Date.now()+90000;let ready=false;
 while(Date.now()<deadline){ready=await p.evaluate(async()=>{
  const controller=navigator.serviceWorker.controller;if(!controller)return false;
  const version=await new Promise(resolve=>{const channel=new MessageChannel(),timer=setTimeout(()=>resolve(''),400);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)};controller.postMessage({type:'MATVEY_VERSION'},[channel.port2]);});
  if(version!=='matvey-v17-speech-foundation-1')return false;const reg=await navigator.serviceWorker.ready;return reg.active.state==='activated'&&!(await caches.keys()).includes('matvey-v16-local-voice-1');
 });if(ready)break;await p.waitForTimeout(100);}
 assert(ready);await p.context().setOffline(true);await p.goto(origin);await p.waitForFunction(()=>!!window.__speechProfile);await p.evaluate(()=>window.__matveyVoice.ready);
 assert.equal(await p.evaluate(()=>window.__sp.S().stars),23);assert.equal(await p.evaluate(()=>window.__matveyReview.get().cow.note),'synthetic QA note');assert.equal(await p.evaluate(()=>window.__speechProfile.read().level),4);assert.equal(await p.evaluate(()=>window.__matveyVoice.plan('ЕЩЕ!')[0].kind),'clip');
 assert.equal(await p.evaluate(async()=>{const cache=await caches.open('matvey-optional-v1');return(await cache.match(new URL('optional/qa-keep.txt',location.href))).text()}),'keep package bytes');
 const bytes=await p.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('speechplay-voice',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('clips').objectStore('clips').get('ещё');q.onsuccess=async()=>{const text=await q.result.text();db.close();resolve(text)}}}));assert.equal(bytes,'synthetic old bytes');assert.equal(await p.locator('script[src*="release/v17"]').count(),1);assert.deepEqual(errors,[]);
 console.log('PASS: real V16 worker -> V17, legacy clip bytes, stars, notes, profile and optional cache retained offline');await browser.close();server.kill();
})().catch(async e=>{console.error(e);await browser?.close();server?.kill();process.exit(1)});
