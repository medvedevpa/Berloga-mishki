// Record the production app. All poses and camera positions come from the running route.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {launch, release, ready, stage, button} = require('./transport-browser.cjs');

const out = process.env.MATVEY_SHOTS || path.resolve(__dirname,'../docs/screenshots');
const covers = path.resolve(__dirname,'../assets');
const route = process.argv[2];
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));

async function capture() {
  const browser = await launch();
  fs.mkdirSync(out,{recursive:true});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    // Under software WebGL a CDP screenshot can take longer than a whole scene.
    // Install the browser clock before startup so the live production RAF and
    // stage timers can later be stepped together for individual film frames.
    if(route!=='high')await page.clock.install({time:new Date()});
    await page.goto(route==='high'?release:release+'#'+(route==='railway'?'railway':'airport'));
    const cdp = await page.context().newCDPSession(page);
    const shot = async (name, cover) => {
      assert(await page.evaluate(()=>window.__transport.state().webgl),'3D scene present');
      const file=path.join(out,'v21-'+name+'.jpg');
      const image=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true});
      fs.writeFileSync(file,Buffer.from(image.data,'base64'));
      if(cover){
        // Crop the actual game viewport for the catalogue and the illustrated fallback.
        const rect=await page.locator('#transportView').boundingBox();
        execFileSync('python3',['-c',[
          'import json, sys',
          'from PIL import Image',
          'r=json.loads(sys.argv[3]); im=Image.open(sys.argv[1]);',
          'crop=im.crop(tuple(round(n) for n in (r["x"],r["y"],r["x"]+r["width"],r["y"]+r["height"])));',
          'crop.thumbnail((1000,640),Image.Resampling.LANCZOS); crop.save(sys.argv[2],quality=90,method=5)'
        ].join('\n'),file,path.join(covers,cover+'-cover-v21.webp'),JSON.stringify(rect)]);
      }
      console.log(name);
    };
    const resize=async(width,height)=>{await page.setViewportSize({width,height});await delay(800);};
    const play=async(id,next)=>{await button(page,id).click();await stage(page,next);};
    if(route==='high'){
      await page.waitForFunction(()=>window.__speechProfile&&window.__sp);
      await resize(1280,800);
      await page.locator('#transportQuality').selectOption('high',{force:true});
      assert.equal(await page.evaluate(()=>window.__speechProfile.read().transportQuality),'high');
      for(const game of ['airport','railway']){
        if(game==='airport')await page.locator('#airportBtn').click();
        else await page.locator('#transportSwitch').click();
        await stage(page,game==='airport'?'baggage':'wagons');
        await ready(page);
        await page.waitForFunction(()=>{
          const view=window.__transport.metrics();
          return view.quality==='high' && view.frame>=3;
        },null,{timeout:75000});
        await shot(game+'-high-1280',game);
      }
      return;
    }
    await ready(page);
    console.log('Build',await page.locator('script[src*="/release/v"]').getAttribute('src'));
    await page.evaluate(()=>{window.__sp.S().voiceOn=false;});

    if(route!=='railway'){
      await delay(900);await shot('airport-390');
      await resize(1280,800);await shot('airport-1280');
      await play('load','door');await play('open','board');
      await resize(390,844);await shot('airport-gate-390');
      await play('board','boarding');await delay(1400);await shot('airport-boarding-390');
      await stage(page,'engine');await play('start','runway');
      await resize(1280,800);await play('fly','sky');await delay(1250);await shot('airport-flight-1280');
      if(route==='airport')return;
      await page.click('#transportSwitch');
    }
    await ready(page);await stage(page,'wagons');
    await resize(1280,800);await shot('railway-1280');
    await resize(390,844);await shot('railway-390');
    await play('coach','wagons');await play('freight','passengers');await delay(550);
    await shot('railway-platform-390');await play('board','platform');
    await resize(1280,800);await play('go','station');await play('board','crossing');
    const stopTime=await page.evaluate(()=>new Date(Date.now()+1000).toISOString());
    await page.clock.pauseAt(stopTime);
    await button(page,'go').evaluate(el=>el.click());
    const captured=new Set();
    let arrival=false;
    for(let elapsed=0;elapsed<10000;elapsed+=200){
      await page.clock.runFor(200);
      const sample=await page.evaluate(()=>({
        train:window.__transport.metrics().train,
        stage:window.__transport.state().stage
      }));
      const {landmark,head}=sample.train;
      const inFrame=(landmark==='bridge'&&head.x>=10)||(landmark==='tunnel'&&head.x>=18.6);
      if(inFrame&&!captured.has(landmark)){
        await shot('railway-'+landmark+'-1280');
        captured.add(landmark);
      }
      if(sample.stage==='done'&&!arrival){
        await page.clock.runFor(800);
        await shot('railway-arrival-1280');arrival=true;break;
      }
    }
    assert(captured.has('bridge')&&captured.has('tunnel')&&arrival,'complete railway photo sequence');
  } finally {await browser.close();}
}
capture().catch(error=>{console.error(error);process.exitCode=1;});
