// All vehicles sample the same distance table exported alongside the two rail sweeps.
import * as T from './vendor/three.min.js';
import {TransportScene} from './transport-scene.js';
import {dressMeadow} from './transport-landscape.js';
import {HouseGuest} from './house-guests.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=(a,b,p)=>T.MathUtils.smoothstep(p,a,b);
const sat=x=>T.MathUtils.clamp(x,0,1);
const railStops=[-8.2,5.7,34.8];
const parkedX={coach:-12.5,freight:-16.0};
const spacing=[3.88,7.34];

class Centreline {
  constructor(xz){
    this.points=[];this.s=[0];
    for(let i=0;i<xz.length;i+=2){
      const p=vec(xz[i],0,xz[i+1]), n=this.points.length;
      if(n)this.s.push(this.s[n-1]+this.points[n-1].distanceTo(p));
      this.points.push(p);
    }
  }
  distance(x){
    const n=Math.floor(T.MathUtils.clamp((x-this.points[0].x)/.25,0,this.s.length-2));
    return T.MathUtils.lerp(this.s[n],this.s[n+1],(x-this.points[n].x)/.25);
  }
  sample(distance,lateral=0){
    let lo=0,hi=this.s.length-1;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(this.s[mid]<=distance)lo=mid;else hi=mid;}
    const a=this.points[lo],b=this.points[hi];
    const point=a.clone().lerp(b,sat((distance-this.s[lo])/(this.s[hi]-this.s[lo])));
    const heading=Math.atan2(a.z-b.z,b.x-a.x);
    point.x+=Math.sin(heading)*lateral;point.z+=Math.cos(heading)*lateral;
    return {point,heading};
  }
}
function softMap(smoke){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const lobes=smoke?[[28,31,23],[40,35,17],[25,22,14],[21,40,13]]:[[32,32,32]];
  for(const [x,y,r] of lobes){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,smoke?'rgba(255,245,222,.69)':'rgba(47,49,43,.64)');
    g.addColorStop(.56,smoke?'rgba(255,249,234,.46)':'rgba(48,48,43,.38)');
    g.addColorStop(1,smoke?'rgba(255,252,249,0)':'rgba(44,48,44,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;return map;
}

export class RailwayScene extends TransportScene {
  async load() {
    const world=await this.asset('optional/railway/railway-v21.glb');
    dressMeadow(world);
    const node=name=>world.getObjectByName(name);
    this.track=new Centreline(node('BluebirdValley').userData.trackXZ);
    this.stops=railStops.map(x=>this.track.distance(x));
    this.engine=node('Locomotive');
    this.cars={coach:node('Coach'),freight:node('Freight')};
    // Frame the siding itself. A loose wagon follows the child's finger and must
    // never pull the camera (and therefore the drop target) out from under it.
    const sidingPoints=[this.track.sample(this.stops[0]).point,
      ...Object.values(parkedX).map(x=>this.track.sample(this.track.distance(x),2.1).point)];
    this.sidingFocus=sidingPoints.reduce((sum,point)=>sum.add(point),vec()).multiplyScalar(1/sidingPoints.length);
    this.sidingFocus.y=1.05;
    this.dragBounds=new T.Box3().setFromPoints(sidingPoints).expandByScalar(2.2);
    this.gate=node('CoachGate');
    this.waiting=[-13.65,.35].map(x=>{
      const d=this.track.distance(x),point=this.track.sample(d,3.85).point;
      return {platform:point.setY(.14),crossing:this.track.sample(d,2.12).point.setY(.065)};
    });
    this.axles=[0,1,2].map(i=>node('DrivingAxle'+i));
    this.pilot=node('PilotAxle');this.rods=['L','R'].map(s=>node('PistonRod'+s));
    this.carAxles={};
    for(const [id,car] of Object.entries(this.cars)){
      this.bind(id,car);this.bind('go',car);this.bind('board',car);
      this.carAxles[id]=[0,1].map(i=>node(car.name+'Axle'+i));
    }
    for(const id of ['go','again'])this.bind(id,this.engine);
    const guests=await this.asset('optional/house/guests-v20.glb');
    this.actors=['bunny','fox'].map(id=>new HouseGuest(this.scene,guests,id));
    guests.visible=false;
    this.actors.forEach(a=>{a.body.scale.setScalar(.72);this.bind('board',a.body);});
    const map=softMap(false);
    this.shades=[this.engine,...Object.values(this.cars),...this.actors.map(a=>a.body)].map((o,i)=>{
      const shadow=new T.Mesh(new T.PlaneGeometry(i===0?5.15:i<3?3.90:1.03,i<3?1.95:.70),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
      shadow.rotation.x=-Math.PI/2;this.scene.add(shadow);return {shadow,o};
    });
    const steamMap=softMap(true);
    this.steam=Array.from({length:this.quality==='light'?4:8},()=>{
      const s=new T.Sprite(new T.SpriteMaterial({map:steamMap,transparent:true,depthWrite:false}));
      this.scene.add(s);return s;
    });
    // A brass target ring sits near the rear coupling of the last connected vehicle.
    this.socket=new T.Mesh(new T.TorusGeometry(.26,.029,8,30),new T.MeshStandardMaterial({color:0xffda63,emissive:0xdc8824,emissiveIntensity:.6,metalness:.3,roughness:.4}));
    this.socket.rotation.x=-Math.PI/2;this.scene.add(this.socket);
    this.sight=vec();this.ready=true;this.dirty=true;
    this.draw(0,0);
  }
  update(view){
    if(view.stage!==this.view?.stage || view.wagons?.length!==this.view?.wagons?.length){
      if(view.stage==='coupling')this.liftStart=this.dragPoint?.clone();
      if(view.stage!=='wagons')this.dragPoint=null;
    }
    super.update(view);
  }
  headDistance(stage,p){
    const [home,mid,end]=this.stops;
    if(stage==='done')return end;
    if(stage==='crossingRoute')return T.MathUtils.lerp(mid,end,smooth(0,1,p));
    if(['station','collecting','crossing'].includes(stage))return mid;
    if(stage==='travelling')return T.MathUtils.lerp(home,mid,smooth(0,1,p));
    return home;
  }
  poseRollingStock(o,d,offset=0){
    const rear=this.track.sample(d-.86,offset).point,front=this.track.sample(d+.86,offset).point;
    o.position.copy(rear).lerp(front,.5);
    o.rotation.y=Math.atan2(rear.z-front.z,front.x-rear.x);
  }
  draw(dt,time){
    if(!this.ready)return;
    const v=this.view||{},stage=v.stage||'wagons',order=v.wagons||[];
    const p=sat(this.age*1000/(v.duration||1));
    const head=this.headDistance(stage,p),travel=head-this.stops[0];
    this.poseRollingStock(this.engine,head);
    this.distance=head;this.carDistances={};
    const angle=-travel/.385;
    this.axles.forEach(a=>a.rotation.z=angle);this.pilot.rotation.z=-travel/.265;
    this.rods.forEach((r,i)=>{
      const phase=angle+i*Math.PI;
      r.position.x=.125*Math.cos(phase);r.position.y=.455+.125*Math.sin(phase);
    });
    const coupling=stage==='coupling'?order[order.length-1]:null;
    for(const [id,car] of Object.entries(this.cars)){
      const i=order.indexOf(id),park=this.track.distance(parkedX[id]);
      let d=park, offset=2.1;
      if(i!==-1){
        d=head-spacing[i];offset=0;
        if(coupling===id){
          const progress=i===0?smooth(.32,1,p):smooth(0,.62,p);
          d=T.MathUtils.lerp(park,d,progress);
          offset=2.1*(1-(i===0?smooth(0,.75,p):smooth(.45,1,p)));
        }
      }
      this.poseRollingStock(car,d,offset);this.carDistances[id]=d;
      if(coupling===id&&this.liftStart){
        const rest=this.track.sample(park,2.1).point;
        car.position.addScaledVector(this.liftStart.clone().sub(rest),1-smooth(0,.65,p));
      }
      if(stage==='wagons'&&this.dragId===id&&this.dragPoint)car.position.copy(this.dragPoint);
      for(const a of this.carAxles[id])a.rotation.z=-(d-park)/.29;
    }
    const next=this.track.sample(head-(order.length===0?2.18:spacing[order.length-1]+1.76));
    this.socket.position.copy(next.point);this.socket.position.y=.63+.035*Math.sin(time*3.1);
    this.socket.visible=stage==='wagons';
    this.positionGuests(stage,order,p,time);
    this.shades.forEach(({shadow,o},i)=>{
      shadow.visible=o.visible&&(i<3||o.position.y<.38);
      shadow.position.set(o.position.x,i<3?-.029:.006,o.position.z);
      shadow.rotation.z=o.rotation.y;
    });
    const moving=stage==='travelling'||stage==='crossingRoute';
    const chimney=this.engine.localToWorld(vec(.84,2.78,0));
    this.steam.forEach((s,i)=>{
      const life=(time*(moving?.56:.29)+i/this.steam.length)%1;
      s.position.copy(chimney);s.position.x-=life*(moving?2.75:.49);s.position.y+=life*(moving?1.14:1.55);
      s.position.z+=Math.sin(life*4+i)*.09;
      s.scale.setScalar(.18+.87*life);s.material.opacity=.48*Math.sin(Math.PI*life);
    });
    this.frameCamera(stage,dt,p);
  }
  positionGuests(stage,order,p,time){
    const boarding=stage==='boarding',collecting=stage==='collecting',coach=this.cars.coach;
    const open=boarding||collecting?smooth(0,.16,p)*(1-smooth(.84,1,p)):0;
    this.gate.rotation.y=-1.54*open;
    this.actors.forEach((a,i)=>{
      const seat=vec(i?.92:-.96,.985,.07),{platform,crossing}=this.waiting[i];
      const walking=i===0?boarding:collecting;
      const onboard=i===0?['platform','travelling','station','collecting','crossing','crossingRoute','done'].includes(stage):['crossing','crossingRoute','done'].includes(stage);
      let world,yaw;
      if(onboard){world=coach.localToWorld(seat);yaw=coach.rotation.y+.32;}
      else if(walking){
        // Cross at the planks, approach the open half-door, then climb its two actual steps.
        const path=[platform,crossing,coach.localToWorld(vec(0,.08,1.36)),
          coach.localToWorld(vec(0,.31,1.04)),coach.localToWorld(vec(0,.57,.85)),
          coach.localToWorld(vec(0,.82,.49)),coach.localToWorld(vec(seat.x,.85,.28)),coach.localToWorld(seat)];
        const timing=[0,.30,.48,.58,.67,.76,.89,1];
        const segment=Math.max(0,timing.findIndex((t,j)=>j>0&&p<=t)-1);
        const from=path[segment],to=path[segment+1],frac=(p-timing[segment])/(timing[segment+1]-timing[segment]);
        world=from.clone().lerp(to,sat(frac));
        const dx=to.x-from.x,dz=to.z-from.z;
        yaw=Math.atan2(dx,dz);
        if(segment===path.length-2){
          const target=coach.rotation.y+.32;
          yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*smooth(0,1,frac);
        }
      }else{world=platform;yaw=-.39;}
      a.body.position.copy(world);a.body.rotation.y=yaw;a.body.visible=true;
      a.pose({clock:time,age:this.age,stage:walking?'entering':stage==='done'?'farewell':onboard?'held':'greet',calm:!walking,phone:false,speaking:false});
    });
  }
  frameCamera(stage,dt,p){
    const e=this.engine.position,c=this.cars.coach.position;
    const assembling=['wagons','coupling'].includes(stage);
    const boarding=['passengers','boarding','station','collecting'].includes(stage);
    const closeTrain=stage==='travelling'||stage==='crossingRoute'||stage==='crossing'||stage==='platform'||stage==='done';
    const aspect=this.camera.aspect||1,viewWidth=assembling?(aspect<1?13.9:12.7):boarding?5.7:aspect<1?7.8:11.2;
    const fov=36,dist=Math.max(assembling?10.8:boarding?6.6:8.9,viewWidth/(2*Math.tan(T.MathUtils.degToRad(fov/2))*aspect));
    let focus=this.sidingFocus;
    let direction=vec(.34,.36,1);
    if(boarding){
      const actor=this.actors[['station','collecting'].includes(stage)?1:0];
      focus=c.clone().lerp(actor.body.position,.46);focus.y=1.19;
      direction=vec(.22,.21,1);
    }else if(closeTrain){
      focus=e.clone();focus.x-=aspect<1?1.55:3.0;focus.y=1.08;
      direction=vec(.52,.27,1);
      if(stage==='crossingRoute'){
        const river=smooth(.12,.31,p)*(1-smooth(.39,.58,p));
        direction.y+=.26*river;
        // Approach looks through the entrance from behind the train. Swing to the exit as it emerges.
        const approach=smooth(11,17,e.x)*(1-smooth(20.5,26,e.x));
        direction.x-=1.48*approach;
        direction.x+=.55*smooth(20,25,e.x);
        direction.y-=.08*approach;
        focus.x+=.86*approach;
      }
    }
    const target=direction.normalize().multiplyScalar(dist).add(focus);
    const t=this.hasFrame?1-Math.exp(-dt*6):1;
    this.camera.fov=fov;this.camera.updateProjectionMatrix();
    this.camera.position.lerp(target,t);this.sight.lerp(focus,t);this.camera.lookAt(this.sight);this.camera.updateMatrixWorld();
    this.hasFrame=true;
  }
  metrics(){
    const stats=super.metrics();
    if(!this.ready)return stats;
    const measure=(id,o,d)=>({id,x:o.position.x,z:o.position.z,distance:d,heading:o.rotation.y});
    const order=this.view?.wagons||[], head=measure('engine',this.engine,this.distance);
    const vehicles=[head,...order.map(id=>measure(id,this.cars[id],this.carDistances[id]))];
    const railError=Math.max(...vehicles.filter(v=>!(this.view.stage==='coupling'&&v.id===order[order.length-1])).map(v=>{
      const reference=this.track.sample(this.track.distance(v.x)).point;
      return Math.abs(reference.z-v.z);
    }));
    return {...stats,train:{head,vehicles,railError,landmark:head.x>=7&&head.x<=12.8?'bridge':head.x>=18.15&&head.x<=22.45?'tunnel':null}};
  }
  screen(point){
    const v=point.clone().project(this.camera),r=this.renderer.domElement.getBoundingClientRect();
    return {x:r.left+(1+v.x)*r.width/2,y:r.top+(1-v.y)*r.height/2};
  }
  project(id){
    if(!this.ready)return null;
    if(id==='drop')return this.screen(this.socket.position);
    if(id==='board'){
      const actor=this.actors[this.view.stage==='station'?1:0];
      return this.screen(actor.body.localToWorld(vec(0,1.06,0)));
    }
    const car=this.cars[id];
    if(car)return this.screen(car.localToWorld(vec(0,id==='coach'?1.03:1.12,.67)));
    if(id==='go'||id==='again')return this.screen(this.engine.localToWorld(vec(.17,1.36,.52)));
    return super.project(id);
  }
  drag(id,point,phase){
    if(!this.cars[id]||this.view.stage!=='wagons')return false;
    if(phase==='move'){
      const r=this.renderer.domElement.getBoundingClientRect(),ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(2*(point.x-r.left)/r.width-1,1-2*(point.y-r.top)/r.height),this.camera);
      // Project to the chosen side's track-bed plane; keep the wagon wheels on the ground.
      const p=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-.70),vec());
      if(p){this.dragId=id;this.dragPoint=p.setY(0).clamp(this.dragBounds.min,this.dragBounds.max);this.dirty=true;}
      return false;
    }
    const drop=this.project('drop');
    // Generous target proportional to the rendered size of a carriage.
    const right=this.screen(this.socket.position.clone().add(vec(1.22,0,0)));
    const radius=Math.max(38,Math.min(115,Math.hypot(right.x-drop.x,right.y-drop.y)));
    const ok=phase==='end'&&Math.hypot(point.x-drop.x,point.y-drop.y)<radius;
    if(!ok){this.dragId=null;this.dragPoint=null;}
    this.dirty=true;return ok;
  }
}
