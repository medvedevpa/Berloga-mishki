// The airliner, terminal, moving joints and surrounding valley are one original Blender asset.
import * as T from './vendor/three.min.js';
import {TransportScene} from './transport-scene.js';
import {dressMeadow} from './transport-landscape.js';
import {HouseGuest} from './house-guests.js';

const clamp = x => Math.max(0, Math.min(1,x));
const ease = (from,to,x) => T.MathUtils.smoothstep(x,from,to);
const V = (x,y,z) => new T.Vector3(x,y,z);
const path = points => new T.CatmullRomCurve3(points.map(p=>V(...p)),false,'centripetal');
const takeoff = path([[0,0,0],[7,0,0],[13,.03,0],[19,1.8,-.10],[26,4.8,-.7],[30,7.3,-4.4],[31,8.8,-11]]);
const approach = path([[-31,8.8,-11],[-30.5,6.6,-6.9],[-27,3.6,-2.3],[-22,1.6,-.35],[-15,0,0],[-9,0,0],[0,0,0]]);
const liftoff = V(), tangent=V();
const ring = (theta,point,direction) => {
  point.set(31*Math.cos(theta),8.8,-11-12*Math.sin(theta));
  direction.set(-31*Math.sin(theta),0,-12*Math.cos(theta)).normalize();
};
const steering = (from,to,elapsed) => from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*(1-Math.exp(-8*elapsed));
const baggageRest=V(-1.97,.31,2.65);
const bagLift=path([[-1.97,.31,2.65],[-1.71,1.05,2.60],[-.72,1.38,1.97],[-.32,1.20,.75],[-.34,1.10,.09]]);
const doorway=V(1.28,1.38,.78);
const stand=[V(2.12,.01,2.65),V(2.96,.01,2.30)];
const footpaths=stand.map((p,i)=>path([p.toArray(),[1.38,0,2.27],[1.28,.18,2.09],[1.28,.60,1.51],[1.28,.98,.90],[1.25,1.03,.52],[.43-i*.55,1.13,.25]]));
const phases = ['baggage','loadingBag','door','opening','board','boarding','engine','starting','runway','takingOff','sky','landing','arrival','exiting','done'];
const duration = {loadingBag:1600,opening:1300,boarding:4600,starting:1800,takingOff:6800,landing:7000,exiting:4200};
function shadowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,47);
  g.addColorStop(0,'rgba(46,54,56,.58)');g.addColorStop(.53,'rgba(49,60,61,.34)');g.addColorStop(1,'rgba(53,65,62,0)');
  c.fillStyle=g;c.fillRect(0,0,96,96);return new T.CanvasTexture(canvas);
}

export class AirportScene extends TransportScene {
  async load(){
    const terrain=await this.asset('optional/airport/airport-v21.glb');
    if(this.dead||!terrain)return;
    dressMeadow(terrain);
    const node=name=>terrain.getObjectByName(name);
    this.airplane=node('Airliner');this.door=node('CabinDoor');
    this.steps=node('BoardingSteps');this.bag=node('CarryCase');
    this.cart=node('LuggageCart');this.clouds=node('CloudBelt');
    this.fans=['Port','Starboard'].map(s=>node('Turbine'+s));
    this.gears=['Nose','Left','Right'].map(s=>node('Gear'+s));
    this.wheels=['Nose','Left','Right'].map(s=>node('Wheel'+s));
    const library=await this.asset('optional/house/guests-v20.glb');
    if(this.dead||!library)return;
    this.actors=['bunny','fox'].map(id=>new HouseGuest(this.scene,library,id));library.visible=false;
    this.actors.forEach(actor=>{actor.body.scale.setScalar(.68);this.bind('board',actor.body);});
    this.bind('load',this.bag);this.bind('open',this.door);this.bind('board',this.steps);
    for(const id of ['open','start','fly','land','exit','again'])this.bind(id,this.airplane);
    this.bind('exit',this.steps);this.bind('load',this.cart);
    this.scene.fog=new T.FogExp2('#afcfce',.0105);
    this.camera.far=180; this.camera.fov=36; this.camera.updateProjectionMatrix();
    const shadowMaterial=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    this.shadow=(w,d)=>{
      const m=new T.Mesh(new T.PlaneGeometry(w,d),shadowMaterial.clone());
      m.rotation.x=-Math.PI/2;m.renderOrder=1;this.scene.add(m);return m;
    };
    this.planeShade=this.shadow(6.9,5.4);
    this.stairShade=this.shadow(1.7,3.5);
    this.cartShade=this.shadow(2.1,1.2);
    this.actorShades=this.actors.map(()=>this.shadow(.99,.64));
    shadowMaterial.dispose();
    this.cartShade.position.set(-2.33,.027,2.65);this.stairShade.position.set(1.28,.023,1.47);
    this.heading=0;this.theta=0;this.desired=V();this.focus=V();this.sight=V();this.dragStart=null;
    this.ready=true;this.dirty=true;
    this.draw(1,0);
  }

  update(view){
    if(view.stage!==this.view?.stage){
      if(view.stage==='landing')this.approachAngle=this.theta||0;
      if(view.stage==='baggage'){this.theta=0;this.heading=0;this.initialCamera=true;}
      if(view.stage==='loadingBag')this.liftOrigin=this.dragStart?.clone()||null;
      if(view.stage!=='baggage')this.dragStart=null;
    }
    super.update(view);
  }

  // One forgiving drag to the fuselage, plus an equivalent single tap.
  drag(id,pt,phase){
    if(id!=='load'||this.view?.stage!=='baggage'||!this.ready)return false;
    const rect=this.renderer.domElement.getBoundingClientRect();
    if(phase==='cancel'){this.dragStart=null;this.bag.position.copy(baggageRest);this.dirty=true;return false;}
    const ray=new T.Raycaster();
    ray.setFromCamera(new T.Vector2(2*(pt.x-rect.left)/rect.width-1,1-2*(pt.y-rect.top)/rect.height),this.camera);
    if(phase==='move'){
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(V()),baggageRest);
      this.dragStart=ray.ray.intersectPlane(plane,V())||baggageRest.clone();
      this.bag.position.copy(this.dragStart);this.dirty=true;return false;
    }
    const dest=this.screenPoint(this.airplane.localToWorld(V(0,1.5,.52)));
    const hit=ray.intersectObject(this.airplane,true).length>0||Math.hypot(pt.x-dest.x,pt.y-dest.y)<Math.min(65,rect.width*.16);
    if(!hit){this.dragStart=null;this.bag.position.copy(baggageRest);}
    this.dirty=true;return hit;
  }
  screenPoint(world){
    const v=world.clone().project(this.camera),r=this.renderer.domElement.getBoundingClientRect();
    return {x:r.left+(1+v.x)*r.width/2,y:r.top+(1-v.y)*r.height/2};
  }
  project(id){
    if(!this.ready)return null;
    this.scene.updateMatrixWorld(true);
    if(id==='load')return this.screenPoint(this.bag.localToWorld(V(0,.31,.15)));
    if(id==='board')return this.screenPoint(this.actors[0].body.localToWorld(V(0,1.09,.16)));
    if(id==='open'||id==='exit')return this.screenPoint(this.airplane.localToWorld(doorway.clone()));
    if(['start','fly','land','again','drop'].includes(id))return this.screenPoint(this.airplane.localToWorld(V(.12,1.59,.67)));
    return super.project(id);
  }

  draw(dt,time){
    if(!this.ready)return;
    const stage=this.view?.stage||'baggage',index=phases.indexOf(stage),at=s=>phases.indexOf(s);
    const p=clamp(this.age*1000/(this.view?.duration||duration[stage]||1));
    const departing=stage==='takingOff',landing=stage==='landing',aloft=stage==='sky';
    const cruise=this.airplane;
    let fold=0,roll=0,speed=0;
    liftoff.set(0,0,0);tangent.set(1,0,0);
    if(departing){
      const u=p*p*(2-p);
      takeoff.getPointAt(u,liftoff);takeoff.getTangentAt(u,tangent);
      fold=ease(.54,.84,p);roll=.10*Math.sin(Math.PI*ease(.62,1,p));speed=10*p;
    }else if(aloft){
      this.theta=(this.age*.09)%(2*Math.PI);
      ring(this.theta,liftoff,tangent);fold=1;roll=-.12*Math.sin(this.theta*2.0);speed=10;
    }else if(landing){
      const start=this.approachAngle||0;
      const arc=(Math.PI-start+Math.PI*2)%(2*Math.PI);
      // The distance fraction gives a continuous tangent even when landing is requested at the end of a turn.
      const join=Math.min(.64,(arc*22)/(arc*22+46));
      if(join>.001&&p<join){ring(start+arc*(p/join),liftoff,tangent);}
      else{
        const u=clamp((p-join)/(1-join));
        const s=u<.56?u: .56+.44*(1-(1-(u-.56)/.44)**1.55);
        approach.getPointAt(s,liftoff);approach.getTangentAt(s,tangent);
      }
      fold=1-ease(join,join+(1-join)*.38,p);
      speed=11*(1-ease(.76,1,p));
    }
    cruise.position.copy(liftoff);
    const desiredHeading=Math.atan2(-tangent.z,tangent.x);
    this.heading=(departing||landing||aloft)?steering(this.heading,desiredHeading,dt):0;
    cruise.rotation.order='YXZ';
    cruise.rotation.set(roll,this.heading,Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z))*(liftoff.y>.04?.85:0),'YXZ');
    this.gears.forEach(g=>{g.rotation.z=-1.44*fold;g.visible=fold<.985;});
    this.wheels.forEach(w=>{if(liftoff.y<1)w.rotation.z-=dt*speed/.21;});
    const spinning=index>=at('starting')&&index<=at('landing');
    this.fans.forEach(f=>{if(spinning)f.rotation.x+=dt*(stage==='starting'?p*30+2:26);});
    const boarded=index>=at('engine')&&index<at('exiting');
    let doorOpen=stage==='opening'?ease(0,1,p):stage==='board'?1:stage==='boarding'?1-ease(.89,1,p):stage==='exiting'?ease(0,.17,p):stage==='done'?1:0;
    this.door.rotation.y=-1.86*doorOpen;
    this.steps.visible=!boarded||stage==='arrival';
    this.stairShade.visible=this.steps.visible;
    this.cart.visible=index<=at('boarding')||stage==='done';
    this.cartShade.visible=this.cart.visible;
    this.bag.visible=index<=at('loadingBag')||stage==='done';
    if(stage==='loadingBag'){
      bagLift.getPointAt(ease(0,1,p),this.bag.position);
      if(this.liftOrigin)this.bag.position.addScaledVector(this.liftOrigin.clone().sub(baggageRest),1-ease(0,.60,p));
      this.bag.rotation.z=-.22*Math.sin(Math.PI*p);
    }else if(!this.dragStart){this.bag.position.copy(baggageRest);this.bag.rotation.z=0;}
    this.clouds.position.x=Math.sin(time*.028)*1.4;
    this.planeShade.position.set(liftoff.x,.032,liftoff.z);
    this.planeShade.material.opacity=clamp(1-liftoff.y/6)*.88;
    this.planeShade.rotation.z=this.heading;this.planeShade.visible=liftoff.y<5.8;
    this.actors.forEach((a,i)=>{
      const walking=stage==='boarding'||stage==='exiting';
      let fraction=0;
      if(stage==='boarding')fraction=ease(i*.26,.62+i*.26,p);
      if(stage==='exiting')fraction=1-ease(.17+i*.18,.78+i*.18,p);
      const visible=(!boarded||stage==='exiting')&&fraction<.995;
      a.body.visible=visible; const shade=this.actorShades[i];shade.visible=visible;
      if(!visible)return;
      footpaths[i].getPointAt(fraction,a.body.position);
      if(walking){
        const d=footpaths[i].getTangentAt(fraction,V());
        a.body.rotation.y=stage==='exiting'?Math.atan2(-d.x,-d.z):Math.atan2(d.x,d.z);
      }else a.body.rotation.y=i?-.44:-.22;
      a.pose({clock:time,age:this.age,stage:walking&&fraction>.005?'entering':stage==='done'?'farewell':'greet',calm:!walking,speaking:false,phone:false});
      shade.position.set(a.body.position.x,.033,a.body.position.z);shade.material.opacity=1-clamp(a.body.position.y/.6);
    });
    this.frameCamera(stage,dt,p,liftoff);
  }

  frameCamera(stage,dt,p,position){
    const air=stage==='sky'||stage==='landing'||stage==='takingOff';
    let focus=V(.0,1.35,.45), width=8.9, min=8.9, offset=V(.40,.245,1);
    if(stage==='baggage'||stage==='loadingBag'){focus=V(-.38,1.14,.75);width=8.65;offset.set(.48,.235,1);}
    else if(['door','opening','board','boarding','arrival','exiting'].includes(stage)){
      focus=V(.98,1.22,.7);width=5.72;min=7.2;offset.set(.48,.20,1);
    }else if(air){
      const h=ease(.1,7,position.y);
      focus=V(position.x,position.y+1.15,position.z);width=8.8;min=8.9;
      offset.set(.36,.23+.22*h,1);
      // Moving from a terminal three-quarter shot to the forest aerial follows the actual vehicle.
      if(stage==='landing')offset.y+=.09*Math.sin(Math.PI*p);
    }
    const aspect=this.host.clientWidth/Math.max(1,this.host.clientHeight);
    const distance=Math.max(min,width/(2*Math.tan(T.MathUtils.degToRad(this.camera.fov/2))*aspect));
    this.desired.copy(offset.normalize()).multiplyScalar(distance).add(focus);
    const f=this.initialCamera||!this.hasFrame?1:(1-Math.exp(-dt*(air?9.2:4.6)));
    this.camera.position.lerp(this.desired,f);this.sight.lerp(focus,f);
    this.camera.lookAt(this.sight);this.camera.updateMatrixWorld();
    this.hasFrame=true;this.initialCamera=false;
  }

  metrics(){
    const stats=super.metrics();
    if(!this.ready)return stats;
    return {...stats,aircraft:{
      x:this.airplane.position.x,height:this.airplane.position.y,
      gearDown:this.gears.every(g=>g.visible && Math.abs(g.rotation.z)<.05),
      doorAngle:this.door.rotation.y, fanAngle:this.fans[0].rotation.x,
      visiblePassengers:this.actors.filter(a=>a.body.visible).length,
      suitcaseVisible:this.bag.visible
    }};
  }

  dispose(){
    super.dispose();
  }
}
