const assert=require('node:assert/strict');
const {launch,pageFor,stage,action}=require('./house-browser.cjs');
async function main(){
 const b=await launch('synthetic-house-open.wav');try{
  const p=await pageFor(b,{permissions:['microphone']});
  await p.evaluate(async()=>{window.__sp.S().voiceOn=false;const{installPack}=await import('./js/resources.js');await installPack('speech');window.__speechProfile.write({houseMode:'command',houseLight:true});});
  await p.click('#visitBtn');
  async function realResponse(expected){
   for(let n=0;n<5;n++){
    try{await p.waitForFunction(expected=>window.__house.state().stage===expected,expected,{timeout:8500});return;}catch{}
    if(await p.locator('#houseRetry:visible').count())await p.click('#houseRetry');
   }
   assert.fail('Real microphone did not reach '+expected+'; '+JSON.stringify(await p.evaluate(()=>window.__house.state())));
  }
  await realResponse('greet');
  assert(await p.evaluate(()=>window.__bubbles.session.metrics.commands>=1));
  await p.evaluate(()=>{window.__v20Model=window.__bubbles.session.engine.model;window.__v20Session=window.__bubbles.session;});
  // A correct door command is unrelated to the greeting and cannot invite the guest.
  await p.waitForTimeout(2600);assert.equal(await p.evaluate(()=>window.__house.state().stage),'greet');
  assert(await p.evaluate(()=>window.__v20Model===window.__bubbles.session.engine.model));
  await p.click('#houseSwitch');assert(await p.evaluate(()=>window.__v20Model===window.__bubbles.session.engine.model&&window.__v20Session===window.__bubbles.session));
  await p.click('#housePause');assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');
  await p.click('#houseHome');assert(await p.evaluate(()=>window.__bubbles.session.engine.model===null));
  await p.evaluate(()=>window.__speechProfile.write({houseMode:'attempt',houseLight:true}));
  await p.click('#visitBtn');await action(p,'open');await realResponse('greet');
  assert(await p.evaluate(()=>window.__bubbles.session.engine.model===null));
  assert(await p.evaluate(()=>window.__bubbles.session.metrics.attempts>=1));
  const cdp=await p.context().newCDPSession(p);await cdp.send('Page.setWebLifecycleState',{state:'frozen'});await cdp.send('Page.setWebLifecycleState',{state:'active'});
  await p.click('#houseHome');assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');
  assert(await p.evaluate(()=>window.__v20Session===window.__bubbles.session));
  console.log('PASS actual fake-device audio → AudioWorklet → VAD → Vosk door command, wrong-state rejection, single session, attempt without model, pause/exit cleanup');
 }finally{await b.close();}
 // Independent phone fixture traverses the same real microphone input.
 const phone=await launch('synthetic-house-allo.wav');try{
  const p=await pageFor(phone,{permissions:['microphone']});await p.evaluate(async()=>{window.__sp.S().voiceOn=false;const{installPack}=await import('./js/resources.js');await installPack('speech');window.__speechProfile.write({houseMode:'command',houseLight:true});});
  await p.click('#phoneBtn');await action(p,'bunny');
  for(let n=0;n<5;n++){try{await stage(p,'talk');break;}catch(e){if(n===4)throw e;await p.click('#houseRetry');}}
  assert.equal(await p.evaluate(()=>window.__house.state().stage),'talk');
  // Protocol simulation of backgrounding. Physical browser/app interruption is a separate device check.
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
  assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');
  assert(await p.evaluate(()=>window.__bubbles.session.engine.model===null&&window.__house.state().paused));
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await p.click('#houseHome');
  assert.equal(await p.evaluate(()=>window.__bubbles.session.capture.state),'off');console.log('PASS actual phone «алло» response, simulated visibility interruption, microphone/model cleanup');
 }finally{await phone.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
