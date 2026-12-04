"""Build the V20 playhouse. Run: blender -b -t 2 -P tools/build-house.py
Original low-poly solids with analytic smooth normals, grain UVs and authored textiles.
All modelling coordinates below are in game convention: x right, y up, z to the child.
"""
import math
import random
import runpy
import tempfile
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'optional/house'
OUT.mkdir(exist_ok=True, parents=True)
scratch = tempfile.TemporaryDirectory()
texture_dir = Path(scratch.name)
runpy.run_path(str(Path(__file__).with_name('build-house-textures.py')))['make_textures'](texture_dir,ROOT)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
rng = random.Random(2020)
TAU = math.tau


def rgb(code):
    srgb=[int(code[i:i+2],16)/255 for i in (0,2,4)]
    return [n/12.92 if n <= .04045 else ((n+.055)/1.055)**2.4 for n in srgb]


def surface(name, color, rough=.7, metallic=0, texture=None, gain=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb(color),1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metallic
    if texture:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.load(str(texture_dir/texture),check_existing=True)
        if gain:
            from PIL import Image
            import numpy as np
            image=Image.open(texture_dir/texture).convert('RGB')
            tint=np.asarray(image,dtype=float)*np.array(gain)[None,None,:]**(1/2.2)
            tinted=texture_dir/(name.split(' ')[0]+'-tinted.jpg')
            Image.fromarray(np.uint8(np.clip(tint,0,255))).save(tinted,quality=92)
            tex.image=bpy.data.images.load(str(tinted),check_existing=True)
        m.node_tree.links.new(tex.outputs['Color'],p.inputs['Base Color'])
        if texture.endswith('png'):
            m.node_tree.links.new(tex.outputs['Alpha'],p.inputs['Alpha'])
            m.surface_render_method='DITHERED'
    return m


grain=surface('Honey oak • aligned growth rings','ffffff',texture='grain.jpg')
maple=surface('Maple end grain','ffffee',texture='grain.jpg',gain=(1,.87,.70))
walnut=surface('Walnut joinery','ffffff',texture='grain.jpg',gain=(.47,.31,.217))
doorwood=surface('Blue spruce paint / grain','ffffff',.42,texture='grain.jpg',gain=(.035,.365,.475))
rootbeer=surface('Deep cocoa','53362c')
ink=surface('Blue spruce shadow','18494c',.48)
green=surface('Blue spruce enamel','197e80',.39)
mint=surface('Turquoise edging','61c6b1',.39)
ivory=surface('Vanilla lacquer','fff0c8',.52)
brass=surface('Satin antique brass','dca251',.28,.45)
yellow=surface('Sunflower lacquer','edb83c',.38)
red=surface('Vermilion enamel','dc614b',.43)
linen=surface('Oat linen','e1bd87',.9)
pink=surface('Terracotta cotton','d57362',.9)
sage=surface('Sage cotton','8cad7e',.86)
leaves=surface('Emerald foliage','52864d',.87)
pine=surface('Deep foliage','326e62',.8)
petal=surface('Sunlit petal','ffdc83',.7)
paper=surface('Botanical wallpaper','fff0cb',texture='paper.jpg')
rug=surface('Woven cottage rug','f6b985',.92,texture='woven.jpg')
forest=surface('Far forest illustration V14','ffffff',.92,texture='view.jpg')
shadow=surface('Contact penumbra','5a3b24',.95,texture='shade.png')
creamfur=surface('Cream on contact keys','fff0d3',.57)
fur=surface('Biscuit on contact keys','d5a779',.62)
orange=surface('Tangerine enamel','e28245',.42)
black=surface('Glossy dark eyes','38251f',.2)
glass=surface('Phone screen glass','154e62',.30,.16)


def blender(v):
    x,y,z=v
    return (x,-z,y)


origins={}
def group(name, world=(0,0,0), parent=None):
    g=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(g)
    g.parent=parent
    origins[g]=Vector(world)
    g.location=blender(origins[g]-origins.get(parent,Vector((0,0,0))))
    return g


house=group('House')
parts=defaultdict(lambda: [[],[],[],[]])


def patch(owner,material,positions,normals,uvs,faces):
    points,ns,coords,indices=parts[(owner,material)]
    start=len(points)
    points.extend(blender(Vector(p)-origins[owner]) for p in positions)
    ns.extend(blender(n) for n in normals)
    coords.extend(uvs)
    indices.extend(tuple(start+i for i in face) for face in faces)


def grid(owner, m, rows, cols, vertex, flip=False):
    pos=[];norm=[];uv=[];fs=[]
    for j in range(rows):
        for i in range(cols):
            p,n,tex=vertex(i,j)
            pos.append(p);norm.append(n);uv.append(tex)
    for j in range(rows-1):
        for i in range(cols-1):
            a=j*cols+i
            face=(a,a+1,a+1+cols,a+cols)
            fs.append(face[::-1] if flip else face)
    patch(owner,m,pos,norm,uv,fs)


def panel(owner,m,center,extent,r=.02,wood_axis=None,uv_scale=None):
    """Filleted box. Exact flat normals across panels; round the edge without rounding the face."""
    half=Vector(extent)*.5
    base=Vector(center)
    radius=min(r,min(half)*.81)
    # A few chamfer samples only around the silhouette keep long timber economical.
    inner=[a-radius for a in half]
    shift=rng.random() if wood_axis is not None else 0
    for axis,one,two in ((0,1,2),(1,2,0),(2,0,1)):
        direction=wood_axis if wood_axis in (one,two) else one if half[one]>=half[two] else two
        cross=one+two-direction
        for sign in (-1,1):
            def values(k):
                h=half[k]; d=inner[k]
                return [-h,-d,d,h]
            xx=values(one); yy=values(two)
            def vertex(i,j):
                p=Vector((0,0,0))
                p[axis]=sign*half[axis];p[one]=xx[i];p[two]=yy[j]
                q=Vector([min(a,max(-a,b)) for a,b in zip(inner,p)])
                n=(p-q).normalized()
                pt=q+n*radius
                if m==paper:
                    uv=((base.x+pt.x)/1.18,(base.y+pt.y)/1.18)
                elif wood_axis is not None:
                    uv=(pt[direction]/(uv_scale or 2.45)+shift,pt[cross]/.58+.47+shift)
                else:
                    uv=(pt[one]/(2*half[one])+.5,pt[two]/(2*half[two])+.5)
                return base+pt,n,uv
            grid(owner,m,4,4,vertex,flip=sign<0)


def ellipsoid(owner,m,p,scale,seg=16,rings=9,tilt=0):
    c=Vector(p); a,b,d=scale
    sn,cs=math.sin(tilt),math.cos(tilt)
    def rotate(v):
        return Vector((v[0]*cs-v[1]*sn,v[0]*sn+v[1]*cs,v[2]))
    def vertex(i,j):
        theta=TAU*i/seg;phi=-math.pi/2+math.pi*j/rings
        unit=(math.sin(theta)*math.cos(phi), math.sin(phi), math.cos(theta)*math.cos(phi))
        n=Vector((unit[0]/a,unit[1]/b,unit[2]/d)).normalized()
        return c+rotate((a*unit[0],b*unit[1],d*unit[2])),rotate(n),(i/seg,j/rings)
    grid(owner,m,rings+1,seg+1,vertex)


def tube(owner,m,points,r,sides=8):
    path=[Vector(p) for p in points]
    if len(path)<2:return
    def vertex(i,j):
        prev=path[max(0,j-1)]; nxt=path[min(len(path)-1,j+1)]
        direction=(nxt-prev).normalized()
        ref=Vector((0,0,1)) if abs(direction.z)<.88 else Vector((1,0,0))
        one=direction.cross(ref).normalized(); two=direction.cross(one)
        theta=TAU*i/sides
        normal=math.cos(theta)*one+math.sin(theta)*two
        return path[j]+r*normal,normal,(i/sides,j/(len(path)-1))
    grid(owner,m,len(path),sides+1,vertex)


def bead(owner,m,center,rx,ry,r,seg=32,depth=0):
    x,y,z=center
    tube(owner,m,[(x+rx*math.cos(TAU*i/seg),y+ry*math.sin(TAU*i/seg),z+depth*math.sin(TAU*i/seg)) for i in range(seg+1)],r)


def disc(owner,m,c,rx,rz,a=0):
    x,y,z=c
    # Carpet texture is laid out edge to edge across the ellipse.
    pts=[(x,y,z)]
    tex=[(.5,.5)]
    for i in range(65):
        t=TAU*i/64
        pts.append((x+rx*math.cos(t),y,z+rz*math.sin(t)))
        tex.append((.5+.5*math.cos(t),.5+.5*math.sin(t)))
    patch(owner,m,pts,[(0,1,0)]*len(pts),tex,[(0,i+2,i+1) for i in range(64)])


def picture(owner,m,center,width,height):
    x,y,z=center
    pts=[(x-width/2,y-height/2,z),(x+width/2,y-height/2,z),
         (x+width/2,y+height/2,z),(x-width/2,y+height/2,z)]
    patch(owner,m,pts,[(0,0,1)]*4,[(0,0),(1,0),(1,1),(0,1)],[(0,1,2,3)])


def contact(x,z,rx,rz,y=.024):
    disc(house,shadow,(x,y,z),rx,rz)


def frame(owner,m,x,y,z,w,h,thick,depth):
    panel(owner,m,(x,y-h/2,z),(w+thick,thick,depth),thick*.3,0)
    panel(owner,m,(x,y+h/2,z),(w+thick,thick,depth),thick*.3,0)
    for side in (-1,1):
        panel(owner,m,(x+side*w/2,y,z),(thick,h+thick,depth),thick*.3,1)


def flower(owner,x,y,z,s):
    for i in range(7):
        a=TAU*i/7
        ellipsoid(owner,ivory,(x+s*.57*math.cos(a),y+s*.57*math.sin(a),z),(.38*s,.19*s,.13*s),10,5,a)
    ellipsoid(owner,yellow,(x,y,z+.004),(s*.31,s*.31,s*.23),12,6)


def plant(owner,x,y,z,s):
    ellipsoid(owner,red,(x,y+.135*s,z),(.15*s,.145*s,.14*s))
    bead(owner,brass,(x,y+.235*s,z),.14*s,.025*s,.014*s)
    for i,(dx,dy) in enumerate([(-.18,.52),(.11,.61),(.22,.45),(-.07,.62),(.01,.44)]):
        tube(owner,pine,[(x,y+.22*s,z),(x+dx*.5*s,y+.37*s,z),(x+dx*s,y+dy*s,z)],.011*s,6)
        ellipsoid(owner,leaves if i%2 else sage,(x+dx*.75*s,y+(dy-.06)*s,z),(.042*s,.103*s,.025*s),10,6,-dx*2.9)
        if i<2: flower(owner,x+dx*s,y+dy*s,z+.015*s,.071*s)

# Real openings in all wall layers. The window and the door reveal the same forest.
picture(house,forest,(0,2.4,-5.7),15.9,8.2)
panel(house,sage,(0,-.045,-4.2),(8.8,.07,3.8),.02)
for i in range(11):
    z=-2.62+i*.56
    for j in range(4):
        x=-5.25+3.40*j+(i%2)*1.15
        panel(house,grain if (i+j)%3 else maple,(x,-.027,z),(3.39,.06,.554),.012,0)
for i in range(2):
    # Side walls are only visible in wider frames. Board-and-batten extends into the foreground.
    x=(-1 if i==0 else 1)*4.18
    panel(house,paper,(x,2.9,.25),(.16,5.8,6),.02)
    for j in range(12):
        panel(house,maple,(x+(.07 if i==0 else -.07),.51,-2.46+j*.5),(.12,1.02,.49),.01,1)
    panel(house,walnut,(x,.99,.25),(.22,.12,6),.03,2)

def wall_section(x0,x1,y0,y1):
    if x1<=x0 or y1<=y0:return
    panel(house,paper,((x0+x1)/2,(y0+y1)/2,-2.73),(x1-x0,y1-y0,.19),.008)
    if y0<.99:
        high=min(y1,.99); n=max(1,round((x1-x0)/.29)); w=(x1-x0)/n
        for i in range(n):
            x=x0+(i+.5)*w
            panel(house,maple,(x,(high+y0)/2,-2.58),(w-.006,high-y0,.1),.012,1)
        for h,t in [(.09,.16),(.94,.1),(1.02,.04)]:
            if y0<=h<=y1:
                panel(house,walnut if h<1 else brass,((x0+x1)/2,h,-2.51),(x1-x0,t,.11),.019,0)

for bounds in [(-4.2,-1.54,0,5.8),(-1.54,.24,2.85,5.8),(.24,.54,0,5.8),(.54,2.97,0,1.12),(.54,2.97,2.86,5.8),(2.97,4.2,0,5.8)]:
    wall_section(*bounds)

# Crown, rafters, hand-routed trim and skirting frame the stage.
for h,d,m in [(3.30,.14,walnut),(3.19,.05,maple),(4.1,.20,walnut)]:
    panel(house,m,(0,h,-2.51),(8.5,d,.24),.03,0)
for x in (-3.92,-2.65,.42,3.2,4.02):
    panel(house,walnut,(x,3.78,-2.55),(.12,.95,.18),.022,1)
for x in (-4.08,4.08):
    panel(house,walnut,(x,1.69,-2.52),(.21,3.32,.19),.028,1)

# Entry door. Only DoorPivot children move. Jamb reveal and hinge knuckles stay attached.
hinge_x=-1.52
door=group('DoorPivot',(hinge_x,0,-2.55),house)
cx=-.65
for x in (-1.62,.33):
    panel(house,walnut,(x,1.41,-2.54),(.19,2.95,.32),.040,1)
    panel(house,maple,(x,1.46,-2.34),(.095,3.01,.07),.027,1)
    panel(house,walnut,(x,.145,-2.49),(.26,.26,.38),.034,1)
for yy,ww,hh in [(2.93,2.18,.21),(3.045,2.30,.082),(2.83,1.80,.062)]:
    panel(house,maple if yy>3 else walnut,(cx,yy,-2.49),(ww,hh,.34),.043,0)
# Door plank with darker inset panel molding, brass porthole and sunburst knocker.
panel(door,ink,(cx,1.41,-2.558),(1.735,2.79,.125),.042,1)
for j in range(6):
    x=hinge_x+(j+.5)*1.735/6
    panel(door,doorwood,(x,1.407,-2.483),(1.735/6-.008,2.75,.045),.009,1)
frame(door,green,cx,.71,-2.439,1.32,.84,.075,.05)
frame(door,mint,cx,.71,-2.410,1.21,.72,.018,.018)
panel(door,green,(cx,1.28,-2.435),(1.69,.105,.055),.02,0)
for s in (-1,1):
    for o in (-1,1):
        ellipsoid(door,brass,(cx+s*.595,.71+o*.351,-2.389),(.025,.025,.013),10,5)
ellipsoid(door,ink,(cx,2.14,-2.424),(.376,.376,.064),32,12)
ellipsoid(door,glass,(cx,2.14,-2.372),(.305,.305,.038),32,12)
bead(door,brass,(cx,2.14,-2.348),.334,.334,.036,44)
bead(door,ivory,(cx,2.14,-2.328),.294,.294,.012,44)
# Sash glints and a little embossed four-petal mark on the door's lower panel.
tube(door,mint,[(cx-.21,2.24,-2.336),(cx-.16,2.32,-2.331),(cx-.085,2.37,-2.336)],.013)
for i in range(4):
    a=TAU*i/4+math.pi/4
    ellipsoid(door,mint,(cx+.095*math.cos(a),.73+.095*math.sin(a),-2.418),(.089,.035,.012),13,7,a)
ellipsoid(door,brass,(cx,.73,-2.399),(.047,.047,.016),14,7)
# Latch scutcheon and a prominent lever within toddler reach.
panel(door,brass,(.016,1.36,-2.419),(.126,.265,.042),.044)
ellipsoid(door,walnut,(.016,1.36,-2.376),(.073,.073,.06))
tube(door,brass,[(.016,1.36,-2.39),(.015,1.355,-2.29),(-.03,1.355,-2.254),(-.155,1.365,-2.25),(-.20,1.393,-2.255)],.036,12)
for h in (.53,2.29):
    panel(door,brass,(hinge_x+.105,h,-2.431),(.19,.064,.03),.02)
    tube(house,brass,[(hinge_x,h-.095,-2.442),(hinge_x,h+.095,-2.442)],.029)
    for xx in (.07,.15): ellipsoid(door,rootbeer,(hinge_x+xx,h,-2.408),(.010,.01,.006),8,4)
panel(house,maple,(cx,.028,-2.57),(1.82,.078,.36),.022,0)

# Picture window with a timber sill, generous panes, gathered curtains and curtain rings.
wx=1.755
frame(house,walnut,wx,1.99,-2.58,2.45,1.78,.13,.29)
frame(house,maple,wx,1.99,-2.406,2.36,1.72,.083,.045)
for x in (wx,):
    panel(house,ivory,(x,2.0,-2.61),(.057,1.73,.062),.01)
panel(house,ivory,(wx,2.1,-2.61),(2.37,.057,.062),.011)
panel(house,maple,(wx,1.085,-2.42),(2.71,.135,.44),.042,0)
tube(house,brass,[(.38,2.99,-2.28),(3.14,2.99,-2.28)],.022)
for xx in (.36,3.16):ellipsoid(house,brass,(xx,2.99,-2.28),(.06,.046,.046))
for side in (-1,1):
    def curtain(i,j):
        t=j/18;v=i/26
        outline=.24+.245*(1-t)**2+.13*t**4
        x=wx+side*(1.17-v*outline+.022*math.sin(t*math.pi))
        y=2.95-t*1.72+.03*math.sin(v*TAU*3.3)*t
        z=-2.32+.105*math.sin(v*TAU*2.6+.3*t)*(1-.68*math.sin(t*math.pi))+.035*t
        return Vector((x,y,z)),Vector((side*.17*math.cos(v*TAU*2.6),.04,1)).normalized(),(v,t)
    grid(house,sage,19,27,curtain,flip=side<0)
    # Narrow piping traced along the gathered curtain hem.
    for i in (2,23):
        pts=[curtain(i,j)[0]+Vector((0,0,.006)) for j in range(19)]
        tube(house,ivory,pts,.009,5)
    pts=[curtain(i,12)[0]+Vector((0,.015,.007)) for i in range(27)]
    tube(house,brass,pts,.018,7)
    for j in range(5):
        x=wx+side*(1.17-j*.107)
        bead(house,brass,(x,2.966,-2.27),.02,.044,.007,12)
plant(house,2.57,1.155,-2.37,.66)

# Round woven play rug. Gentle concentric relief on the braided edge adds thickness.
disc(house,shadow,(-.17,.009,.12),2.02,1.47)
disc(house,linen,(-.17,.023,.12),1.96,1.41)
disc(house,rug,(-.17,.032,.12),1.945,1.397)

# Builder's reading nook at the left. Real small volumes, embroidered seat and books.
bx=-2.75
contact(bx,-1.62,1.06,.53)
for x in (bx-.70,bx+.70):
    panel(house,walnut,(x,.25,-1.73),(.155,.52,.78),.035,1)
panel(house,grain,(bx,.59,-1.71),(1.72,.18,.83),.06,0)
panel(house,pink,(bx,.735,-1.69),(1.62,.15,.78),.069)
for z in (-2.03,-1.34):
    tube(house,ivory,[(bx-.72,.74,z),(bx+.72,.74,z)],.011)
panel(house,maple,(bx,.99,-2.08),(1.70,.74,.12),.05,0)
for xx,hh,c in [(-.39,.44,sage),(.13,.47,linen)]:
    ellipsoid(house,c,(bx+xx,.99,-1.93),(.27,hh*.55,.125),24,12,xx*.38)
    ellipsoid(house,ivory,(bx+xx,.99,-1.80),(.026,.026,.008),12,6)
# Suspended shelf, pottery and a set of small bound picture books.
panel(house,walnut,(bx,1.83,-2.37),(1.76,.10,.45),.026,0)
for s in (-1,1):
    tube(house,brass,[(bx+s*.73,1.77,-2.25),(bx+s*.73,1.55,-2.50)],.022,8)
for i,c in enumerate([green,red,yellow,ivory,mint]):
    xx=bx-.69+.13*i; hh=[.37,.45,.34,.40,.32][i]
    panel(house,c,(xx,1.88+hh/2,-2.36),(.11,hh,.20),.018)
    panel(house,brass,(xx,2.0,-2.25),(.07,.025,.012),.007)
plant(house,bx+.47,1.88,-2.33,.75)

# Wide low beech table with a scalloped tea cloth and turned feet.
tx,tz=1.35,.35
contact(tx,tz,.95,.63,.036)
for x in (tx-.46,tx+.46):
    for z in (tz-.26,tz+.26):
        tube(house,walnut,[(x,.11,z),(x,.59,z)],.058,10)
        ellipsoid(house,maple,(x,.16,z),(.094,.10,.094),14,7)
panel(house,green,(tx,.61,tz),(1.11,.16,.68),.044)
panel(house,maple,(tx,.71,tz),(1.39,.105,.89),.055,0)

# Video phone, scaled as a large tabletop Montessori object. Local screen points to +z.
phone=group('PhoneRoot',(tx,.76,tz),house)
def pos(x,y,z): return (tx+x,.76+y,tz+z)
panel(phone,ink,pos(0,.068,.015),(1.07,.125,.51),.056)
panel(phone,green,pos(0,.19,.014),(1.115,.262,.44),.099)
panel(phone,ivory,pos(0,.522,-.015),(1.10,1.02,.219),.093)
panel(phone,green,pos(0,.64,.043),(1.0,.785,.139),.060)
panel(phone,brass,pos(0,.705,.092),(.844,.675,.051),.024)
screen=group('PhoneScreen',pos(0,.71,.12),phone)
panel(screen,glass,pos(0,.71,.115),(.79,.62,.009),.004)
# Four tiny high-gloss speaker pips and a red status jewel on the cheek.
for i in range(6):
    x=-.412+i*.019
    ellipsoid(phone,ink,pos(x,1.065,-.004),(.006,.006,.003),8,4)
for s in (-1,1):
    ellipsoid(phone,yellow,pos(s*.465,1.026,-.008),(.086,.08,.102),16,9)
receiver=group('PhoneReceiver',pos(0,1.09,-.01),phone)
tube(receiver,red,[pos(-.47,1.035,-.005),pos(-.45,1.12,-.005),pos(-.39,1.16,-.005),pos(-.22,1.19,-.005),pos(0,1.20,-.005),pos(.22,1.19,-.005),pos(.39,1.16,-.005),pos(.45,1.12,-.005),pos(.47,1.035,-.005)],.068,14)
for s in (-1,1):
    ellipsoid(receiver,red,pos(s*.458,1.037,0),(.127,.131,.142),22,12,-s*.28)
    ellipsoid(receiver,ivory,pos(s*.458,.981,.062),(.09,.045,.089),16,9)
# Coiled handset cord, modelled only where visible.
cord=[]
for i in range(58):
    t=i/57; a=t*TAU*7.5
    cord.append(pos(-.48-.12*math.sin(math.pi*t)+.024*math.cos(a),.99-.74*t,.001+.025*math.sin(a)))
tube(phone,ink,cord,.012,6)

# Contact keys carry sculpted enamel portraits; all face and rim geometry is interactive.
for i,kind in enumerate(('bunny','fox','duck')):
    xx=(i-1)*.30
    key=group('Key_'+kind,pos(xx,.211,.213),phone)
    def kp(x,y,z): return pos(xx+x,.211+y,.213+z)
    ellipsoid(key,brass,kp(0,0,.006),(.143,.147,.033),22,10)
    ellipsoid(key,ivory,kp(0,0,.026),(.127,.132,.029),22,10)
    face=fur if i==0 else orange if i==1 else yellow
    if i<2:
        for sign in (-1,1):
            ellipsoid(key,face,kp(sign*.052,.067,.059),(.026 if i==0 else .034,.058 if i==0 else .040,.023),13,8,-sign*.29)
            ellipsoid(key,pink,kp(sign*.055,.073,.075),(.013,.032,.009),11,7,-sign*.29)
    ellipsoid(key,face,kp(0,-.006,.064),(.085,.074,.034),20,11)
    if i<2:
        for sign in (-1,1):
            ellipsoid(key,creamfur,kp(sign*.027,-.03,.095),(.043,.029,.012),14,8,-sign*.14)
        ellipsoid(key,black,kp(0,-.019,.107),(.014,.012,.008),12,7)
    else:
        ellipsoid(key,orange,kp(0,-.031,.106),(.039,.015,.019),14,8)
        ellipsoid(key,creamfur,kp(.012,.061,.084),(.019,.028,.012),12,7,-.52)
    for sign in (-1,1):
        ellipsoid(key,black,kp(sign*.034,.012,.101),(.009,.013,.007),10,6)
        ellipsoid(key,ivory,kp(sign*.034-.002,.017,.106),(.003,.004,.002),8,5)

# Make consolidated material batches. Raycast and animation nodes remain separate.
for (owner,m),(verts,normals,uv,faces) in parts.items():
    mesh=bpy.data.meshes.new(owner.name+' '+m.name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    lay=mesh.uv_layers.new(name='Craft UV')
    lay.data.foreach_set('uv',[value for loop in mesh.loops for value in uv[loop.vertex_index]])
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    mesh.normals_split_custom_set_from_vertices(normals)
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(m)
    obj.parent=owner
bpy.ops.export_scene.gltf(filepath=str(OUT/'house-v20.glb'),export_format='GLB',export_yup=True,export_extras=False,export_materials='EXPORT',export_cameras=False,export_lights=False)
print('HOUSE_READY', (OUT/'house-v20.glb').stat().st_size, flush=True)

# Model-derived covers and lightweight interaction targets, rendered locally.
from PIL import Image
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False
scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.55,.64,.72,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.5
for location,energy,size in [((2,5,0),700,4),((-3,3,5),550,4)]:
    light=bpy.data.lights.new('Warm softbox','AREA');light.energy=energy;light.size=size
    obj=bpy.data.objects.new('Warm softbox',light);scene.collection.objects.link(obj);obj.location=blender(location)
    obj.rotation_euler=(Vector(blender((0,1,-1)))-obj.location).to_track_quat('-Z','Y').to_euler()
camdata=bpy.data.cameras.new('Room portrait');cam=bpy.data.objects.new('Room portrait',camdata);scene.collection.objects.link(cam);scene.camera=cam
for slug,target,location,look,scale,w,h in [
    ('house-cover-v20',None,(.1,2.6,7.8),(0,1.4,-1.2),7.9,960,720),
    ('house-door-v20',door,(-.65,1.5,4),(-.65,1.4,-2.5),3.25,320,512),
    ('house-phone-v20',phone,(1.6,1.85,4.1),(1.35,1.33,.35),1.72,512,512)]:
    for obj in bpy.data.objects:
        if obj.type=='MESH':obj.hide_render=target is not None and obj not in target.children_recursive
    scene.render.film_transparent=target is not None
    cam.location=blender(location);cam.rotation_euler=(Vector(blender(look))-cam.location).to_track_quat('-Z','Y').to_euler()
    camdata.type='ORTHO';camdata.ortho_scale=scale
    scene.render.resolution_x=w;scene.render.resolution_y=h
    path=texture_dir/(slug+'.png');scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
    Image.open(path).save(ROOT/'assets'/(slug+'.webp'),quality=93,method=6)
print('HOUSE_PORTRAITS_READY',flush=True)
