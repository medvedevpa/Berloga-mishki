import {RESOURCE_PACKS} from './resource-manifest.js';

export const OPTIONAL_CACHE='matvey-optional-v1';
export const resourceURL=path=>new URL(path,document.baseURI).href;
export const packBytes=id=>(RESOURCE_PACKS[id]||[]).reduce((sum,f)=>sum+f.bytes,0);
export const megabytes=bytes=>(bytes/1048576).toFixed(1)+' МБ';

export async function packStatus(id){
 const files=RESOURCE_PACKS[id];
 if(!files||!('caches' in window))return {available:false,complete:false,bytes:0};
 const cache=await caches.open(OPTIONAL_CACHE);
 // The settings screen asks for every pack. Read the index, without opening large response bodies.
 const urls=new Set((await cache.keys()).map(key=>key.url));
 const bytes=files.reduce((size,f)=>size+(urls.has(resourceURL(f.path))?f.bytes:0),0);
 return {available:true,complete:bytes===packBytes(id),bytes};
}

function abortIfNeeded(signal){
 if(signal?.aborted)throw new DOMException('Отменено','AbortError');
}

async function installFile(file,cache,signal,onProgress){
 const url=resourceURL(file.path);
 const cached=await cache.match(url);
 if(cached?.headers.get('X-Matvey-Verified')===file.sha256)return;

 const hashBytes=Uint8Array.from(file.sha256.match(/../g),pair=>parseInt(pair,16));
 const integrity='sha256-'+btoa(String.fromCharCode(...hashBytes));
 const supportsIntegrity='integrity' in Request.prototype;
 const sizeError=()=>Error('Размер файла не совпал. Повторите загрузку.');
 const headers=response=>({'Content-Type':response.headers.get('Content-Type')||'application/octet-stream',
                           'X-Matvey-Verified':file.sha256});
 async function checkBytes(bytes){
  if(bytes.byteLength!==file.bytes)return false;
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return digest.every((b,i)=>b===hashBytes[i]);
 }
 // Older offline GLBs can lack the verified header. Reuse the bytes when valid.
 // Remove an invalid entry before fetch so the service worker cannot return it again.
 if(cached){
  const bytes=await cached.arrayBuffer();
  const valid=await checkBytes(bytes);abortIfNeeded(signal);
  if(valid){
   await cache.put(url,new Response(bytes,{headers:headers(cached)}));
   return;
  }
  await cache.delete(url);
 }
 abortIfNeeded(signal);
 const response=await fetch(url,{signal,cache:'no-store',integrity:supportsIntegrity?integrity:''});
 if(!response.ok)throw Error('Не удалось загрузить '+file.path);
 if(!supportsIntegrity||!response.body||typeof TransformStream==='undefined'){
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==file.bytes)throw sizeError();
  if(!(await checkBytes(bytes)))throw Error('Проверка целостности не пройдена. Повторите загрузку.');
  abortIfNeeded(signal);
  await cache.put(url,new Response(bytes,{headers:headers(response)}));
  return;
 }
 // Fetch validates the whole-file SHA-256. CacheStorage consumes the decoded stream.
 let received=0;
 const checked=response.body.pipeThrough(new TransformStream({
  transform(chunk,controller){
   abortIfNeeded(signal);received+=chunk.byteLength;
   if(received>file.bytes)throw sizeError();
   onProgress(received);controller.enqueue(chunk);
  },
  flush(){abortIfNeeded(signal);if(received!==file.bytes)throw sizeError();}
 }));
 try{
  await cache.put(url,new Response(checked,{headers:headers(response)}));
 }catch(error){abortIfNeeded(signal);throw error;}
}

// Installation and removal share one optional cache across games and browser tabs.
let pendingEdit=Promise.resolve();
function editCache(signal,work){
 if(navigator.locks)return navigator.locks.request(OPTIONAL_CACHE,{signal},work);
 const next=pendingEdit.then(()=>{abortIfNeeded(signal);return work();});
 pendingEdit=next.catch(()=>{});return next;
}

export async function installPack(id,{signal,onProgress=()=>{}}={}){
 const files=RESOURCE_PACKS[id];
 if(!files)throw Error('Неизвестный набор');
 return editCache(signal,async()=>{
  const cache=await caches.open(OPTIONAL_CACHE),total=packBytes(id);
  let complete=0;
  for(const file of files){
   abortIfNeeded(signal);
   await installFile(file,cache,signal,size=>onProgress(complete+size,total));
   complete+=file.bytes;onProgress(complete,total);
  }
  return packStatus(id);
 });
}

export async function removePack(id){
 const files=RESOURCE_PACKS[id];
 if(!files)return;
 return editCache(undefined,async()=>{
  const cache=await caches.open(OPTIONAL_CACHE);
  const urls=new Set((await cache.keys()).map(key=>key.url));
  const retained=new Set();
  for(const [other,siblings] of Object.entries(RESOURCE_PACKS)){
   if(other!==id&&siblings.every(f=>urls.has(resourceURL(f.path)))){
    for(const f of siblings)retained.add(f.path);
   }
  }
  for(const file of files){
   const family=file.path.startsWith('assets/models/')?'models':file.path.split('/')[1];
   // Keep dependencies managed by a separate parent pack. Shared landscape art has
   // no separate owner and can be removed with the last installed transport world.
   const separateOwner=family!==id&&Object.prototype.hasOwnProperty.call(RESOURCE_PACKS,family);
   if(!separateOwner&&!retained.has(file.path))await cache.delete(resourceURL(file.path));
  }
 });
}
export {RESOURCE_PACKS};
