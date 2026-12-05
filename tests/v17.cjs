const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');const fs=require('node:fs');const os=require('node:os');
const base=process.env.MATVEY_TEST_URL||'http://localhost:8765',out=fs.mkdtempSync(path.join(os.tmpdir(),'matvey-v17-'));let browser;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+path.resolve('tests/fixtures/synthetic-more.wav')]});
 const context=await browser.newContext({viewport:{width:390,height:844},permissions:['microphone'],reducedMotion:'reduce'}),p=await context.newPage(),errors=[],uploads=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()==='POST')uploads.push(r.url())});
 await p.addInitScript(()=>{
  window.__tts=[];window.__ttsDelay=20;window.__tracks=[];
  speechSynthesis.speak=u=>{
   window.__tts.push(u.text);u.onstart?.();
   if(window.__holdCardVoice)window.__finishCardVoice=()=>u.onend?.();
   else setTimeout(()=>u.onend?.(),window.__ttsDelay);
  };speechSynthesis.cancel=()=>{};
  const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async constraints=>{const s=await get(constraints);window.__tracks.push(...s.getTracks());return s;};
 });
 await p.goto(base);await p.evaluate(()=>window.__matveyVoice.ready);
 await p.click('#liveBtn');
 await p.evaluate(()=>{window.__matveyVoice.stop();window.__tts=[];window.__holdCardVoice=true;});
 const card=p.locator('#liveCards button:visible');
 const playback=await card.evaluate(async btn=>{
  const tap=()=>btn.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',button:0}));
  tap();
  for(let i=0;i<20;i++){await new Promise(done=>setTimeout(done,45));tap();}
  const during=window.__tts.length;
  window.__holdCardVoice=false;
  window.__finishCardVoice();await window.MatveyGameBridge.whenIdle();
  // Test the cooldown immediately after the real player reports that the test utterance ended.
  tap();await Promise.resolve();const justEnded=window.__tts.length;
  await new Promise(done=>setTimeout(done,750));tap();await window.MatveyGameBridge.whenIdle();
  return {during,justEnded,afterPause:window.__tts.length};
 });
 assert.deepEqual(playback,{during:1,justEnded:1,afterPause:2});
 await p.click('#liveHome');console.log('PASS: 20 repeated card taps, full playback, cooldown and exit');
 const parent=async()=>{await p.evaluate(()=>document.getElementById('parent').hidden=false);await p.locator('#speechParentDetails').evaluate(el=>{el.open=true;el.querySelectorAll('details').forEach(d=>d.open=true)});};
 await parent();assert.equal(await p.locator('#speechLevel option').count(),6);
 await p.selectOption('#speechLevel','5');await p.locator('[data-skill=words]').selectOption('4');
 await p.check('#speechSuggestions');await p.selectOption('#speechWord','request.more');await p.fill('#speechVariants','исё');await p.click('#speechSaveVariants');assert((await p.locator('#speechParentStatus').textContent()).includes('Подтвердите'));
 await p.check('#speechVariantConfirm');await p.click('#speechSaveVariants');assert.deepEqual(await p.evaluate(()=>window.__speechProfile.variants('request.more')),['исё']);
 await p.locator('[data-observation=understands]').check();await p.reload();await parent();assert.equal(await p.locator('#speechLevel').inputValue(),'5');assert.equal(await p.locator('[data-skill=words]').inputValue(),'4');assert(await p.locator('[data-observation=understands]').isChecked());
 await p.click('#speechSimplify');assert.equal(await p.evaluate(()=>window.__speechProfile.level('words')),3);await p.click('#speechSimplify');
 // A proposal depends only on manual observations; accepting it remains explicit.
 await p.evaluate(()=>{const profile=window.__speechProfile,observations={};for(const id of ['request.more','request.give','share.take'])observations[id]={independent:true};profile.write({observations,suggestions:true,level:3});});
 assert(await p.locator('#speechSuggestion').isVisible());assert.equal(await p.evaluate(()=>window.__speechProfile.read().level),3);await p.click('#speechAcceptLevel');assert.equal(await p.evaluate(()=>window.__speechProfile.read().level),4);
 const download=p.waitForEvent('download');await p.click('#speechExport');const profileFile=path.join(out,'profile.json');await(await download).saveAs(profileFile);await p.selectOption('#speechLevel','1');await p.setInputFiles('#speechImport',profileFile);await p.waitForFunction(()=>window.__speechProfile.read().level===4);
 await p.evaluate(()=>window.__speechProfile.write({observations:{},variants:{},skills:{},bubbleMode:'touch'}));await p.click('#closeParent');
 await p.click('#bubBtn');await p.waitForFunction(()=>window.__bubbles.state().renderer==='webgl');
 for(const width of [320,390,430,768,1280]){await p.setViewportSize({width,height:width>700?900:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:path.join(out,'bubbles-'+width+'.png')});}
 await p.setViewportSize({width:390,height:844});const button=p.locator('[data-bubble]').first(),box=await button.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(1200);await p.mouse.up();assert.equal(await p.locator('[data-bubble]').count(),3);
 for(let n=0;n<3;n++)await p.locator('[data-bubble]').first().dispatchEvent('pointerdown',{pointerType:'touch',button:0});await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__bubbles.state().round),1);assert.equal(await p.evaluate(()=>window.__bubbles.state().remaining),0);
 await p.click('#bubbleMore');assert.equal(await p.evaluate(()=>window.__bubbles.state().remaining),4);assert.deepEqual(await p.evaluate(()=>window.__speechProfile.read().observations['request.more']),{encountered:true});
 await p.click('#bubblePause');await p.locator('[data-bubble]').first().dispatchEvent('pointerdown',{pointerType:'touch',button:0});assert.equal(await p.locator('[data-bubble]').count(),4);await p.click('#bubblePause');await p.click('#bubHome');assert.equal(await p.locator('#bubbleCanvas canvas').count(),0);
 console.log('PASS: six levels, skills, local observations, parent-confirmed variants/proposals, profile copy, 5 widths, long press and touch fallback');
 // Real package download from this origin, not a pre-seeded cache.
 await parent();await p.click('#speechPackDownload');await p.waitForFunction(()=>document.getElementById('speechParentStatus').textContent.includes('Набор проверен'),null,{timeout:60000});assert((await p.locator('#speechPackStatus').textContent()).includes('Готово'));
 await p.click('#modelsPackDownload');await p.waitForFunction(()=>!document.getElementById('modelsPackDownload').disabled,null,{timeout:60000});
 const stats=await p.evaluate(async()=>{const {packStatus}=await import('/js/resources.js');return {speech:await packStatus('speech'),models:await packStatus('models')};});assert(stats.speech.complete&&stats.models.complete);
 // Test the actual WASM decoder, not a simulated recognition callback.
 const actual=await p.evaluate(async()=>{
  const {SpeechEngine,CommandMatcher}=await import('/js/speech-engine.js');const engine=new SpeechEngine();await engine.load();const startupMs=engine.startupMs;
  const ctx=new AudioContext(),commands=[{id:'request.more',word:'ещё',variants:[]}],matcher=new CommandMatcher(commands),results=[];
  for(const name of ['synthetic-more.wav','synthetic-no.wav']){
   const decoded=await ctx.decodeAudioData(await(await fetch('/tests/fixtures/'+name)).arrayBuffer());const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000)+16000,16000);const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start(.2);const samples=(await offline.startRendering()).getChannelData(0);
   engine.configure(commands,16000);const result=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('decoder timeout')),15000);engine.onResult=result=>{if(!result.text)return;clearTimeout(timer);resolve(result);};for(let at=0;at<samples.length;at+=2048)engine.accept(samples.slice(at,at+2048),16000);engine.finish();});results.push({name,text:result.text,matched:matcher.match(result.text,result.result,{speechMs:500})});
  }
  engine.configure(commands,16000);const silent=await new Promise(resolve=>{engine.onResult=resolve;engine.accept(new Float32Array(32000),16000);engine.finish();});engine.dispose();await ctx.close();return {startupMs,results,silent,shared:typeof SharedArrayBuffer,isolated:crossOriginIsolated};
 });
 assert.equal(actual.results[0].matched.type,'command');assert.equal(actual.results[1].matched.type,'uncertain');assert.equal(actual.silent.text,'');assert.equal(actual.isolated,false);console.log('PASS: actual offline-capable WASM synthetic Russian more/no + silence',JSON.stringify(actual));
 // Noise rejection is a technical fixture, not a claim about all household sounds.
 const vad=await p.evaluate(async()=>{const {VoiceActivityDetection}=await import('/js/audio-capture.js');const samples=new Float32Array(2048),v=new VoiceActivityDetection();let trigger=false;for(let i=0;i<100;i++){for(let j=0;j<samples.length;j++)samples[j]=(Math.random()-.5)*.004;if(v.update({samples,rate:48000,rms:.002,zcr:.5}).type==='attempt')trigger=true;}return trigger;});assert.equal(vad,false);
 await p.selectOption('#bubbleMode','command');await p.click('#closeParent');await p.click('#bubBtn');
 for(let i=0;i<4;i++)await p.locator('[data-bubble]').first().dispatchEvent('pointerdown',{pointerType:'touch',button:0});
 await p.waitForFunction(()=>window.__bubbles.state().round===2,null,{timeout:25000});
 assert.equal(await p.evaluate(()=>window.__bubbles.session.metrics.commands),1);assert.equal(await p.evaluate(()=>!!window.__speechProfile.read().observations['request.more']?.independent),false);
 await p.click('#bubHome');assert(await p.evaluate(()=>window.__tracks.every(t=>t.readyState==='ended')));console.log('PASS: actual synthetic microphone -> VAD -> Vosk -> expected command -> new bubbles');await parent();
 await p.uncheck('#speechEnabled');await p.click('#closeParent');await p.click('#bubBtn');for(let i=0;i<4;i++)await p.locator('[data-bubble]').first().dispatchEvent('pointerdown',{pointerType:'touch',button:0});await p.waitForTimeout(650);assert.equal(await p.evaluate(()=>window.__bubbles.state().microphone),'off');assert(await p.locator('#bubbleRetry').isHidden());assert(await p.locator('#bubbleMore').isEnabled());await p.click('#bubbleMore');assert.equal(await p.locator('[data-bubble]').count(),4);await p.click('#bubHome');await parent();await p.check('#speechEnabled');
 await p.selectOption('#bubbleMode','attempt');await p.click('#closeParent');await p.click('#bubBtn');await p.evaluate(()=>{window.__ttsDelay=1200;});
 for(let i=0;i<4;i++)await p.locator('[data-bubble]').first().dispatchEvent('pointerdown',{pointerType:'touch',button:0});await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__bubbles.state().microphone),'off');
 await p.waitForFunction(()=>window.__bubbles.state().microphone==='listening',null,{timeout:12000});
 await p.evaluate(()=>window.__bubbles.session.capture.context.suspend());await p.waitForFunction(()=>window.__bubbles.state().microphone==='off');assert(await p.evaluate(()=>window.__tracks.every(t=>t.readyState==='ended')));
 await p.click('#bubbleRetry');await p.waitForFunction(()=>window.__bubbles.state().microphone==='listening');
 await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});assert.equal(await p.evaluate(()=>window.__bubbles.state().paused),true);assert(await p.evaluate(()=>window.__tracks.every(t=>t.readyState==='ended')));
 await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});await p.click('#bubHome');
 const late=await p.evaluate(async()=>{const {AudioCapture}=await import('/js/audio-capture.js');const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async options=>{const stream=await original(options);await new Promise(r=>setTimeout(r,250));return stream;};const capture=new AudioCapture(),pending=capture.start(()=>{});await new Promise(r=>setTimeout(r,40));capture.stop();await pending;navigator.mediaDevices.getUserMedia=original;return window.__tracks.every(t=>t.readyState==='ended');});assert(late);
 await parent();await p.evaluate(()=>navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied','NotAllowedError')});await p.click('#speechMicTest');await p.waitForFunction(()=>document.getElementById('speechDiagnostics').textContent.includes('не разрешён'));assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');await p.click('#closeParent');
 await p.evaluate(async()=>{const r=await navigator.serviceWorker.ready;while(r.active.state!=='activated')await new Promise(resolve=>setTimeout(resolve,30));});
 await context.setOffline(true);await p.reload();await parent();assert((await p.locator('#speechPackStatus').textContent()).includes('Готово'));
 await p.selectOption('#bubbleMode','touch');await p.click('#closeParent');await p.click('#bubBtn');await p.waitForFunction(()=>window.__bubbles.state().renderer==='webgl');assert.equal(await p.locator('[data-bubble]').count(),4);
 await p.click('#bubHome');assert.deepEqual(errors,[]);assert.deepEqual(uploads,[]);console.log('PASS: echo gate, noise fixture, microphone denial/cleanup, offline module retention, no uploads');console.log('Screenshots:',out);await browser.close();
})().catch(async error=>{console.error(error);await browser?.close();process.exit(1)});
