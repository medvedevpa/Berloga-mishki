// Fine brush strokes break up the close meadow. Both valleys share the same deterministic tile.
import * as T from './vendor/three.min.js';

export function dressMeadow(root) {
  const field=root.getObjectByProperty('name','Alpine meadow');
  let material=field?.material;
  if(!material)root.traverse(n=>{if(n.material?.name==='Alpine meadow')material=n.material;});
  if(!material)return;
  const size=256, canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const c=canvas.getContext('2d');
  c.fillStyle='#f2f1dc';c.fillRect(0,0,size,size);
  let seed=514740;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<2300;i++){
    const x=random()*size,y=random()*size,w=.3+random()*1.5,h=1+random()*4;
    const tint=random()>.42?'113,135,87':'253,243,173';
    c.fillStyle='rgba('+tint+','+(.10+random()*.25)+')';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-.6,y-h*.5,x+w*.85,y-h);
    c.quadraticCurveTo(x+w*.6,y-h*.4,x+w,y);c.fill();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;material.map=tex;material.needsUpdate=true;
}
