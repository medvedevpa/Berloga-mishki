import * as THREE from './vendor/three.min.js?v=18';
// Real-time iridescent spheres; canonical Matvey remains the approved illustration.
export class BubbleWorld{
 constructor(container,{onLost=()=>{}}={}){
  this.container=container;this.items=new Map();this.particles=[];this.disposed=false;
  this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,innerWidth<500?1.5:2));this.renderer.setClearColor(0,0);
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene=new THREE.Scene();this.camera=new THREE.OrthographicCamera(-4,4,3,-3,.1,30);this.camera.position.z=12;
  this.scene.add(new THREE.HemisphereLight(0xdcf8ff,0xa9d380,2));
  const light=new THREE.DirectionalLight(0xfffaf0,4);light.position.set(-3,6,9);this.scene.add(light);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const ctx=canvas.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,256);g.addColorStop(0,'#95dfff');g.addColorStop(.5,'#fff4d8');g.addColorStop(1,'#84b58d');ctx.fillStyle=g;ctx.fillRect(0,0,512,256);
  for(const [x,y,w,h]of [[80,45,65,125],[310,60,45,70],[450,30,18,150]]){ctx.fillStyle='#ffffff';ctx.fillRect(x,y,w,h);}
  const texture=new THREE.CanvasTexture(canvas);texture.mapping=THREE.EquirectangularReflectionMapping;texture.colorSpace=THREE.SRGBColorSpace;
  const pmrem=new THREE.PMREMGenerator(this.renderer);this.environment=pmrem.fromEquirectangular(texture);this.scene.environment=this.environment.texture;texture.dispose();pmrem.dispose();
  const low=innerWidth<500;this.geometry=new THREE.SphereGeometry(1,low?32:48,low?24:32);
  this.material=new THREE.MeshPhysicalMaterial({color:0xe6faff,roughness:.065,metalness:.08,transparent:true,opacity:.48,transmission:.25,thickness:.025,ior:1.12,clearcoat:1,iridescence:1,iridescenceIOR:1.3,iridescenceThicknessRange:[130,430],envMapIntensity:2,depthWrite:false});
  this.rimMaterial=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n; varying vec3 v; void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.6);vec3 c=.5+.5*cos(vec3(0.,2.1,4.2)+n.y*6.+n.x*3.);gl_FragColor=vec4(mix(c,vec3(.85,1.,1.),.3),f*.78);}' });
  this.dropGeometry=new THREE.SphereGeometry(.055,8,6);this.dropMaterial=new THREE.MeshBasicMaterial({color:0xceefff,transparent:true,opacity:.65});
  this.glintGeometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.64,.42,.64),new THREE.Vector3(-.55,.65,.53),new THREE.Vector3(-.28,.8,.5)]),20,.022,6,false);
  this.glintMaterial=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.87,depthWrite:false});
  container.append(this.renderer.domElement);container.dataset.renderer='webgl';
  this.abort=new AbortController();this.renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();this.dispose();onLost();},{signal:this.abort.signal});
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);this.resize();
  this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  this.renderer.setAnimationLoop(time=>this.draw(time/1000));
 }
 resize(){if(this.disposed)return;this.dirty=true;const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);this.renderer.setSize(w,h,false);this.camera.left=-4;this.camera.right=4;this.camera.top=4*h/w;this.camera.bottom=-4*h/w;this.camera.updateProjectionMatrix();this.height=8*h/w;}
 set(items){
  this.dirty=true;
  for(const [id,item]of this.items)if(!items.some(x=>x.id===id)){this.scene.remove(item.group);this.items.delete(id);}
  for(const data of items)if(!this.items.has(data.id)){
   const group=new THREE.Group(),body=new THREE.Mesh(this.geometry,this.material),rim=new THREE.Mesh(this.geometry,this.rimMaterial),glint=new THREE.Mesh(this.glintGeometry,this.glintMaterial);group.add(body,rim,glint);this.scene.add(group);this.items.set(data.id,{group,...data,phase:data.id*.91});
  }
 }
 pop(id){
  const item=this.items.get(id);if(!item)return;
  this.dirty=true;if(this.reduce){this.scene.remove(item.group);this.items.delete(id);return;}
  for(let n=0;n<9;n++){const drop=new THREE.Mesh(this.dropGeometry,this.dropMaterial);drop.position.copy(item.group.position);this.scene.add(drop);this.particles.push({drop,start:performance.now()/1000,dx:Math.cos(n*6.28/9)*(1+n%2*.3),dy:Math.sin(n*6.28/9)*1.3});}
  this.scene.remove(item.group);this.items.delete(id);
 }
 draw(time){
  if(this.disposed||this.reduce&&!this.dirty)return;const calm=document.body.classList.contains('speech-playing');
  for(const item of this.items.values()){
   const bob=this.reduce?0:Math.sin(time*(calm?.22:.65)+item.phase)*.055;
   item.group.position.set((item.x-.5)*8,(.5-item.y)*this.height+bob,0);
   const scale=Math.min(1.05,8*.115);item.group.scale.setScalar(scale);item.group.rotation.y=this.reduce?0:time*.04;
  }
  for(const p of this.particles){const age=time-p.start;p.drop.position.x+=p.dx*.018;p.drop.position.y+=p.dy*.018-age*.008;p.drop.scale.setScalar(Math.max(0,1-age*1.6));}
  this.particles=this.particles.filter(p=>{if(time-p.start<.65)return true;this.scene.remove(p.drop);return false;});this.renderer.render(this.scene,this.camera);this.dirty=false;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.abort.abort();this.resizeObserver.disconnect();this.renderer.setAnimationLoop(null);this.geometry.dispose();this.dropGeometry.dispose();this.glintGeometry.dispose();this.glintMaterial.dispose();this.material.dispose();this.rimMaterial.dispose();this.dropMaterial.dispose();this.environment.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.renderer.domElement.remove();this.items.clear();this.particles=[];}
}
