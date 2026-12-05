// v17: optional ASR and model packs are preserved separately from the core shell.
const CACHE='matvey-v21-transport-1';
const OPTIONAL='matvey-optional-v1';
const FILES=["./release-v21.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./css/stylesheet-v21-3fc1a1ed79.css", "./assets/airport-cover-v21.webp", "./assets/animal-bear.webp", "./assets/animal-chicken.webp", "./assets/animal-cow.webp", "./assets/animal-duck.webp", "./assets/animal-fox.webp", "./assets/animal-frog.webp", "./assets/animal-goose.webp", "./assets/animal-mushroom.webp", "./assets/animal-rabbit.webp", "./assets/animal-sheep.webp", "./assets/animal-tit.webp", "./assets/animal-wolf.webp", "./assets/bear-hero.webp", "./assets/bus-cover-v18.png", "./assets/forest-animals.svg", "./assets/forest-backdrop-v14.png", "./assets/forest-plants.svg", "./assets/guest-duck-v20.webp", "./assets/guest-fox-v20.webp", "./assets/guest-rabbit-v20.webp", "./assets/house-cover-v20.webp", "./assets/house-door-v20.webp", "./assets/house-phone-v20.webp", "./assets/matvey-canonical-bear.png", "./assets/plant-bear2.webp", "./assets/plant-bush.svg", "./assets/plant-daisy.svg", "./assets/plant-fox2.webp", "./assets/plant-grass.svg", "./assets/plant-mushroom2.svg", "./assets/plant-mushrooms.webp", "./assets/plant-rabbit2.webp", "./assets/plant-river.webp", "./assets/plant-strawberry.svg", "./assets/plant-tit2.webp", "./assets/plant-tree.svg", "./assets/railway-cover-v21.webp", "./assets/scene-4e8042a827.webp", "./assets/scene-8a4a915d6d.webp", "./assets/toy-ball-v19.svg", "./assets/toy-block-v19.svg", "./assets/toy-bus-v19.svg", "./assets/toy-car-v19.svg", "./assets/toy-plane-v19.svg", "./assets/toy-train-v19.svg", "./assets/transport-icons-v21.svg", "./assets/world-covers-v14.png", "./js/release/v21/chunk-AFQ5ADVP.js", "./js/release/v21/chunk-EZYOVB4V.js", "./js/release/v21/chunk-DXHAEHF6.js", "./js/release/v21/chunk-J2WW46B7.js", "./js/release/v21/chunk-2XADZNDR.js", "./js/release/v21/app-IXNICPW6.js", "./js/release/v21/chunk-LODV4AKW.js", "./js/release/v21/chunk-OK7LTSKC.js", "./js/release/v21/chunk-UM2UHX4O.js", "./js/release/v21/chunk-234DPLNW.js", "./js/release/v21/chunk-LREHAJBO.js", "./js/release/v21/chunk-EZIX3QWK.js", "./js/release/v21/chunk-SASTILMB.js", "./js/release/v21/chunk-XUX7CKSA.js", "./js/release/v21/chunk-EANORV3Y.js", "./js/release/v21/chunk-PDUFXLXE.js", "./js/release/v21/chunk-LPADQOKT.js", "./js/release/v21/chunk-2AW4SJC7.js", "./js/release/v21/chunk-X7CGJOEO.js", "./js/release/v21/chunk-42IXKAN7.js", "./js/release/v21/chunk-BUZRZFRX.js", "./js/release/v21/chunk-Z66PICOL.js", "./js/release/v21/chunk-RF3CEQ3K.js", "./js/release/v21/chunk-BWPWD35Y.js", "./js/speech-worklet-v17.js"];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async c=>{
 await c.addAll(FILES.map(file=>new Request(new URL(file,self.location.href),{cache:'reload'})));
 const path=FILES.find(file=>/^\.\/release-v\d+\.html$/.test(file));
 const shell=path&&await c.match(path);if(!shell)throw Error('Release shell missing');
 await c.put('./',shell.clone());await c.put('./index.html',shell.clone());
}).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('matvey-')&&k!==CACHE&&k!==OPTIONAL).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{if(event.data?.type==='MATVEY_VERSION')event.ports[0]?.postMessage(CACHE);});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const isPage=event.request.mode==='navigate';
  const cached=await cache.match(event.request,{ignoreSearch:event.request.mode!=='navigate'});
  if(isPage&&new URL(event.request.url).searchParams.has('update')){try{return await fetch(event.request,{cache:'no-store'});}catch(e){return cached||await cache.match('./index.html');}}
  if(cached)return cached;
  const optional=await caches.open(OPTIONAL),extra=await optional.match(event.request);if(extra)return extra;
  try{const response=await fetch(event.request);if(response.ok&&/\/assets\/models\/[^/]+\.glb$/.test(new URL(event.request.url).pathname)){try{await optional.put(event.request,response.clone());}catch{}}return response;}catch(e){if(isPage)return cache.match('./index.html');throw e;}
 }));
});
