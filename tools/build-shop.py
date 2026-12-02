"""Original V19 wooden toy shop assets. Blender 4.3; no changes to published V15/V18 assets."""
from pathlib import Path
exec(Path(__file__).with_name('build-models.py').read_text().split('\nbunny()')[0])
OUT=ROOT/'optional/shop';OUT.mkdir(parents=True,exist_ok=True)
reset();root=empty('ToyShop');wood=mat('Honey beech','#c88b48',.65);trim=mat('Cream wood','#ffdf9a');dark=mat('Grain','#98572e');green=mat('Sage','#369b78')
cube('Counter',(0,-1,.85),(5.5,4,.25),wood,root,.12)
for x in [-2.4,2.4]:
 cube('Carved leg',(x,0,.35),(.22,.9,.9),wood,root,.08);cube('Front leg',(x,-2.3,.35),(.22,.6,.9),wood,root,.08)
 for i in range(3):cube('Shelf',(x,1.4,1+i*.7),(1, .6,.12),wood,root,.04)
 cube('Shelf upright',(x,1.6,1.8),(1.2,.12,2.8),green,root,.12)
for i in range(15):curve('Wood grain',[(-2.5+i*.35,-.73,.85),(-2.4+i*.35,-.76,.9),(-2.25+i*.35,-.73,.96)],.008,dark,root)
cube('Floor',(0,0,-.04),(12,10,.12),trim,root,.1)
for i in range(12):cube('Floor seam',(-5.5+i,0,.025),(.015,9,.008),wood,root,.001)
export(root,'shop-v19.glb')
reset();root=empty('Toys');red=mat('Cherry enamel','#eb5548',.25,.5);blue=mat('Ocean enamel','#239bd0',.25,.5);gold=mat('Sun enamel','#ffbe27',.3,.4);cream=mat('Ivory','#fff1c8');rubber=mat('Tires','#263e49');metal=mat('Axles','#b7d5da')
for j,kind in enumerate(['ball','plane','car','block','train']):
 toy=empty('Toy_'+kind)
 if kind=='ball':
  uv('Ball',(0,0,0),(.38,.38,.38),red,toy)
  for rot in [(0,0,0),(math.pi/2,0,0),(0,math.pi/2,0)]:ring('Inlaid stripe',(0,0,0),.377,.015,cream,toy,rot)
 if kind=='block':
  cube('Rounded wooden block',(0,0,0),(.65,.65,.65),gold,toy,.09)
  for x in [-.12,.12]:uv('Inset dot',(x,-.33,0),(.06,.018,.06),blue,toy,16,10)
 if kind=='plane':
  uv('Sculpted fuselage',(0,0,0),(.65,.18,.2),blue,toy);cube('Curved main wing',(0,0,.03),(.35,1.4,.08),gold,toy,.14);cube('Tailplane',(.47,0,.08),(.24,.65,.06),red,toy,.08);cube('Fin',(.47,0,.22),(.26,.06,.36),red,toy,.08);uv('Cockpit',(-.12,0,.16),(.2,.14,.12),cream,toy);prop=empty('Propeller',(-.68,0,0),toy);cube('Propeller',(-.68,0,0),(.06,.08,.7),rubber,prop,.04)
 if kind in ['car','train']:
  cube('Chassis',(0,0,0),(1.05,.55,.18),red,toy,.1)
  if kind=='car':
   uv('Curved bonnet',(-.32,0,.15),(.4,.28,.16),blue,toy);cube('Cabin',(.12,0,.26),(.5,.46,.38),blue,toy,.13);cube('Windshield',(-.14,0,.3),(.04,.38,.22),cream,toy,.04)
  else:
   uv('Boiler',(-.23,0,.2),(.42,.24,.24),blue,toy);cube('Cab',(.32,0,.28),(.4,.52,.52),gold,toy,.06);cube('Cab roof',(.32,0,.58),(.55,.65,.08),red,toy,.06);cube('Chimney',(-.43,0,.5),(.12,.12,.3),rubber,toy,.04)
  for x in [-.35,.35]:
   for y in [-.31,.31]:
    wheel=empty('Wheel_'+str(x)+'_'+str(y),(x,y,-.1),toy);ring('Tire',(x,y,-.1),.13,.05,rubber,wheel,(math.pi/2,0,0));uv('Hub',(x,y*1.1,-.1),(.09,.03,.09),cream,wheel,16,10)
  for y in [-.18,.18]:uv('Headlamp',(-.53,y,.08),(.025,.06,.05),cream,toy,16,10)
 toy.parent=root
export(root,'toys-v19.glb')
