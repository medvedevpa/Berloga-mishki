import * as T from './vendor/three.min.js';
import {GLTFLoader} from './vendor/gltf-loader.min.js';
import {BusScene} from './bus-scene.js';
import {HouseGuest,worldPivot} from './house-guests.js';
import {resourceURL} from './resources.js';

const ease = x => T.MathUtils.smoothstep(x,0,1);
const motionStages = ['opening','entering','playing','leaving','ringing','showing','bye'];
const heights = {ball:.44,bus:.09,block:.39};

// Both games own this single renderer. A small render target is the toy phone's live display.
export class HouseScene extends BusScene {
 constructor(host,onLost,select) {
  super(host,onLost);
  this.select=select;
  const gl=this.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  this.soft=!!info&&/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  this.renderer.setPixelRatio(this.soft?.6:Math.min(devicePixelRatio,1.75));
  this.renderer.shadowMap.enabled=!this.soft;
  this.scene.background=new T.Color('#e8c99e');
  this.scene.fog=null;
  this.scene.children.filter(o=>o.isLight).forEach(o=>this.scene.remove(o));
  this.scene.add(new T.HemisphereLight(0xfff1dc,0x7d614a,1.85));
  const sun=new T.DirectionalLight(0xffe1a0,2.4);
  sun.position.set(3,5,-.5);sun.castShadow=!this.soft;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025;
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-4,near:.1,far:20});
  this.scene.add(sun);
  const fill=new T.DirectionalLight(0xd9eeff,1.25);fill.position.set(-3,3,5);this.scene.add(fill);
  this.renderer.toneMappingExposure=1;
  this.camera.fov=39;
  this.actors={};this.toys={};this.hits=[];this.clock=0;this.age=0;
  this.phoneScene=new T.Scene();this.phoneScene.background=new T.Color('#a2d9cb');
  this.phoneScene.add(new T.HemisphereLight(0xfff1dc,0x617b75,2.7));
  const key=new T.DirectionalLight(0xffefd0,3);key.position.set(-3,4,5);this.phoneScene.add(key);
  this.phoneCamera=new T.PerspectiveCamera(34, .79/.62,.1,20);
  this.phoneCamera.position.set(0,1.25,3);this.phoneCamera.lookAt(0,1.1,0);
  this.target=new T.WebGLRenderTarget(384,302,{depthBuffer:true});
  this.target.texture.colorSpace=T.SRGBColorSpace;
  this.pointer=e=>{
   if(e.button!==undefined&&e.button!==0)return;
   const rect=this.renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();
   ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),this.camera);
   const hit=ray.intersectObjects(this.hits.filter(o=>o.visible),true)[0];
   if(!hit)return;
   let node=hit.object;while(node&&!node.userData.hit)node=node.parent;
   if(node){e.preventDefault();this.select(node.userData.hit);}
  };
  host.addEventListener('pointerdown',this.pointer);
 }
 async asset(path) {
  const result=await new GLTFLoader().loadAsync(resourceURL(path));
  if(this.dead){this.free(result.scene);return null;}
  result.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  this.scene.add(result.scene);return result.scene;
 }
 async load() {
  this.room=await this.asset('optional/house/house-v20.glb');if(this.dead)return;
  let forestTexture;
  this.room.traverse(o=>{if(o.isMesh&&o.material?.name?.startsWith('Far forest'))forestTexture=o.material.map;});
  if(forestTexture){
   // glTF ImageBitmap ignores Texture.flipY. Give the phone plane its own corrected UV image.
   const image=document.createElement('canvas');image.width=512;image.height=384;
   const paint=image.getContext('2d');paint.translate(0,image.height);paint.scale(1,-1);
   paint.drawImage(forestTexture.image,0,0,image.width,image.height);
   const phoneForest=new T.CanvasTexture(image);phoneForest.flipY=false;phoneForest.colorSpace=T.SRGBColorSpace;
   const backdrop=new T.Mesh(new T.PlaneGeometry(4,3.4),new T.MeshBasicMaterial({map:phoneForest}));
   backdrop.position.set(0,1.4,-.8);this.phoneScene.add(backdrop);
  }
  this.door=worldPivot(this.room.getObjectByName('DoorPivot'));this.door.userData.hit='door';
  this.hits.push(this.door);
  this.phone=worldPivot(this.room.getObjectByName('PhoneRoot'));this.phone.userData.hit='phone';
  this.hits.push(this.phone);
  this.receiver=worldPivot(this.room.getObjectByName('PhoneReceiver'));
  for(const id of ['bunny','fox','duck'])this.room.getObjectByName('Key_'+id).userData.hit=id;
  const library=await this.asset('optional/house/guests-v20.glb');if(this.dead)return;
  for(const id of ['bunny','fox','duck']){
   this.actors[id]=new HouseGuest(this.scene,library,id);
   this.hits.push(this.actors[id].body);
  }
  const toys=await this.asset('optional/shop/toys-v19.glb');if(this.dead)return;
  for(const id of ['ball','block']){
   const o=toys.getObjectByName('Toy_'+id);this.scene.attach(o);this.toys[id]=o;
   o.userData.rest=o.quaternion.clone();o.userData.hit=id;this.hits.push(o);
  }
  toys.visible=false;
  const bus=await this.asset('optional/bus/bus-v18.glb');if(this.dead)return;
  bus.scale.setScalar(.13);bus.userData.rest=bus.quaternion.clone();bus.userData.hit='bus';
  this.toys.bus=bus;this.hits.push(bus);
  this.blockBase=this.toys.block.clone(true);this.blockBase.userData.hit='block';this.scene.add(this.blockBase);
  this.screen=new T.Mesh(new T.PlaneGeometry(.782,.612),new T.MeshBasicMaterial({map:this.target.texture}));
  this.screen.position.set(1.35,1.47,.483);this.scene.add(this.screen);
  this.contactShadows=[];
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const c=canvas.getContext('2d'),gradient=c.createRadialGradient(64,64,4,64,64,64);
  gradient.addColorStop(0,'rgba(65,35,18,.38)');gradient.addColorStop(1,'rgba(65,35,18,0)');
  c.fillStyle=gradient;c.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(canvas);
  for(let i=0;i<4;i++){
   const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
   shadow.rotation.x=-Math.PI/2;shadow.position.y=.045;this.scene.add(shadow);this.contactShadows.push(shadow);
  }
  this.ready=true;this.update(this.view||{game:'visit',stage:'knock',guest:'bunny',guests:['bunny','fox','duck']});
 }
 update(view) {
  const changed=this.view?.stage!==view.stage||this.view?.guest!==view.guest||this.view?.game!==view.game;
  this.view={...view};this.paused=view.paused;
  if(changed){this.age=0;this.detachToy();}
  this.dirty=true;
 }
 detachToy() {
  for(const o of Object.values(this.toys)){
   this.scene.attach(o);if(o.userData.rest)o.quaternion.copy(o.userData.rest);
  }
 }
 frame(ms) {
  if(this.dead||!this.ready)return;
  if(this.paused){this.last=ms;return;}
  const engine=window.__bubbles?.session;
  if(engine?.engine.state==='loading'&&!this.dirty){this.last=ms;return;}
  const animated=motionStages.includes(this.view.stage);
  if(this.last&&ms-this.last<(animated?this.soft?110:32:this.soft?600:90))return;
  const dt=Math.min(.25,(ms-(this.last||ms))/1000);this.last=ms;this.clock+=dt;this.age+=dt;
  const v=this.view,phone=v.game==='phone',age=this.age;
  this.camera.aspect=this.host.clientWidth/Math.max(1,this.host.clientHeight);
  if(phone){
   this.camera.position.set(1.35,1.69,this.camera.aspect<.9?3.78:3.12);
   this.camera.lookAt(1.35,1.25,.35);
  }else{
   this.camera.position.set(this.camera.aspect<.9?.05:.15,2.65,this.camera.aspect<.9?7.9:6.8);
   this.camera.lookAt(0,1.38,-1.05);
  }
  this.camera.updateProjectionMatrix();
  let doorAngle=0;
  if(!phone){
   if(v.stage==='opening')doorAngle=-1.52*ease(age/1.4);
   else if(v.stage==='greet')doorAngle=-1.52;
   else if(v.stage==='entering')doorAngle=-1.52*(1-ease((age-1.4)/1.2));
   else if(v.stage==='leaving')doorAngle=-1.52*(age<1.5?ease(age/.6):1-ease((age-2.15)/.8));
  }
  this.door.rotation.y=doorAngle;
  this.receiver.position.y=phone&&['hello','talk','showing','bye'].includes(v.stage)?.16:0;
  this.receiver.rotation.z=v.stage==='incoming'||v.stage==='ringing'?Math.sin(age*21)*.035:0;
  const actor=this.actors[v.guest];
  for(const [id,a]of Object.entries(this.actors)){
   const visible=id===v.guest&&(phone?['hello','talk','showing','bye'].includes(v.stage):!['knock','done'].includes(v.stage));
   a.body.visible=visible;
   const dest=phone?this.phoneScene:this.scene;
   if(a.body.parent!==dest)dest.add(a.body);
   if(!visible)continue;
   a.body.scale.setScalar(phone?1:1.18);
   const movement=v.stage==='entering'?ease(age/2.5):v.stage==='leaving'?1-ease(age/2):['opening','greet'].includes(v.stage)?0:1;
   a.body.position.set(phone?0:-.65,0,phone?0:T.MathUtils.lerp(-3.15,-.3,movement));
   a.body.rotation.y=phone?-.04:v.stage==='leaving'?Math.PI*ease(age/.5):v.stage==='entering'?-.04:.1;
   a.pose({clock:this.clock,age,stage:v.stage,phone,calm:!!engine?.speaking?.(),speaking:window.MatveyGameBridge?.isSpeaking(),toy:v.toy});
  }
  const inPlay=!phone&&['choose','playing','farewell'].includes(v.stage);
  for(const [id,o]of Object.entries(this.toys)){
   o.visible=inPlay||(phone&&v.stage==='showing'&&id===v.toy);
   if(!o.visible)continue;
   if(o.parent!==this.scene&&o.parent!==actor?.grip)this.scene.attach(o);
   if(o.parent===this.scene){
    o.position.set(({ball:-1.25,bus:0,block:1.13})[id],heights[id],1.48);
    o.quaternion.copy(o.userData.rest);
   }
  }
  this.blockBase.visible=false;
  if(v.stage==='playing'){
   const o=this.toys[v.toy],p=ease(age/2.8);
   if(o&&v.toy==='ball'){
    o.position.set(-1.25+.6*Math.sin(p*Math.PI),.44,1.48-1.45*Math.sin(p*Math.PI));o.rotation.z+=p*6;
   }else if(o&&v.toy==='bus'){
    o.position.x=Math.sin(p*Math.PI)*1.1;o.position.z=1.4-.58*Math.sin(p*Math.PI);
    o.traverse(n=>{if(n.name.startsWith('Wheel'))n.rotation.z+=dt*4;});
   }else if(o){
    this.blockBase.visible=true;this.blockBase.position.set(.45,.39,.45);
    o.position.lerpVectors(new T.Vector3(1.13,.39,1.48),new T.Vector3(.45,1.02,.45),ease(age/2));
    o.position.y+=Math.sin(Math.min(1,age/2)*Math.PI)*.3;
   }
  }
  if(phone&&v.stage==='showing'&&actor?.grip){
   const o=this.toys[v.toy];
   if(o){
    actor.grip.attach(o);o.position.set(0,0,0);o.scale.setScalar(v.toy==='bus'?.065:.36);
    o.userData.phoneScale=true;
   }
  }else for(const [id,o] of Object.entries(this.toys))if(o.userData.phoneScale){
   o.scale.setScalar(id==='bus'?.13:1);o.userData.phoneScale=false;
  }
  for(let i=0;i<this.contactShadows.length;i++){
   const shadow=this.contactShadows[i],o=i===0?actor?.body:Object.values(this.toys)[i-1];
   shadow.visible=!phone&&!!o?.visible;
   if(shadow.visible){shadow.position.set(o.position.x,.046,o.position.z);shadow.scale.set(i?1:1.45,i?.65:.8,1);}
  }
  if(phone){
   const focus=v.stage==='showing'?1.02:v.guest==='bunny'?1.43:1.22;
   this.phoneCamera.position.set(0,focus+.10,v.stage==='showing'?2.5:1.95);
   this.phoneCamera.lookAt(0,focus,0);
   this.renderer.setRenderTarget(this.target);this.renderer.render(this.phoneScene,this.phoneCamera);this.renderer.setRenderTarget(null);
  }
  this.screen.visible=phone;
  const renderStart=performance.now();
  this.renderer.render(this.scene,this.camera);
  this.renderCost=(this.renderCost||0)*.9+(performance.now()-renderStart)*.1;
  if(!this.soft&&this.renderCost>42&&this.renderer.getPixelRatio()>.85){
   this.renderer.setPixelRatio(Math.max(.85,this.renderer.getPixelRatio()-.15));
   this.renderCost=0;
  }
  this.dirty=false;
 }
 project(id) {
  let o=id==='door'?this.door:id==='guest'?this.actors[this.view.guest]?.body:
   this.toys[id]||this.room?.getObjectByName('Key_'+id)||this.phone;
  if(!o)return null;
  const box=new T.Box3().setFromObject(o),v=box.getCenter(new T.Vector3()).project(this.camera);
  const r=this.renderer.domElement.getBoundingClientRect();
  return {x:r.x+(v.x+1)*r.width/2,y:r.y+(1-v.y)*r.height/2};
 }
 dispose() {
  if(this.dead)return;
  this.host.removeEventListener('pointerdown',this.pointer);
  this.target?.dispose();this.free(this.phoneScene);super.dispose();
 }
}
