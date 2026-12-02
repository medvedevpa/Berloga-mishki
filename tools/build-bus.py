"""Author V18 meshes: Blender -b --python tools/build-bus.py. Reuses local craft helpers."""
from pathlib import Path
source=Path(__file__).with_name('build-models.py').read_text();exec(source[:source.index('\nbunny()')])
OUT=ROOT/'optional/bus';OUT.mkdir(parents=True,exist_ok=True)
def coach_loft(name,sections,m,parent):
    # A continuous rounded coach silhouette, authored from longitudinal cross-sections.
    verts=[];faces=[];n=40
    for x,width,bottom,top in sections:
        for k in range(n):
            a=k*math.tau/n;cy=math.cos(a);sz=math.sin(a)
            verts.append((x,width*math.copysign(abs(cy)**.45,cy),(top+bottom)/2+(top-bottom)/2*math.copysign(abs(sz)**.6,sz)))
    for i in range(len(sections)-1):
        for k in range(n):a=i*n+k;b=i*n+(k+1)%n;faces.append((a,b,b+n,a+n))
    faces.extend([tuple(range(n-1,-1,-1)),tuple((len(sections)-1)*n+k for k in range(n))])
    return surface(name,verts,faces,m,parent,1)

reset();root=empty('ForestBus');yellow=mat('Sunshine enamel','#ffbd32',.27,.6);cream=mat('Ivory trim','#fff0c9');blue=mat('Turquoise seats','#159bab',.65);rubber=mat('Tread rubber','#29313b');metal=mat('Brushed alloy','#b8ced7',.3,.5);dark=mat('Frames','#294650');glass=mat('Window glass','#b4efff',.1,.3);glass.diffuse_color=(.5,.85,.95,.18);p=glass.node_tree.nodes.get('Principled BSDF');p.inputs['Alpha'].default_value=.18;p.inputs['Transmission Weight'].default_value=.55;glass.surface_render_method='DITHERED'
cube('Chassis',(0,0,.7),(6.1,2.4,.4),dark,root,.2);coach_loft('Sculpted enamel coach',[(-3.2,.9,.95,1.45),(-3.08,1.15,.84,1.65),(-2.8,1.24,.82,1.68),(2.8,1.24,.82,1.68),(3.1,1.12,.88,1.6),(3.2,.9,1,1.4)],yellow,root);coach_loft('Arched canopy',[(-3.2,.9,2.73,2.86),(-3.05,1.18,2.72,3.04),(-2.8,1.28,2.72,3.12),(2.8,1.28,2.72,3.12),(3.1,1.15,2.73,3.02),(3.2,.9,2.74,2.86)],yellow,root)
for side in [-1,1]:
 cube('Belt',(0,side*1.24,1.55),(6.05,.08,.16),cream,root,.03);cube('Lower turquoise stripe',(0,side*1.24,1.02),(5.8,.05,.1),blue,root,.025)
 for x in [-2.9,-1.7,-.3,1.1,2.85]:cube('Window pillar',(x,side*1.2,2.2),(.1,.14,1.25),yellow,root,.04)
 for x in [-2.25,-1,.4,2]:cube('Glazing',(x,side*1.205,2.22),(1.2,.035,1),glass,root,.04)
 for x in [-1.4,0,1.4]:
  cube('Seat cushion',(x,side*.65,1.25),(.7,.7,.2),blue,root,.1);cube('Seat back',(x+.32,side*.65,1.65),(.16,.76,.85),blue,root,.1)
 for x in [-1.95,1.95]:
  wheel=empty('Wheel_'+str(x)+'_'+str(side),(x,side*1.25,.65),root)
  ring('Tire',(x,side*1.25,.65),.47,.16,rubber,wheel,(math.pi/2,0,0));ring('Rim',(x,side*1.39,.65),.28,.08,metal,wheel,(math.pi/2,0,0))
  uv('Hub cap',(x,side*1.42,.65),(.29,.06,.29),metal,wheel,32,16)
  for bolt in range(5):
   a=bolt*math.tau/5;uv('Wheel bolt',(x+math.sin(a)*.18,side*1.485,.65+math.cos(a)*.18),(.035,.025,.035),cream,wheel,12,8)
  for i in range(12):
   a=i*math.tau/12;cube('Tread',(x+math.sin(a)*.59,side*1.25,.65+math.cos(a)*.59),(.13,.25,.07),rubber,wheel,.02).rotation_euler[1]=a
 cube('Mirror arm',(-2.7,side*1.45,2.3),(.08,.5,.08),metal,root,.03);cube('Mirror',(-2.72,side*1.7,2.35),(.22,.15,.4),dark,root,.08)
for x in [-3.02,3.02]:cube('End glass',(x,0,2.15),(.04,2.12,1.05),glass,root,.08)
for y in [-.8,.8]:
 light=mat('Lamp'+str(y),'#fff4ad',.2);p=light.node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(1,.8,.25,1);p.inputs['Emission Strength'].default_value=1.5
 uv('Headlight',(-3.1,y,1.2),(.08,.22,.16),light,root)
cube('Bumper',(-3.2,0,.9),(.18,2.25,.2),cream,root,.08)
cube('Radiator inset',(-3.19,0,1.25),(.06,.8,.25),dark,root,.08)
for z in [1.18,1.25,1.32]:cube('Grille louvre',(-3.235,0,z),(.04,.66,.025),metal,root,.01)
for side in [-1,1]:
 uv('Amber indicator',(-3.16,side*.95,1.5),(.05,.13,.06),mat('Amber enamel'+str(side),'#ff852a',.25,.6),root,20,12)
 curve('Windshield wiper',[(-3.08,side*.65,1.78),(-3.11,side*.52,2.12),(-3.12,side*.35,2.24)],.025,dark,root)
cube('Driver console',(-2.5,0,1.7),(.6,2,.17),dark,root,.07)
ring('Steering wheel',(-2.25,-.6,1.94),.23,.035,dark,root,(0,.6,0))
for x in [-2.6,-1.9,-1.2,-.5,.2,.9,1.6,2.3]:cube('Roof seam',(x,0,3.08),(.024,1.7,.015),cream,root,.006)
# Real hinged leaves, independent of body and glazing.
for i in [-1,1]:
 x=-1.9+i*.42;hinge=empty('Door'+str(i),(x+i*.39,-1.29,1.6),root);cube('Door lower panel',(x,-1.3,1.2),(.78,.09,.5),yellow,hinge,.06);cube('Door pane',(x,-1.3,2.04),(.68,.035,1.25),glass,hinge,.04)
 for edge in [-1,1]:cube('Door stile',(x+edge*.35,-1.32,1.95),(.07,.1,1.6),yellow,hinge,.025)
 cube('Door top rail',(x,-1.32,2.72),(.78,.1,.09),yellow,hinge,.025)
 cube('Handle',(x-i*.22,-1.39,1.6),(.05,.06,.3),metal,hinge,.025)
export(root,'bus-v18.glb')
# Two original stylised passengers with articulated bodies; not Matvey.
for species in ['rabbit','fox']:
 reset();root=empty(species);fur=mat('Fur','#e4c8a8' if species=='rabbit' else '#df792b',.85);white=mat('Cream','#fff2d6',.8);black=mat('Eyes','#202a37',.15);pink=mat('Inner ears','#f3b4a0');cloth=mat('Jacket','#8d59b5' if species=='rabbit' else '#43a9a0')
 uv('Body',(0,0,.7),(.35,.25,.5),cloth,root);head=empty('Head',(0,0,1.3),root);uv('Head',(0,0,1.3),(.4,.32,.38),fur,head);uv('Muzzle',(0,-.27,1.18),(.27,.16,.17),white,head);uv('Nose',(0,-.43,1.25),(.07,.06,.055),black,head)
 for side in [-1,1]:
  uv('Sclera',(side*.16,-.285,1.42),(.105,.055,.13),white,head)
  iris=mat('Iris'+str(side),'#683c20',.2,.5);uv('Iris',(side*.16,-.334,1.43),(.069,.025,.095),iris,head);uv('Pupil',(side*.16,-.356,1.43),(.042,.013,.065),black,head);uv('Glint',(side*.14,-.369,1.47),(.022,.008,.027),white,head)
  curve('Eyebrow',[(side*.08,-.285,1.57),(side*.16,-.3,1.59),(side*.24,-.26,1.57)],.015,fur,head)
  uv('Cheek',(side*.25,-.29,1.29),(.09,.025,.045),pink,head)
  for toe in [-1,0,1]:curve('Toe seam',[(side*.2+toe*.045,-.36,.15),(side*.2+toe*.045,-.32,.2)],.006,white,root)
  uv('Ear',(side*.25,0,1.85 if species=='rabbit' else 1.65),(.12,.11,.44 if species=='rabbit' else .23),fur,head);uv('Inner',(side*.25,-.085,1.87 if species=='rabbit' else 1.67),(.065,.04,.32 if species=='rabbit' else .13),pink,head)
  foot=empty('Foot'+str(side),(side*.2,-.12,.15),root);uv('Foot',(side*.2,-.12,.15),(.17,.28,.13),fur,foot);uv('Arm',(side*.35,0,.72),(.13,.15,.34),fur,root)
 curve('Smile',[(-.12,-.405,1.18),(0,-.433,1.13),(.12,-.405,1.18)],.012,black,head)
 for i in range(3):uv('Jacket button',(0,-.255,.5+i*.14),(.025,.018,.025),white,root,12,8)
 curve('Pocket seam',[(-.21,-.23,.62),(-.21,-.26,.5),(-.06,-.27,.5),(-.06,-.26,.62)],.008,white,root)
 if species=='fox':
  # Continuous pointed ear surfaces and a tapered ivory muzzle distinguish the fox.
  for side in [-1,1]:
   surface('Fox ear',[(side*.15,-.02,1.6),(side*.42,0,1.64),(side*.36,.02,1.98),(side*.29,-.13,1.72)],[(0,1,3),(1,2,3),(2,0,3),(0,2,1)],fur,head,2)
  uv('Fox tail tip',(.3,.64,.5),(.22,.24,.2),white,root)
 uv('Tail',(.3,.28,.5),(.18,.22,.17) if species=='rabbit' else (.3,.55,.25),white if species=='rabbit' else fur,root);export(root,species+'-v18.glb')
reset();root=empty('ForestRoute');grass=mat('Moss','#78b844');leafmat=mat('Leaves','#3b9949');trunk=mat('Bark','#986239');wood=mat('Honey wood','#d6a15f');road=mat('Warm road','#c7b18b');red=mat('Roof','#c46540');white=mat('Petals','#fff2cc')
cube('Ground',(0,0,-.2),(100,70,.3),grass,root,.2);cube('Road',(0,0,0),(38,4,.12),road,root,.2)
gold=mat('Flower pollen','#f8b51f');pink=mat('Pink petals','#ec66a1');mint=mat('Young leaves','#79c943');deep=mat('Leaf shade','#237947');water=mat('Brook','#38b9d1',.16,.5);stone=mat('River stones','#a6b0a1');barklight=mat('Bark ridge','#ba8050')
cube('Brook',(5.3,0,-.01),(2.2,24,.08),water,root,.2)
for x in [-13,-3,7,15]:
 for y in [6,10]:
  cube('Tree trunk',(x,y,1.6),(.45,.5,3.2),trunk,root,.15)
  for side in [-1,1]:curve('Oak branch',[(x,y,1.4),(x+side*.4,y,2.6),(x+side*1.05,y+.1,3.3)],.13,trunk,root)
  for ridge in range(4):curve('Bark grain',[(x-.2+ridge*.13,y-.255,.2),(x-.17+ridge*.1,y-.258,1.4),(x-.2+ridge*.12,y-.25,2.8)],.014,barklight,root)
  for a in range(7):
   o=uv('Sculpted leafy crown',(x+math.sin(a*2.4)*.85,y+math.cos(a*2.4)*.7,3+a%3*.35),(1.1,1,.95),[leafmat,mint,deep][a%3],root,24,16)
   for v in o.data.vertices:
    fac=1+.07*math.sin(v.co.x*11+v.co.z*9)*math.cos(v.co.y*8);v.co*=fac
  for a in range(12):
   angle=a*2.4;leaf_pos=(x+math.sin(angle)*1.3,y+math.cos(angle)*1.2,3.1+(a%3)*.3);leaf('Oak tip',leaf_pos,.38,.16,angle,mint,root)
 for i in range(5):uv('Bush',(x+i*.35,3,.3),(.5,.4,.5),leafmat,root,16,10)
for x in [-11,0,11]:
 cube('Stop post',(x,2,1.3),(.18,.18,2.6),wood,root,.03);cube('Stop board',(x,2,2.5),(1.5,.16,.7),wood,root,.12)
 cube('Cottage',(x+2,6,1),(2.3,2,2),wood,root,.15)
 for side in [-1,1]:
  o=cube('Pitched roof',(x+2+side*.65,6,2.3),(1.8,2.5,.18),red,root,.04);o.rotation_euler[1]=side*.6
 cube('Door',(x+2,4.97,.8),(.65,.08,1.5),trunk,root,.1)
 # Crafted cottage with plank joints, window casing, tiles, and a door knob.
 for z in [.3,.65,1,1.35,1.7]:cube('Siding seam',(x+2,4.96,z),(2.05,.015,.025),barklight,root,.006)
 ring('Window frame',(x+2.7,4.9,1.35),.25,.045,white,root,(math.pi/2,0,0));uv('Window glass',(x+2.7,4.91,1.35),(.22,.03,.22),water,root)
 cube('Window cross',(x+2.7,4.86,1.35),(.035,.04,.43),white,root,.01);cube('Window cross',(x+2.7,4.86,1.35),(.43,.04,.035),white,root,.01)
 uv('Door knob',(x+2.19,4.9,.8),(.05,.04,.05),gold,root,16,10)
 for i in range(18):
  xx=x-2.7+(i%9)*.58;yy=2.8+(i//9)*.65;zz=.25+(i%3)*.06
  curve('Flower stem',[(xx,yy,.02),(xx+.03,yy,zz)],.015,leafmat,root)
  flower((xx,yy-.03,zz),.17,white if i%3 else pink,gold,root)
  leaf('Garden leaf',(xx,yy,.08),.24,.09,i*2.3,mint,root)
for x in range(-16,20,2):
 for side in [-1,1]:
  for k in range(3):uv('Road cobble',(x+k*.28,side*2.1,.04),(.18,.15,.1),stone,root,12,8)
  for k in range(3):leaf('Grass blade',(x+k*.18,side*2.45,.01),.35,.04,k*1.8,mint,root)
for side in [-1,1]:
 for k in range(7):uv('Brook pebble',(4.05+(k%2)*2.5,side*(3+k*.8),.04),(.27,.2,.18),stone,root,16,10)
for i in range(12):cube('Bridge plank',(4+i*.22,0,.13),(.19,3.6,.12),wood,root,.015)
for side in [-1,1]:curve('Bridge rail',[(4,side*1.9,.45),(5.2,side*1.9,.8),(6.5,side*1.9,.45)],.06,wood,root)
export(root,'route-v18.glb')
