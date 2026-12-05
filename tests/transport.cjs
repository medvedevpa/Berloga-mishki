const assert = require('node:assert/strict');
const {launch, release, pageFor, state, stage, ready, button, click, point, drag} = require('./transport-browser.cjs');

async function childTurn(page, action, moving, next) {
  await click(page,action,moving);
  await stage(page,next);
  assert((await state(page)).actions.length,'a child action is available at '+next);
}

async function fit(page) {
  for(const width of [320,390,430,768,1280]){
    await page.setViewportSize({width,height:width===1280?800:844});
    await page.waitForFunction(width=>document.documentElement.clientWidth===width,width);
    const layout=await page.evaluate(()=>{
      const boxes=['transportView','transportHome','transportPause','transportActions']
        .map(id=>document.getElementById(id).getBoundingClientRect());
      return {overflow:document.documentElement.scrollWidth>innerWidth,
        usable:boxes.every(b=>b.width>0&&b.height>0&&b.left>=-1&&b.right<=innerWidth+1)};
    });
    assert.deepEqual(layout,{overflow:false,usable:true},'viewport '+width);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(450);
}

async function hold(page,id) {
  const p=await point(page,id);
  await page.mouse.move(p.x,p.y);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
}

async function repeatAction(page,id) {
  await button(page,id).evaluate(el=>{
    for(let i=0;i<20;i++){
      const event=new PointerEvent('pointerdown',{button:0,bubbles:true,pointerType:'touch',isPrimary:true,pointerId:i+1});
      el.dispatchEvent(event);
      el.dispatchEvent(new PointerEvent('pointerup',{button:0,bubbles:true,pointerType:'touch',isPrimary:true,pointerId:i+1}));
      el.click();
    }
  });
}

async function tripAirport(page) {
  await stage(page,'baggage');await ready(page);await fit(page);
  const utterances=await page.evaluate(async()=>{
    await window.MatveyGameBridge.whenIdle();
    const bridge=window.MatveyGameBridge, original=bridge.say;
    const calls=[];
    bridge.say=(...args)=>{calls.push(args[0]);return original(...args);};
    try{
      // Resuming starts exactly one prompt; rapid replays must join that real promise.
      window.__transport.pause();window.__transport.resume();
      for(let i=0;i<20;i++)document.getElementById('transportReplay').click();
      await bridge.whenIdle();
      return calls;
    }finally{bridge.say=original;}
  });
  assert.equal(utterances.length,1,'twenty replay requests produced one utterance');
  const p=await page.locator('#transportView').boundingBox();
  await drag(page,'load',{x:p.x+3,y:p.y+3});
  assert.equal((await state(page)).stage,'baggage','wrong drop left the suitcase available');
  await drag(page,'load',await point(page,'drop'));
  await stage(page,'loadingBag');await stage(page,'door');
  await hold(page,'open');await stage(page,'opening');await stage(page,'board');
  await page.waitForFunction(()=>Math.abs(window.__transport.metrics().aircraft.doorAngle)>1.4);
  const opened=await page.evaluate(()=>window.__transport.metrics().aircraft);
  assert.equal(opened.visiblePassengers,2);assert.equal(opened.suitcaseVisible,false);
  await repeatAction(page,'board');await stage(page,'boarding');await stage(page,'engine');
  await childTurn(page,'start','starting','runway');
  // Activate the two actual DOM buttons in one browser task. On a busy software GPU
  // Playwright's scroll/stability waits between separate clicks can outlast the takeoff.
  const frozen=await button(page,'fly').evaluate(fly=>{
    fly.click();
    document.getElementById('transportPause').click();
    return window.__transport.state();
  });
  assert.equal(frozen.stage,'takingOff');
  assert(frozen.paused&&frozen.duration>0,'in-flight pause accepted');
  await page.waitForTimeout(frozen.duration+200);
  const stopped=await state(page);
  assert(stopped.paused&&stopped.stage==='takingOff','the flight stayed paused past its original arrival time');
  await page.click('#transportPause');await stage(page,'sky');
  await page.waitForFunction(()=>{const a=window.__transport.metrics().aircraft;return a.height>6&&!a.gearDown;});
  const sky=await page.evaluate(()=>window.__transport.metrics().aircraft);
  assert.equal(sky.visiblePassengers,0);assert(sky.fanAngle!==opened.fanAngle);
  await childTurn(page,'land','landing','arrival');
  await page.waitForFunction(()=>{const a=window.__transport.metrics().aircraft;return a.height<.05&&a.gearDown;});
  await childTurn(page,'exit','exiting','done');
  await page.waitForFunction(()=>window.__transport.metrics().aircraft.visiblePassengers===2);
  await page.waitForTimeout(3200);
  assert.equal((await state(page)).stage,'done');await click(page,'again','baggage');
  console.log('PASS airport full route, 5 sizes, invalid/valid suitcase drag, held door, 20 taps, pause and manual repeat');
}

async function tripRailway(page) {
  await stage(page,'wagons');await ready(page);await fit(page);
  const p=await page.locator('#transportView').boundingBox();
  const socket=await point(page,'drop');
  await drag(page,'freight',{x:p.x+4,y:p.y+3});
  assert.deepEqual((await state(page)).wagons,[],'off-target wagon returns to siding');
  const afterReturn=await point(page,'drop');
  assert(Math.hypot(socket.x-afterReturn.x,socket.y-afterReturn.y)<5,'dragging a wagon keeps its coupling target in place');
  await drag(page,'freight',afterReturn);await stage(page,'coupling');await stage(page,'wagons');
  assert.deepEqual((await state(page)).wagons,['freight']);
  assert(!(await button(page,'freight').count()));
  await hold(page,'coach');await stage(page,'coupling');await stage(page,'passengers');
  assert.deepEqual((await state(page)).wagons,['freight','coach']);
  await childTurn(page,'board','boarding','platform');
  await childTurn(page,'go','travelling','station');
  await childTurn(page,'board','collecting','crossing');
  await click(page,'go','crossingRoute');
  const positions=[];
  for(const landmark of ['bridge','tunnel']){
    const hit=await page.waitForFunction(name=>{
      const train=window.__transport.metrics().train;
      return train.landmark===name ? train : false;
    },landmark,{polling:90,timeout:12000});
    const train=await hit.jsonValue();
    positions.push(train.head.x);
    assert.deepEqual(train.vehicles.map(v=>v.id),['engine','freight','coach']);
    assert(train.railError<.1,'wheelbase follows swept centreline');
    for(let i=1;i<train.vehicles.length;i++){
      const a=train.vehicles[i-1],b=train.vehicles[i];
      assert(a.distance-b.distance>3.35 && a.distance-b.distance<4.1);
      assert(Math.hypot(a.x-b.x,a.z-b.z)>3.2,'two carriages overlap');
    }
  }
  assert(positions[1]>positions[0]);await stage(page,'done');
  await page.waitForTimeout(3200);assert.equal((await state(page)).stage,'done');
  await click(page,'again','wagons');assert.deepEqual((await state(page)).wagons,[]);
  console.log('PASS railway full route, wagon drag rejection and snap, reversed consist, boarding, intermediate stop, final crossing, explicit repeat');
}

async function main() {
  const browser=await launch();
  try {
    const page=await pageFor(browser,'airport');
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const baseline=await page.evaluate(()=>{
      window.__sp.S().voiceOn=false;
      window.__v21Identity=window.__bubbles.session;
      return {stars:window.__sp.S().stars,observations:JSON.stringify(window.__speechProfile.read().observations)};
    });
    await tripAirport(page);
    await page.click('#transportSwitch');await tripRailway(page);
    assert.equal(await page.locator('#transportView canvas').count(),1);
    await page.evaluate(()=>document.querySelector('#transportView canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await page.waitForFunction(()=>!window.__transport.state().webgl);
    await click(page,'coach','coupling');await stage(page,'wagons');
    await click(page,'freight','coupling');await stage(page,'passengers');
    await page.click('#transportHome');
    assert.equal(await page.locator('#transportView canvas').count(),0);
    const current=await page.evaluate(()=>({stars:window.__sp.S().stars,observations:JSON.stringify(window.__speechProfile.read().observations)}));
    assert.deepEqual(current,baseline,'no automatic speech achievements');
    const settings=await page.evaluate(async()=>{
      const {TRANSPORT_PHRASES, TRANSPORT_MODELS}=await import('./js/transport-data.js');
      const {buildVoiceCatalogue}=await import('./js/voice-data.js');
      const {normalizePhrase}=await import('./js/local-voice.js');
      const keys=new Set(buildVoiceCatalogue({custom:()=>[],missing:()=>[],keys:window.__matveyVoice.keys}).map(x=>x.k));
      const words=[];
      for(let i=1;i<=6;i++){
        window.__speechProfile.write({level:i,skills:{}});
        words.push(window.MatveyGameBridge.model('transport.fly',{game:'airport'}));
      }
      return {levels:words,allModels:Object.values(TRANSPORT_MODELS).every(v=>v.length===6),missing:TRANSPORT_PHRASES.filter(s=>!keys.has(normalizePhrase(s)))};
    });
    assert.equal(new Set(settings.levels).size,6);assert(settings.allModels);assert.deepEqual(settings.missing,[]);
    await page.evaluate(()=>window.__speechProfile.write({transportQuality:'light',transportMode:'attempt',transportScenarios:['railway']}));
    assert(await page.locator('#airportBtn').isHidden());
    await page.goto(release+'#airport');await page.waitForFunction(()=>window.__sp&&document.getElementById('home').hidden===false);
    await page.click('#railwayBtn');await ready(page);
    assert.equal((await page.evaluate(()=>window.__transport.metrics())).quality,'light');
    await click(page,'coach');assert.equal((await state(page)).pendingAction,'coach');
    assert.equal((await state(page)).stage,'wagons');
    await page.click('#transportHelp');await stage(page,'coupling');await stage(page,'wagons');
    await page.click('#transportHome');
    const pack=await page.evaluate(async()=>{
      window.__speechProfile.write({transportMode:'touch',transportScenarios:['airport','railway'],transportQuality:'high'});
      const {installPack,removePack,packStatus}=await import('./js/resources.js');
      await installPack('airport');await installPack('railway');
      await removePack('airport');
      const retained=(await packStatus('railway')).complete;
      await installPack('airport');return retained;
    });
    assert(pack,'removing the airport retained the railway and shared guests');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.context().setOffline(true);
    for(const route of ['airport','railway']){
      await page.goto(release+'#'+route);await ready(page);
      assert.equal(await page.evaluate(()=>window.__transport.metrics().quality),'high');
      await click(page,route==='airport'?'load':'coach',route==='airport'?'loadingBag':'coupling');
      await page.click('#transportHome');
    }
    await page.context().setOffline(false);
    await page.evaluate(()=>window.__v21Identity=window.__bubbles.session);
    const games=[['bubBtn','bubHome','bubScr'],['busBtn','busHome','busScr'],['shopBtn','shopHome','shopScr'],['visitBtn','houseHome','houseScr'],['phoneBtn','houseHome','houseScr'],['airportBtn','transportHome','transportScr'],['railwayBtn','transportHome','transportScr']];
    for(const [btn,home,scr] of games){
      await page.click('#'+btn);await page.locator('#'+scr).waitFor({state:'visible'});
      await page.click('#'+home);
      await page.waitForFunction(()=>!document.getElementById('home').hidden);
      assert.deepEqual(await page.evaluate(()=>({capture:window.__bubbles.session.capture.state,model:!!window.__bubbles.session.engine.model,same:window.__v21Identity===window.__bubbles.session,canvases:document.querySelectorAll('#transportView canvas,#houseView canvas,#shopView canvas,#busCanvas canvas').length})),{capture:'off',model:false,same:true,canvases:0});
    }
    assert.deepEqual(errors,[]);
    console.log('PASS transport high/balanced/light, fallback, six levels, studio coverage, parent restrictions, attempt/help, warm offline optional packs, clean exit and shared session across 7 voice games');
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
