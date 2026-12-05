// One canvas per open journey. The world supplies poses, hit objects and camera framing.
import * as T from './vendor/three.min.js';
import {GLTFLoader} from './vendor/gltf-loader.min.js';
import {resourceURL} from './resources.js';

const profiles = {
  high: {dpr: 2, shadow: 2048, fps: 45},
  balanced: {dpr: 1.5, shadow: 1024, fps: 30},
  light: {dpr: 1, shadow: 0, fps: 20}
};

function visible(object) {
  for (let n=object; n; n=n.parent) if (!n.visible) return false;
  return true;
}

function disposeGraph(root) {
  const geometries=new Set(), materials=new Set(), maps=new Set(), bitmaps=new Set();
  root.traverse(n => {
    if (n.geometry) geometries.add(n.geometry);
    for (const m of [].concat(n.material || [])) materials.add(m);
    n.shadow?.dispose();
  });
  materials.forEach(m => {
    Object.values(m).forEach(v => { if (v?.isTexture) maps.add(v); });
    m.dispose();
  });
  maps.forEach(t => { if (t.image?.close) bitmaps.add(t.image); t.dispose(); });
  bitmaps.forEach(b => b.close());
  geometries.forEach(g => g.dispose());
}

function skyTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=256; canvas.height=128;
  const ctx=canvas.getContext('2d');
  const grad=ctx.createLinearGradient(0,0,0,128);
  for(const [stop,color] of [[0,'#3674bd'],[.26,'#79bde4'],[.47,'#d1e9e6'],[.53,'#f2dfb8'],[.68,'#a3b18b'],[1,'#819177']])grad.addColorStop(stop,color);
  ctx.fillStyle=grad;ctx.fillRect(0,0,256,128);
  const tex=new T.CanvasTexture(canvas);
  tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export class TransportScene {
  constructor(host,onLost,select,quality='balanced') {
    this.host=host;this.select=select;this.quality=profiles[quality]?quality:'balanced';
    const profile=profiles[this.quality];
    this.renderer=new T.WebGLRenderer({antialias:this.quality!=='light',alpha:false,powerPreference:this.quality==='high'?'high-performance':'low-power'});
    const r=this.renderer, gl=r.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info');
    this.soft=!!info && /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.maxRatio=Math.min(devicePixelRatio||1,profile.dpr,this.soft?(this.quality==='high'?1:.72):Infinity);
    r.setPixelRatio(this.maxRatio);
    r.shadowMap.enabled=!!profile.shadow&&(!this.soft||this.quality==='high');
    r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;r.shadowMap.type=T.PCFSoftShadowMap;
    r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.06;
    this.scene=new T.Scene();this.sky=skyTexture();this.scene.background=this.sky;
    this.scene.environment=this.sky;this.scene.environmentIntensity=.50;
    this.scene.fog=new T.FogExp2(0xc3dfe1,.009);
    this.camera=new T.PerspectiveCamera(38,1,.08,300);
    this.scene.add(new T.HemisphereLight(0xfff3da,0x758671,1.28));
    this.sun=new T.DirectionalLight(0xffe3b6,2.62);
    this.sunOffset=new T.Vector3(-10,19,10);this.shadowFocus=new T.Vector3();this.sun.position.copy(this.sunOffset);this.sun.castShadow=r.shadowMap.enabled;
    const shadowSize=this.soft?512:profile.shadow||512;
    this.sun.shadow.mapSize.set(shadowSize,shadowSize);
    this.sun.shadow.normalBias=.025;this.sun.shadow.bias=-.0006;
    Object.assign(this.sun.shadow.camera,{left:-16,right:16,top:13,bottom:-13,far:80});
    this.scene.add(this.sun,this.sun.target);
    this.fill=new T.DirectionalLight(0xcbe7ff,.85);this.fill.position.set(8,9,-12);this.scene.add(this.fill);
    this.abort=new AbortController();this.bindings=new Map();this.ray=new T.Raycaster();this.time=0;this.age=0;this.stageStart=performance.now();
    this.frames=0;this.renderCost=0;this.dirty=true;
    const canvas=r.domElement;canvas.style.touchAction='none';host.append(canvas);
    const listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:this.abort.signal});
    listen('webglcontextlost',e=>{e.preventDefault();this.dispose();onLost();});
    listen('pointerdown',e=>{
      if(this.paused||!this.ready||this.contact||e.button!==0)return;
      const id=this.hit(e);if(!id)return;
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      this.contact={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,stage:this.view.stage,dragging:false};
    });
    listen('pointermove',e=>{
      const p=this.contact;if(!p||p.pointer!==e.pointerId)return;
      if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>7)p.dragging=true;
      if(p.dragging)this.drag?.(p.id,{x:e.clientX,y:e.clientY},'move');
      this.dirty=true;
    });
    const end=(e,cancel)=>{
      const p=this.contact;if(!p||p.pointer!==e.pointerId)return;
      this.contact=null;
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      const valid=!cancel&&!this.paused&&p.stage===this.view.stage;
      const accepted=p.dragging?this.drag?.(p.id,{x:e.clientX,y:e.clientY},valid?'end':'cancel'):true;
      this.dirty=true;if(valid&&accepted)this.select(p.id);
    };
    listen('pointerup',e=>end(e,false));listen('pointercancel',e=>end(e,true));listen('lostpointercapture',e=>end(e,true));
    this.resize=new ResizeObserver(()=>{
      if(this.dead)return;
      const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
      r.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.dirty=true;
    });
    this.resize.observe(host);
    this.loadBackdrop();
    r.setAnimationLoop(ms=>this.frame(ms));
  }

  async loadBackdrop() {
    let address;
    try {
      const response=await fetch(resourceURL('optional/transport/alpine-sky-v21.webp'),{signal:this.abort.signal});
      if(!response.ok)return;
      address=URL.createObjectURL(await response.blob());
      const image=new Image();image.src=address;await image.decode();
      if(this.dead)return;
      const map=new T.Texture(image);
      // The painted horizon sits near 78% from the top of the panoramic strip.
      map.repeat.y=3;map.offset.y=-1.28;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
      this.dome=new T.Mesh(new T.SphereGeometry(105,36,20),new T.MeshBasicMaterial({
        side:T.BackSide,map,depthWrite:false,depthTest:false,toneMapped:false,fog:false
      }));
      this.dome.frustumCulled=false;this.dome.renderOrder=-1000;
      this.scene.add(this.dome);this.dirty=true;
    }catch{/* The local gradient still lights the world when the optional artwork is unavailable. */}
    finally{if(address)URL.revokeObjectURL(address);}
  }
  async asset(path) {
    const url=resourceURL(path),response=await fetch(url,{signal:this.abort.signal});
    if(!response.ok)throw Error('Не удалось загрузить '+path);
    const gltf=await new GLTFLoader().parseAsync(await response.arrayBuffer(),new URL('.',url).href);
    if(this.dead){disposeGraph(gltf.scene);throw new DOMException('Сцена закрыта','AbortError');}
    // The CPU renderer is fragment-bound on the painted scenery. Vertex lighting
    // keeps the same mesh silhouettes and diffuse art on its balanced/light paths.
    const replacements=new Map();
    const simplify=m=>{
      if(!m?.isMeshStandardMaterial || !this.soft || this.quality==='high')return m;
      if(!replacements.has(m)){
        const lit=new T.MeshLambertMaterial({
          color:m.color,map:m.map,emissive:m.emissive,vertexColors:m.vertexColors,
          transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,side:m.side,
          depthWrite:m.depthWrite,flatShading:m.flatShading
        });
        lit.name=m.name;replacements.set(m,lit);
      }
      return replacements.get(m);
    };
    gltf.scene.traverse(n=>{
      if(!n.isMesh)return;
      n.material=Array.isArray(n.material)?n.material.map(simplify):simplify(n.material);
      n.castShadow=this.renderer.shadowMap.enabled;n.receiveShadow=n.castShadow;
    });
    replacements.forEach((_,source)=>source.dispose());
    this.scene.add(gltf.scene);return gltf.scene;
  }
  bind(id,node) {
    if(!node)return;
    if(!this.bindings.has(id))this.bindings.set(id,[]);
    this.bindings.get(id).push(node);
  }
  hit(event) {
    const rect=this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2(2*(event.clientX-rect.x)/rect.width-1,1-2*(event.clientY-rect.y)/rect.height),this.camera);
    let best=Infinity,found=null;
    for(const id of this.view.actions||[]){
      const nodes=(this.bindings.get(id)||[]).filter(visible);
      const intersection=this.ray.intersectObjects(nodes,true).find(h=>visible(h.object));
      if(intersection&&intersection.distance<best){best=intersection.distance;found=id;}
    }
    return found;
  }
  project(id) {
    const obj=(this.bindings.get(id)||[]).find(visible);
    if(!obj)return null;
    const point=new T.Box3().setFromObject(obj).getCenter(new T.Vector3()).project(this.camera);
    const rect=this.renderer.domElement.getBoundingClientRect();
    return {x:rect.x+(point.x+1)*rect.width/2,y:rect.y+(1-point.y)*rect.height/2};
  }
  update(view) {
    const now=performance.now();
    if(!this.view||view.stage!==this.view.stage){
      this.age=0;this.stageStart=now;this.contact=null;
    }else if(this.paused&&!view.paused)this.stageStart+=now-this.pauseTime;
    if(!this.paused&&view.paused)this.pauseTime=now;
    this.view=view;this.paused=view.paused;this.dirty=true;
  }
  frame(ms) {
    if(this.dead||!this.ready||!this.view)return;
    if(this.paused&&!this.dirty)return;
    const moving=this.view.duration>0||this.view.stage==='sky'||this.contact?.dragging;
    const loading=window.__bubbles?.session?.engine.state==='loading';
    if(!this.dirty&&loading&&!moving)return;
    const lapse=moving?1000/(this.soft?16:profiles[this.quality].fps):this.soft?210:86;
    if(!this.dirty&&this.last!==undefined&&ms-this.last<lapse)return;
    const dt=this.paused?0:Math.min(.28,Math.max(0,(ms-(this.last??ms))/1000));
    this.last=ms;this.time+=this.reduced&&!moving?0:dt;
    if(!this.paused)this.age=Math.max(0,(ms-this.stageStart)/1000);
    this.draw(dt,this.time);
    if(this.dome)this.dome.position.copy(this.camera.position);
    if(this.renderer.shadowMap.enabled && (this.dirty || !this.lastShadow || ms-this.lastShadow>(moving?(this.soft?180:45):650))){
      this.lastShadow=ms;
      this.camera.getWorldDirection(this.shadowFocus).multiplyScalar(10).add(this.camera.position);
      this.sun.target.position.copy(this.shadowFocus);
      this.sun.position.copy(this.shadowFocus).add(this.sunOffset);
      this.renderer.shadowMap.needsUpdate=true;
    }
    const start=performance.now();this.renderer.render(this.scene,this.camera);
    this.renderCost=.9*this.renderCost+.1*(performance.now()-start);
    if(!this.soft&&this.renderCost>38&&this.renderer.getPixelRatio()>.85){
      this.renderer.setPixelRatio(Math.max(.85,this.renderer.getPixelRatio()-.15));this.renderCost=0;
    }
    this.frames++;this.dirty=false;
  }
  metrics() {
    const i=this.renderer.info;
    return {frame:this.frames,triangles:i.render.triangles,textures:i.memory.textures,geometries:i.memory.geometries,pixelRatio:this.renderer.getPixelRatio(),software:this.soft,quality:this.quality};
  }
  dispose() {
    if(this.dead)return;
    this.dead=true;this.abort.abort();this.resize.disconnect();
    this.renderer.setAnimationLoop(null);this.contact=null;this.bindings.clear();
    disposeGraph(this.scene);this.sky.dispose();
    this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();
  }
}
