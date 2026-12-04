import {RESOURCE_PACKS} from './resource-manifest.js';
export const OPTIONAL_CACHE='matvey-optional-v1';
export const resourceURL=path=>new URL(path,document.baseURI).href;
export const packBytes=id=>(RESOURCE_PACKS[id]||[]).reduce((sum,f)=>sum+f.bytes,0);
export const megabytes=bytes=>(bytes/1048576).toFixed(1)+' МБ';
export async function packStatus(id){
 if(!('caches' in window))return {available:false,complete:false,bytes:0};
 const cache=await caches.open(OPTIONAL_CACHE);let bytes=0;
 for(const f of RESOURCE_PACKS[id]||[])if(await cache.match(resourceURL(f.path)))bytes+=f.bytes;
 return {available:true,complete:bytes===packBytes(id),bytes};
}
export async function installPack(id,{signal,onProgress=()=>{}}={}){
 if(!RESOURCE_PACKS[id])throw Error('Неизвестный набор');
 const cache=await caches.open(OPTIONAL_CACHE),total=packBytes(id);let complete=0;
 for(const f of RESOURCE_PACKS[id]){
  if(signal?.aborted)throw new DOMException('Отменено','AbortError');
  const cached=await cache.match(resourceURL(f.path));
  if(cached){complete+=f.bytes;onProgress(complete,total);continue;}
  const response=await fetch(resourceURL(f.path),{signal,cache:'no-store'});if(!response.ok)throw Error('Не удалось загрузить '+f.path);
  const reader=response.body?.getReader(),chunks=[];let size=0;
  if(reader){for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);size+=value.byteLength;onProgress(complete+size,total);}}
  else{const buffer=await response.arrayBuffer();chunks.push(new Uint8Array(buffer));size=buffer.byteLength;}
  if(size!==f.bytes)throw Error('Размер файла не совпал. Повторите загрузку.');
  const blob=new Blob(chunks,{type:response.headers.get('Content-Type')||'application/octet-stream'});
  const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
  const hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==f.sha256)throw Error('Проверка целостности не пройдена. Повторите загрузку.');
  if(signal?.aborted)throw new DOMException('Отменено','AbortError');
  await cache.put(resourceURL(f.path),new Response(blob,{headers:{'Content-Type':blob.type,'X-Matvey-Verified':hash}}));
  complete+=size;onProgress(complete,total);
 }
 return packStatus(id);
}
export async function removePack(id){
 const cache=await caches.open(OPTIONAL_CACHE);
 const retained=new Set();
 // A complete sibling pack must still work on the next offline launch.
 for(const [name,files] of Object.entries(RESOURCE_PACKS)){
  if(name!==id&&files.some(f=>RESOURCE_PACKS[id]?.some(g=>g.path===f.path))&&(await packStatus(name)).complete){
   files.forEach(f=>retained.add(f.path));
  }
 }
 for(const file of RESOURCE_PACKS[id]||[]){
  if((id==='shop'||id==='house')&&!file.path.startsWith('optional/'+id+'/'))continue;
  if(!retained.has(file.path))await cache.delete(resourceURL(file.path));
 }
}
export {RESOURCE_PACKS};
