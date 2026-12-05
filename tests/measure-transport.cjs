/* Run separately on an archived V20 server and on V21, with a fresh browser each time. */
const fs = require('node:fs');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

const game = process.argv[2] || 'visit';
const output = process.argv[3];
const origin = (process.env.MATVEY_TEST_URL || 'http://localhost:8780').replace(/\/$/, '');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  try {
    const cdp = await browser.newBrowserCDPSession();
    const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce', deviceScaleFactor:1});
    page.setDefaultTimeout(60000);
    async function rendererRss() {
      const {processInfo} = await cdp.send('SystemInfo.getProcessInfo');
      let sum = 0;
      for (const {id,type} of processInfo) {
        if (type !== 'renderer') continue;
        try {sum += +fs.readFileSync('/proc/'+id+'/status','utf8').match(/VmRSS:\s+(\d+)/)[1];} catch {}
      }
      return sum;
    }
    async function measure(operation) {
      let count = 0, peakKiB = 0, running = true;
      await page.evaluate(() => {
        let count = 0, gapMs = 0, last = performance.now();
        const start = last, timer = setInterval(() => {
          const now = performance.now();
          count++; gapMs = Math.max(gapMs, now-last); last=now;
        },20);
        window.finishBenchTiming = () => {clearInterval(timer); return {
          elapsedMs:Math.round(performance.now()-start), ticks:count,
          maxUiGapMs:Math.round(Math.max(gapMs, performance.now()-last))
        };};
      });
      const polling = (async () => {
        do {peakKiB = Math.max(peakKiB,await rendererRss());count++;await wait(100);} while(running);
      })();
      let timer, endKiB;
      try {
        await operation();
        timer = await page.evaluate(() => window.finishBenchTiming());
        endKiB = await rendererRss();
      } finally {running = false; await polling;}
      return {...timer,endKiB,peakKiB:Math.max(peakKiB,endKiB),rssSamples:count};
    }
    await page.goto(origin+'/');
    await page.waitForFunction(()=>navigator.serviceWorker.controller && window.__bubbles?.session);
    await page.evaluate(()=>{window.__sp.S().voiceOn = false;});
    const build = await page.locator('script[src*="/release/v"]').getAttribute('src');
    const results = {
      game, build, browser:browser.version(), viewport:'390×844 @1, reduced motion',
      scope:'One cold Chromium profile, 100 ms samples of this browser’s renderer RSS in KiB. Excludes separate GPU process and OS disk cache. Pack download, first model load and warm reopen are timed separately. Native timer gaps indicate page responsiveness. No microphone or physical phone.',
      beforeKiB:await rendererRss()
    };
    const isHouse = game === 'visit';
    results.scene = await measure(async () => {
      await page.click('#'+(isHouse?'visit':game)+'Btn');
      await page.waitForFunction(house => {
        const state=(house?window.__house:window.__transport)?.state();
        return state?.loaded && state.webgl;
      },isHouse);
    });
    results.packInstall = await measure(async () => {
      await page.evaluate(async () => {
        const {installPack} = await import('./js/resources.js');
        await installPack('speech');
        await window.MatveyGameBridge.whenIdle();
      });
    });
    results.coldModel = await measure(()=>page.evaluate(()=>window.__bubbles.session.engine.load()));
    assert(await page.evaluate(()=>window.__bubbles.session.engine.model.ready));
    results.coldModel.engineMs = Math.round(await page.evaluate(()=>window.__bubbles.session.engine.startupMs));
    await page.evaluate(()=>window.__bubbles.session.stop(true));
    await wait(700);
    results.releasedKiB = await rendererRss();
    results.reopenModel = await measure(()=>page.evaluate(()=>window.__bubbles.session.engine.load()));
    await page.evaluate(()=>window.__bubbles.session.stop(true));
    if (!isHouse) {
      const diagnostics=()=>page.evaluate(()=>window.__transport.metrics?.()||window.__transport.state().graphics||null);
      const beginning=await diagnostics();const beginTime=Date.now();await wait(2700);const end=await diagnostics();
      if (beginning && end) {
        results.idle = {begin:beginning,end,...frameRate(beginning,end,Date.now()-beginTime)};
      }
      const moving=game==='airport'?['baggage','load','loadingBag']:['wagons','coach','coupling'];
      await page.waitForFunction(stage=>window.__transport.state().stage===stage,moving[0]);
      await page.evaluate(id=>window.__transport.pick(id),moving[1]);
      await page.waitForFunction(stage=>window.__transport.state().stage===stage,moving[2]);
      const first=await diagnostics(),start=Date.now();
      await page.waitForFunction(stage=>window.__transport.state().stage!==stage,moving[2]);
      const last=await diagnostics();
      if(first && last)results.animation={from:moving[2],begin:first,end:last,...frameRate(first,last,Date.now()-start)};
    }
    await page.click(isHouse?'#houseHome':'#transportHome');
    await wait(700);
    results.exitKiB=await rendererRss();
    results.cleanup=await page.evaluate(()=>({mic:window.__bubbles.session.capture.state,modelReleased:!window.__bubbles.session.engine.model,canvases:document.querySelectorAll('#houseView canvas,#transportView canvas').length}));
    assert(results.cleanup.modelReleased && results.cleanup.mic==='off' && results.cleanup.canvases===0);
    const json=JSON.stringify(results,null,2)+'\n';
    if(output)fs.writeFileSync(output,json);
    console.log(json);
  } finally {await browser.close();}
}
function frameRate(before,after,elapsedMs) {
  const frames=after.frame-before.frame;
  return {elapsedMs,renderedFrames:Number.isFinite(frames)?frames:null,renderFps:Number.isFinite(frames)?+(frames*1000/elapsedMs).toFixed(1):null};
}
main().catch(error=>{console.error(error);process.exitCode=1;});
