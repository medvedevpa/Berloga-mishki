const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const repo = path.resolve(__dirname, '..');
const baseline = '5740a2335d8f24e0455e620f6ab2824bda1579fc';
const mime = {
  '.html':'text/html', '.js':'text/javascript', '.css':'text/css',
  '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.wasm':'application/wasm', '.png':'image/png', '.webp':'image/webp',
  '.svg':'image/svg+xml', '.glb':'model/gltf-binary'
};

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'matvey-upgrade-v20-'));
  let current = temp;
  // Switch the served static release in place so storage, origin and active worker survive.
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const filename = path.resolve(current, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!filename.startsWith(current + path.sep) || !fs.existsSync(filename) || !fs.statSync(filename).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': mime[path.extname(filename)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filename).pipe(response);
  });
  let browser;
  try {
    const archive = path.join(temp, 'baseline.tar');
    execFileSync('git', ['archive','--format=tar','--output='+archive,baseline], {cwd:repo});
    execFileSync('tar', ['-xf',archive,'-C',temp]);
    fs.unlinkSync(archive);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://localhost:' + server.address().port;
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args:['--no-sandbox']});
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin);
    await page.waitForFunction(async()=>{const r=await navigator.serviceWorker.getRegistration();return r?.active?.state==='activated';});
    await page.reload();
    await page.waitForFunction(() => window.__matveyVoice && navigator.serviceWorker.controller);
    assert.equal(await page.locator('script[src*="release/v19/"]').count(), 1);
    await page.evaluate(async () => {
      const state = window.__sp.S();
      state.stars = 23;
      state.reviewCards = {cow:{status:'ok', note:'synthetic QA note'}};
      window.__speechProfile.write({level:4, shopMode:'attempt', shopLight:true, shopToys:['train','plane']});
      const db=await new Promise(resolve=>{const r=indexedDB.open('speechplay-voice',1);r.onsuccess=()=>resolve(r.result)});
      await new Promise(resolve=>{const tx=db.transaction('clips','readwrite');tx.objectStore('clips').put(new Blob(['synthetic old bytes'],{type:'audio/wav'}),'ещё');tx.oncomplete=resolve;});db.close();
      const {installPack} = await import('./js/resources.js');
      await installPack('shop');
    });
    const packBefore = await page.evaluate(async () => {
      const cache = await caches.open('matvey-optional-v1');
      return Promise.all((await cache.keys()).map(async key => [key.url,(await cache.match(key)).headers.get('X-Matvey-Verified')]));
    });
    assert(packBefore.length >= 4);
    current = repo;
    await page.goto(origin + '/release-v20.html');
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update().then(() => null));
    await page.waitForFunction(async () => {
      const controller = navigator.serviceWorker.controller;
      if (!controller) return false;
      const version = await new Promise(resolve => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => { channel.port1.close(); resolve(''); }, 500);
        channel.port1.onmessage = event => {
          clearTimeout(timer);
          channel.port1.close();
          resolve(event.data);
        };
        controller.postMessage({type:'MATVEY_VERSION'}, [channel.port2]);
      });
      const registration=await navigator.serviceWorker.getRegistration();
      const cache=await caches.open('matvey-v20-house-1'),shell=await cache.match(new URL('/',location.href));
      return version === 'matvey-v20-house-1' && registration.active.state==='activated' && !!shell && (await shell.text()).includes('js/release/v20/') && !(await caches.keys()).includes('matvey-v19-shop-2');
    }, null, {timeout:120000});
    await page.context().setOffline(true);
    await page.goto(origin + '/');
    await page.evaluate(() => window.__matveyVoice.ready);
    assert.equal(await page.locator('script[src*="release/v20/"]').count(), 1);
    const saved = await page.evaluate(async () => {
      const clip=await new Promise(resolve=>{const r=indexedDB.open('speechplay-voice',1);r.onsuccess=()=>{const db=r.result,q=db.transaction('clips').objectStore('clips').get('ещё');q.onsuccess=async()=>{const value=await q.result.text();db.close();resolve(value);};};});
      const p = window.__speechProfile.read();
      const cache = await caches.open('matvey-optional-v1');
      const hashes = await Promise.all((await cache.keys()).map(async key => [key.url,(await cache.match(key)).headers.get('X-Matvey-Verified')]));
      return {
        stars:window.__sp.S().stars, note:window.__matveyReview.get().cow.note,
        level:p.level, shopMode:p.shopMode, shopLight:p.shopLight, shopToys:p.shopToys,
        clip,
        kind:window.__matveyVoice.plan('ЕЩЁ!')[0].kind, hashes
      };
    });
    assert.deepEqual(saved, {
      stars:23, note:'synthetic QA note', level:4, shopMode:'attempt', shopLight:true,
      shopToys:['train','plane'], clip:'synthetic old bytes', kind:'clip', hashes:packBefore
    });
    assert.deepEqual(errors, []);
    console.log('PASS real V19.0.1 -> V20 worker activation, offline home, old verified shop pack, parent clip bytes, stars, notes and profile');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    fs.rmSync(temp, {recursive:true,force:true});
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
