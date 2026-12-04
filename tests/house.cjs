const assert=require('node:assert/strict');
const {launch,pageFor,state,stage,action,hit,wait3D}=require('./house-browser.cjs');
async function main(){
 const b=await launch();try{
  const p=await pageFor(b),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.evaluate(()=>{window.__sp.S().voiceOn=false;window.__speechProfile.write({houseMode:'touch'});});
  await p.click('#visitBtn');await wait3D(p);
  for(const w of [320,390,430,768,1280]){await p.setViewportSize({width:w,height:900});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  await p.setViewportSize({width:390,height:900});
  await hit(p,'door',1100);await stage(p,'greet');
  await p.evaluate(()=>{for(let i=0;i<20;i++)window.__house.pick('guest');});await stage(p,'choose');
  const repetitions=await p.evaluate(async()=>{const bridge=window.MatveyGameBridge,original=bridge.say;let calls=0;bridge.say=(...args)=>{calls++;return original(...args);};try{for(let i=0;i<20;i++)window.__house.pick('guest');await Promise.resolve();return calls;}finally{bridge.say=original;}});assert(repetitions<=1,'twenty character taps share the active utterance');
  await action(p,'ball');await stage(p,'farewell');await action(p,'bye');await stage(p,'done');
  await p.waitForTimeout(3300);assert.equal((await state(p)).stage,'done');
  await action(p,'next');await stage(p,'knock');assert.equal((await state(p)).guest,'fox');
  for(const [id,toy]of [['fox','bus'],['duck','block']]){
   assert.equal((await state(p)).guest,id);await action(p,'open');await stage(p,'greet');await action(p,'hello');
   await stage(p,'choose');await action(p,toy);await stage(p,'farewell');await action(p,'bye');await stage(p,'done');
   if(id==='fox'){await action(p,'next');await stage(p,'knock');}
  }
  await p.click('#houseSwitch');await stage(p,'contacts');assert.equal(await p.locator('#houseView canvas').count(),1);
  for(const id of ['bunny','fox','duck']){
   await action(p,id);await stage(p,'hello');assert.equal((await state(p)).guest,id);
   await action(p,'hello');await stage(p,'talk');await action(p,'again');await stage(p,'talk');
   await p.click('#houseEnd');await stage(p,'ended');await p.waitForTimeout(3200);assert.equal((await state(p)).stage,'ended');
   await action(p,'next');await stage(p,'contacts');
  }
  await action(p,'incoming');await stage(p,'incoming');await p.waitForTimeout(2000);assert.equal((await state(p)).stage,'incoming');
  await action(p,'answer');await stage(p,'hello');await p.click('#houseEnd');await stage(p,'ended');
  await p.click('#housePause');assert((await state(p)).paused);await p.click('#housePause');assert(!(await state(p)).paused);
  // Real WebGL context loss retains child controls and finishes the current game.
  await p.evaluate(()=>document.querySelector('#houseView canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.waitForFunction(()=>!window.__house.state().webgl);assert.equal(await p.locator('#houseFlat:visible').count(),1);
  await p.click('#houseHome');assert.equal(await p.locator('#houseView canvas').count(),0);
  assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');assert(await p.evaluate(()=>window.__bubbles.session.engine.model===null));
  const levels=await p.evaluate(()=>{const texts=[];for(let i=1;i<=6;i++){window.__speechProfile.write({level:i,skills:{}});texts.push(window.MatveyGameBridge.model('house.greet',{guest:'Зайчик'}));}return texts;});assert.equal(new Set(levels).size,6);
  // Parent subset, fallback, muting, exported profile validation and short interruptions.
  await p.evaluate(()=>window.__speechProfile.write({houseGuests:['duck'],houseLight:true,houseMode:'attempt',houseMuted:['привет']}));
  await p.click('#visitBtn');await stage(p,'knock');assert.deepEqual((await state(p)).guests,['duck']);await action(p,'open');assert.equal((await state(p)).stage,'knock');assert.equal((await state(p)).pendingAction,'open');
  await p.click('#houseHelp');await stage(p,'greet');await p.click('#houseHome');
  await p.evaluate(async()=>{const {installPack}=await import('./js/resources.js');await installPack('house');window.__speechProfile.write({houseLight:false,houseMode:'touch'});});
  await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await p.context().setOffline(true);await p.reload();await p.click('#visitBtn');await wait3D(p);await p.click('#houseHome');
  await p.click('#phoneBtn');await wait3D(p);await action(p,'duck');await stage(p,'hello');await p.click('#houseHome');await p.context().setOffline(false);
  for(const id of ['shopBtn','busBtn','visitBtn','phoneBtn']){
   await p.click('#'+id);await p.waitForFunction(()=>document.querySelectorAll('canvas').length>0);await p.waitForTimeout(400);
   const home=id==='shopBtn'?'shopHome':id==='busBtn'?'busHome':'houseHome';await p.click('#'+home);
   assert.equal(await p.locator('#houseView canvas,#shopView canvas,#busCanvas canvas').count(),0);
  }
  assert.deepEqual(errors,[]);console.log('PASS V20 all guests, door, toys, outgoing/incoming, 20 taps, long touch, widths, six levels, attempt fallback, offline, shared scenes and context loss');
 }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
