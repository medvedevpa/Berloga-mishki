// The Blender actors use articulated transforms. All pose offsets are relative to the authored rest pose.
import * as T from './vendor/three.min.js';

const prefixes = {bunny:'Rabbit', fox:'Fox', duck:'Duck'};
const clamp = T.MathUtils.clamp;
const smooth = (from, to, value) => T.MathUtils.smoothstep(value, from, to);
const origin = new T.Vector3();
const rotation = new T.Quaternion();
const scale = new T.Vector3();

// Blender and glTF can express the same authored transform in different local axes.
// Insert a Y-up pivot at the joint and retain every original mesh transform.
export function worldPivot(source) {
  const parent = source.parent;
  const joint = new T.Group();
  joint.name = source.name + 'Animation';
  parent.add(joint);
  parent.updateWorldMatrix(true, false);
  source.getWorldPosition(origin);
  joint.position.copy(parent.worldToLocal(origin));
  joint.quaternion.copy(parent.getWorldQuaternion(rotation)).invert();
  parent.getWorldScale(scale);
  joint.scale.set(1/scale.x, 1/scale.y, 1/scale.z);
  const animation=new T.Group();
  animation.name=source.name+'Pose';
  joint.add(animation);
  animation.attach(source);
  return animation;
}

export class HouseGuest {
  constructor(scene, library, id) {
    this.id = id;
    const prefix = prefixes[id];
    this.body = new T.Group();
    this.body.name = id + 'Actor';
    scene.add(this.body);
    const model = library.getObjectByName('Guest' + prefix);
    if (!model) throw Error('Нет модели гостя ' + id);
    this.body.attach(model);
    this.joints = {};
    for (const name of ['Torso','Head','Tail','Jaw','ArmL','ArmR','LegL','LegR','EyeL','EyeR','EarL','EarR','IrisL','IrisR']) {
      const node = model.getObjectByName(prefix + name);
      if (node) this.joints[name] = worldPivot(node);
    }
    this.grip = model.getObjectByName(prefix + 'GripR');
    this.body.userData.hit = 'guest';
    this.phase = {bunny:.4, fox:2.4, duck:4.7}[id];
  }
  layer(number) {
    if (this.layerNumber === number) return;
    this.body.traverse(node => node.layers.set(number));
    this.layerNumber = number;
  }
  pose({clock, age, stage, phone, calm, speaking, toy}) {
    const j = this.joints, duck = this.id === 'duck', fox = this.id === 'fox';
    const cycle = age * (duck ? 10 : fox ? 8.3 : 7);
    const walk = stage === 'entering' || (stage === 'leaving' && age < 1.65);
    const waving = ['greet','farewell','hello','bye'].includes(stage);
    const activity = stage === 'playing' || stage === 'showing';
    const envelope = waving ? (1-smooth(.95,1.9,age)) * smooth(0,.27,age) : 0;
    const waiting = !walk && !activity;
    const breath = Math.sin(clock*1.65+this.phase);
    const look = Math.sin(clock*.58+this.phase);
    const step = walk ? Math.sin(cycle) : 0;
    const bow = activity ? Math.sin(Math.PI * smooth(0,phone?1.75:2.8,age)) : 0;
    // The paw reaches forward for an offered toy. A second paw steadies the torso.
    const show = stage === 'showing' ? smooth(0,.62,age)*(1-smooth(1.32,1.75,age)) : 0;
    if (j.Torso) {
      j.Torso.rotation.x = .18*bow + step*.024;
      j.Torso.rotation.z = step*(duck?.10:.034) + (waiting?.009*breath:0);
      j.Torso.position.y = .012*breath;
    }
    if (j.Head) {
      j.Head.rotation.x = waiting ? -.03+.025*breath : .21*bow;
      j.Head.rotation.y = (calm ? .018 : .055)*look + (activity ? (toy==='ball'?-.18:.17)*bow:0);
      j.Head.rotation.z = envelope*.08+(waiting ? .035*look : step*-.03);
    }
    if (j.Jaw) j.Jaw.rotation.x = speaking ? .075+.068*Math.sin(clock*13) : envelope*.035;
    // Short blinks have smooth lids and a slightly different rhythm for each actor.
    const phase=(clock+this.phase)%4.7;
    const blink=1-.91*Math.sin(Math.PI*clamp(phase/.19,0,1));
    for (const side of ['L','R']) {
      const dir = side === 'R' ? 1 : -1;
      const arm=j['Arm'+side], leg=j['Leg'+side], ear=j['Ear'+side], eye=j['Eye'+side], iris=j['Iris'+side];
      if (arm) {
        const wave = side === 'R' ? envelope : 0;
        arm.rotation.z=dir*(wave*(1.75+.22*Math.sin(age*12)) + (side==='R'?.15:.10)*bow + show*.13);
        arm.rotation.x=step*dir*.32 - (side==='R'?.88:.21)*bow - wave*.34 - (side==='R'?show*.42:0);
      }
      if (leg) {
        leg.rotation.x=step*dir*(fox?.40:duck?.32:.37);
        leg.rotation.z=duck ? dir*Math.abs(step)*.075 : 0;
      }
      if (ear) {
        ear.rotation.z=dir*(Math.sin(clock*1.1+this.phase)*.025 + envelope*.08);
        ear.rotation.x=(walk ? .065*step:0) - (waiting?.025:0);
      }
      if (eye) eye.scale.y = blink;
      if (iris) {
        iris.position.x = iris.userData.restX ?? (iris.userData.restX=iris.position.x);
        iris.position.x += .009*look;
      }
    }
    if (j.Tail) {
      j.Tail.rotation.y=Math.sin(clock*(fox?2.1:1.55)+this.phase)*(fox?.18:.07);
      j.Tail.rotation.x=step*.06;
    }
  }
}
