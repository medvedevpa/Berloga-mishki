const fs=require('node:fs');
const {launch,pageFor,wait3D}=require('./house-browser.cjs');
async function main(){const b=await launch();try{
 const p=await pageFor(b),cdp=await b.newBrowserCDPSession();
 async function rss(){let total=0;for(const proc of (await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter(o=>o.type==='renderer')){try{total+=+fs.readFileSync('/proc/'+proc.id+'/status','utf8').match(/VmRSS:\s+(\d+)/)[1];}catch{}}return total;}
 const beforeKiB=await rss();await p.evaluate(()=>window.__sp.S().voiceOn=false);await p.click('#visitBtn');await wait3D(p);const sceneKiB=await rss();
 await p.evaluate(async()=>{const{installPack}=await import('./js/resources.js');await installPack('speech');await window.MatveyGameBridge.whenIdle();});
 let peakKiB=await rss(),done=false;const polling=(async()=>{while(!done){peakKiB=Math.max(peakKiB,await rss());await new Promise(r=>setTimeout(r,150));}})();
 const startup=await p.evaluate(async()=>{let ticks=0,maxGap=0,last=performance.now(),start=last;const timer=setInterval(()=>{ticks++;const now=performance.now();maxGap=Math.max(maxGap,now-last);last=now;},20);await window.__bubbles.session.engine.load();clearInterval(timer);return{ms:performance.now()-start,ticks,maxGap};});
 const asrKiB=await rss();done=true;await polling;await p.click('#houseSwitch');await p.waitForTimeout(400);const phoneKiB=await rss();
 await p.click('#houseHome');await p.waitForTimeout(700);const exitKiB=await rss();
 const result={environment:'Linux Chromium software WebGL, 390x844 reduced motion. RSS sum of all renderer processes of this test browser, including page, model download/extraction and shared Worker startup. No microphone and no physical device. Sample interval 150 ms. Values are sampled process memory, not pure model memory or guaranteed peak.',beforeKiB,sceneKiB,asrKiB,peakKiB,phoneKiB,exitKiB,startup,workerReleased:await p.evaluate(()=>window.__bubbles.session.engine.model===null)};
 fs.mkdirSync('docs/benchmarks',{recursive:true});fs.writeFileSync('docs/benchmarks/v20-house-linux.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
 }finally{await b.close();}}
main().catch(e=>{console.error(e);process.exitCode=1});
