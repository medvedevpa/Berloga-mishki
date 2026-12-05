// Isolated HTTP origin, real browser hashing and CacheStorage; no family profile is touched.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const crypto=require('node:crypto');

async function main(){
 const bytes=Buffer.alloc(384*1024,43), shared=Buffer.from('shared passengers');
 const fake=Buffer.alloc(bytes.length,42),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
 const sky={path:'optional/transport/sky.webp',bytes:bytes.length,sha256:hash(bytes)};
 const manifest={
  airport:[{path:'optional/airport/test.glb',bytes:bytes.length,sha256:hash(bytes)},
           {path:'optional/house/guests.glb',bytes:shared.length,sha256:hash(shared)}, sky],
  railway:[{path:'optional/railway/test.glb',bytes:bytes.length,sha256:hash(bytes)},
           {path:'optional/house/guests.glb',bytes:shared.length,sha256:hash(shared)}, sky],
  house:[{path:'optional/house/room.glb',bytes:bytes.length,sha256:hash(bytes)},
         {path:'optional/house/guests.glb',bytes:shared.length,sha256:hash(shared)}]
 };
 const hits={};let damaged=true;
 const server=http.createServer((req,res)=>{
  const key=req.url;hits[key]=(hits[key]||0)+1;
  if(key==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>Pack QA</title>');
  if(key==='/js/resources.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(fs.readFileSync(path.join(__dirname,'../js/resources.js')));
  if(key==='/js/resource-manifest.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end('export const RESOURCE_PACKS='+JSON.stringify(manifest));
  if(!key.startsWith('/optional/'))return res.writeHead(404).end();
  const data=key.endsWith('/guests.glb')?shared:key.includes('/airport/')&&damaged?fake:bytes;
  res.writeHead(200,{'Content-Type':'model/gltf-binary','Content-Length':data.byteLength});
  res.end(data);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const p=await browser.newPage();await p.goto('http://localhost:'+server.address().port);
  const damagedResult=await p.evaluate(async()=>{
   window.packs=await import('./js/resources.js');
   try{await packs.installPack('airport');}catch(e){return {error:e.name,bytes:(await packs.packStatus('airport')).bytes};}
  });
  assert.equal(damagedResult?.bytes,0,'same-size corrupted network file must fail integrity');
  damaged=false;
  await p.evaluate(async()=>{
   const cache=await caches.open(packs.OPTIONAL_CACHE);
   await cache.put('optional/airport/test.glb',new Response('damaged legacy cached bytes'));
   await cache.put('optional/house/guests.glb',new Response('shared passengers'));
   await Promise.all([packs.installPack('airport'),packs.installPack('railway')]);
  });
  assert.equal(hits['/optional/house/guests.glb']||0,0,'valid old bytes verified offline');
  assert.equal(hits['/optional/airport/test.glb'],2,'bad old bytes replaced with verified network asset');
  const retained=await p.evaluate(async()=>{
   await packs.installPack('house');
   await packs.removePack('house');await packs.removePack('airport');
   const cache=await caches.open(packs.OPTIONAL_CACHE);
   const keys=(await cache.keys()).map(r=>new URL(r.url).pathname).sort();
   return {keys,complete:(await packs.packStatus('railway')).complete,
     header:(await cache.match('optional/house/guests.glb')).headers.get('X-Matvey-Verified')};
  });
  assert.deepEqual(retained.keys,['/optional/house/guests.glb','/optional/railway/test.glb','/optional/transport/sky.webp']);
  assert(retained.complete);assert.equal(retained.header,hash(shared));
  const cancelled=await p.evaluate(async()=>{
   const ac=new AbortController();let error;
   try{await packs.installPack('airport',{signal:ac.signal,onProgress:()=>ac.abort()});}
   catch(e){error=e.name;}
   return {error,bytes:(await packs.packStatus('airport')).bytes};
  });
  assert.equal(cancelled.error,'AbortError');assert.equal(cancelled.bytes,shared.length+sky.bytes);
  await p.evaluate(async()=>{await packs.installPack('airport');await packs.removePack('railway');});
  assert.equal(await p.evaluate(async()=>(await packs.packStatus('airport')).complete),true);
  await p.evaluate(()=>packs.removePack('airport'));
  assert.equal(await p.evaluate(async()=>!!(await (await caches.open(packs.OPTIONAL_CACHE)).match('optional/transport/sky.webp'))),false);
  assert.equal(hits['/optional/transport/sky.webp'],1,'the second world reused the same sky');
  console.log('PASS native SHA-256 on damaged network data, verify local old bytes, recover corrupt old file, cancel mid-file + retry, concurrent install, retain shared guests.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
// With the actual V21 shell and generated manifest, send one damaged GLB of legal
// length from a temporary HTTP server. Only the test response changes.
async function production() {
 const root=path.resolve(__dirname,'..'), target='/optional/airport/airport-v21.glb';
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.glb':'model/gltf-binary'};
 const counts=new Map();
 let corrupt=true;
 const server=http.createServer((req,res)=>{
  let name=new URL(req.url,'http://localhost').pathname;if(name==='/')name='/index.html';
  const file=path.resolve(root,'.'+name);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  counts.set(name,(counts.get(name)||0)+1);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':fs.statSync(file).size,'Cache-Control':'no-store'});
  if(corrupt&&name===target){
   const changed=fs.readFileSync(file);changed[0]^=0xff;res.end(changed);
  }else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const p=await browser.newPage();
  await p.goto('http://localhost:'+server.address().port+'/release-v21.html');
  await p.waitForFunction(()=>navigator.serviceWorker.controller&&window.__bubbles);
  const rejected=await p.evaluate(async()=>{
   window.packs=await import('./js/resources.js');
   try{await packs.installPack('airport');return null;}
   catch(e){return {name:e.name,bytes:(await packs.packStatus('airport')).bytes};}
  });
  assert(rejected&&rejected.bytes===0,'the active production service worker rejected corrupted GLB bytes');
  corrupt=false;
  const actual=await p.evaluate(async()=>{
   await Promise.all([packs.installPack('airport'),packs.installPack('railway')]);
   const files=[...new Map([...packs.RESOURCE_PACKS.airport,...packs.RESOURCE_PACKS.railway].map(f=>[f.path,f])).values()];
   const cache=await caches.open(packs.OPTIONAL_CACHE);
   const checked=[];
   for(const f of files){
    const response=await cache.match(packs.resourceURL(f.path));
    if(!response)throw Error('Missing '+f.path);
    const bytes=await response.arrayBuffer();
    const hex=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
    if(bytes.byteLength!==f.bytes||hex!==f.sha256||response.headers.get('X-Matvey-Verified')!==hex)throw Error('Invalid cached '+f.path);
    checked.push(f.path);
   }
   return checked;
  });
  assert(actual.includes(target.slice(1)));assert.equal(counts.get(target),2);
  assert.equal(counts.get('/optional/house/guests-v20.glb'),1);
  assert(actual.includes('optional/transport/alpine-sky-v21.webp'),'final generated manifest includes the shared landscape');
  assert.equal(counts.get('/optional/transport/alpine-sky-v21.webp'),1);
  console.log('PASS actual release shell + service worker: one corrupted production GLB rejected; every transport file cached with its expected SHA-256 and size; shared guests and panorama fetched once.');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
(async()=>{await main();await production();})().catch(error=>{console.error(error);process.exitCode=1;});
