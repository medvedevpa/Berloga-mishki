"""Build the original Pinwheel Air regional jet and woodland airfield.
blender -b -t 2 -P tools/build-airport.py
Coordinates throughout are game-space (X to the nose, Y up, Z to the viewer).
Geometry in each rigid part is batched by surface to keep draw calls bounded.
"""
import math
import random
import tempfile
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).resolve().parent))
from transport_mesh import TAU, part, material, geom, rings, egg, rod, rounded, export_glb, flower

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'optional/airport/airport-v21.glb'
rng = random.Random(21011)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
material('Glazed enamel',.32,.15)
material('Satin metal',.37,.52)
material('Wood grain',.72,0,'grain')
material('Tarmac and stone',.92,0,'pebbles')
material('Travel cloth',.78,0,'weave')
material('Forest matte',.88)
material('Alpine meadow',.92)
material('Tinted glass',.19,.31)
EN='Glazed enamel'
MT='Satin metal'
WD='Wood grain'
TM='Tarmac and stone'
FR='Forest matte'
GL='Tinted glass'
CL='Travel cloth'
cream='ffedca'
ivory='fff9df'
teal='096a79'
aqua='68d4c6'
navy='19465b'
glass='254a65'
gold='efb957'
orange='e25736'
rubber='304754'
cedar='a76b45'


def wheel(owner,position,r,width):
    for rad,depth,col in [(r,width,rubber),(.60*r,width+.014,'a8bbc0'),(.40*r,width+.025,navy),(.18*r,width+.036,gold)]:
        x,y,z=position
        rod(owner,MT,col,(x,y,z-depth/2),(x,y,z+depth/2),rad,n=20)
    for i in range(5):
        angle=i*TAU/5
        egg(owner,MT,'cfd3c4',(x+.44*r*math.cos(angle),y+.44*r*math.sin(angle),z+width/2+.012),(.014,.014,.012),8,4)


plane=part('Airliner')
# Smooth hand-lofted fuselage combines a rising tailcone and bulbous radome.
shape=[(-3.7,1.96,.028,.04),(-3.52,1.91,.15,.16),(-3.12,1.79,.34,.31),(-2.65,1.66,.53,.48),(-2.1,1.58,.66,.61),(-1.35,1.55,.76,.70),(-.45,1.55,.79,.72),(.65,1.55,.79,.72),(1.5,1.55,.76,.70),(2.08,1.55,.70,.64),(2.47,1.53,.62,.55),(2.79,1.47,.50,.43),(3.1,1.39,.29,.26),(3.28,1.36,.10,.11),(3.31,1.36,.025,.025)]


def cross(x):
    for a,b in zip(shape,shape[1:]):
        if x<=b[0]+1e-5:
            f=(x-a[0])/(b[0]-a[0])
            return tuple(i+(j-i)*f for i,j in zip(a[1:],b[1:]))
    return shape[-1][1:]


def hull(x,theta,offset=.0):
    cy,rz,ry=cross(x); theta=math.radians(theta)
    return (x,cy+(ry+offset)*math.sin(theta),(rz+offset)*math.cos(theta))


xs=sorted(set([p[0] for p in shape]+[.91,1.65]))
angles=sorted(set(list(range(-180,181,10))+[-56,-51,-40,41,44,53]))
verts=[hull(x,a) for x in xs for a in angles]
fs=[];cs=[]; n=len(angles)
for i in range(len(xs)-1):
    for j in range(n-1):
        t=(angles[j]+angles[j+1])/2
        if .91<=xs[i]<1.65 and -51<t<53: continue
        a=i*n+j
        fs.append((a,a+n,a+n+1,a+1))
        elev=math.sin(math.radians(t))
        cx=(xs[i]+xs[i+1])*.5
        cs.append(orange if cx>2.98 else gold if 2.78<cx<2.96 else teal if elev<-.64 else cream)
geom(plane,EN,cs,verts,fs)
# Painted swept cheatlines: narrow warm edging above a broad coral ribbon,
# following the curved fuselage and interrupted precisely by the opening.
for side in [-1,1]:
    samples=sorted(set([-.01*i+3.03 for i in range(0,642,8)]+[.91,1.65]))
    for localA,localB,col in [(-.2,5.5,'ba3e32'),(5.5,8.1,'fac571')]:
        vs=[];fs=[]
        for x in samples:
            arc=-21+31*math.exp(-((x+3.03)/.85)**2)+13*math.exp(-((x-2.58)/.87)**2)
            for edge in [localA,localB]:
                X,Y,Z=hull(x,arc+edge,.013);vs.append((X,Y,side*Z))
        for i,(a,b) in enumerate(zip(samples,samples[1:])):
            if side==1 and a>=.91-1e-6 and a<1.65-1e-6:continue
            face=(2*i,2*i+2,2*i+3,2*i+1)
            fs.append(face if side>0 else face[::-1])
        geom(plane,EN,col,vs,fs)
# A hinged plug door, with a real opening behind it and a warm recessed interior.
hinge=part('CabinDoor',(.91,1.55,.72),plane)
def door_point(x,a,lift=.004):
    X,Y,Z=hull(x,a,lift)
    return (X-.91,Y-1.55,Z-.72)
ax=[.91,1.28,1.65]
ag=[-51,-48,-44,-28,0,22,41,50,53]
v=[door_point(x,a) for x in ax for a in ag]; fs=[];cs=[]
for i in range(2):
    for j in range(len(ag)-1):
        a=i*len(ag)+j;fs.append((a,a+len(ag),a+len(ag)+1,a+1))
        cs.append(aqua if j in (0,7) else teal)
geom(hinge,EN,cs,v,fs)
rounded(hinge,MT,ivory,(.37,-.06,.068),(.20,.042,.04),.018)
rounded(plane,EN,'c99152',(1.26,1.02,.18),(.78,.06,.85))
for x in [.93,1.64]:
    for a,b in zip(ag,ag[1:]):rod(plane,MT,gold,hull(x,a,.007),hull(x,b,.007),.015,n=7)

def cabin_window(owner,x,z0=None,door=False):
    if door:
        X,Y,Z=.37,.20,.04
    else:
        X,Y,Z=hull(x,19,.018)
        Z=math.copysign(Z,z0)
    sign=1 if door or z0>0 else -1
    for dz,w,h,col,mat in [(0,.34,.36,gold,MT),(.018,.286,.303,navy,EN),(.034,.238,.25,glass,GL)]:
        egg(owner,mat,col,(X,Y,Z+sign*dz),(w/2,h/2,.055),20,10)
    rod(owner,GL,'a7d7dd',(X-.070,Y+.055,Z+sign*.084),(X+.035,Y+.104,Z+sign*.081),.010,n=7)


for side in [-1,1]:
    for x in [-1.60,-1.14,-.68,-.22,.24,.7]:
        cabin_window(plane,x,side)
    if side<0:cabin_window(plane,1.28,side)
cabin_window(hinge,0,1,True)
# Flush windshield glazing conforms to the nose, with individual frames and highlights.
for sign in [-1,1]:
    for xa,xb,ta,tb in [(1.82,2.10,24,57),(2.12,2.42,25,64),(2.44,2.64,28,75)]:
        def patch(l,r,a,b,offset,col,mat):
            v=[]
            for x in [l,(l+r)/2,r]:
                for angle in [a,(a+b)/2,b]:
                    X,Y,Z=hull(x,angle,offset);v.append((X,Y,Z*sign))
            fs=[(j,j+3,j+4,j+1) for j in [0,1,3,4]]
            if sign<0:fs=[f[::-1] for f in fs]
            geom(plane,mat,col,v,fs)
        patch(xa,xb,ta,tb,.012,navy,EN)
        patch(xa+.015,xb-.012,ta+2,tb-2,.023,'317387',GL)
        patch(xa+.028,xb-.026,tb-10,tb-6,.027,'91c6cd',GL)
# Wings with a cambered closed airfoil and swept tapered planform.
def foil(name,profiles,color,cap):
    for i,(a,b) in enumerate(zip(profiles,profiles[1:])):
        sections=[]
        for x,y,z,chord,h in (a,b):
            sections.append([(x+chord*u,y+h*v,z) for u,v in [(0,0),(.11,.65),(.29,1),(.53,.9),(.82,.43),(1,.04),(.88,-.22),(.48,-.32),(.18,-.27),(.035,-.17)]])
        rings(plane,EN,cap if i==len(profiles)-2 else color,sections)
for s in [-1,1]:
    foil('wing',[(-1.50,1.18,.53*s,2.30,.185),(-1.76,1.18,1.9*s,1.72,.15),(-2.22,1.32,3.28*s,.92,.10),(-2.36,1.41,3.63*s,.63,.07),(-2.41,1.73,3.80*s,.33,.046)],teal,orange)
    foil('tail',[(-3.20,1.86,.10*s,1.10,.12),(-3.46,1.95,1.27*s,.57,.08),(-3.51,2.03,1.49*s,.38,.04)],aqua,orange)
    rod(plane,EN,gold,(-1.0,1.31,.86*s),(-1.97,1.46,3.32*s),.018)
# Vertical fin with tapered thickness, wrapping the upper fuselage.
sections=[]
for y,back,front,w in [(1.9,-3.28,-1.74,.17),(2.28,-3.25,-2.1,.15),(2.83,-3.36,-2.57,.10),(3.26,-3.43,-2.91,.065),(3.31,-3.40,-3.04,.04)]:
    sections.append([(back,y,0),(back+.08,y,-w),(front-.1,y,-w*.57),(front,y,0),(front-.1,y,w*.57),(back+.08,y,w)])
rings(plane,EN,lambda i,j:orange if i>=3 else teal,sections)
for s in [-1,1]:
    for k in range(3):
        y=2.47+.094*k
        rod(plane,MT,gold,(-3.15,y,.148*s),(-2.82-.034*k,y+.10,.147*s),.019,n=8)
# Engines are open intake nacelles with individually swept fan blades.
for s,label in [(-1,'Port'),(1,'Starboard')]:
    ex,ey,ez=-.14,.89,1.55*s
    rod(plane,EN,cream,(ex-.25,ey+.16,ez),(ex-.39,1.30,ez),.13,.095)
    sec=[]
    shell=[(-.73,.215),(-.49,.32),(-.16,.367),(.27,.36),(.40,.34),(.47,.305),(.469,.242),(.34,.224),(.1,.195)]
    for x,rc in shell:
        sec.append([(ex+x,ey+rc*math.cos(TAU*j/26),ez+rc*math.sin(TAU*j/26)) for j in range(26)])
    rings(plane,EN,lambda i,j:orange if i<4 else cream if i<6 else navy,sec)
    fan=part('Turbine'+label,(ex+.37,ey,ez),plane)
    for k in range(11):
        a=k*TAU/11
        profile=[(.072,a-.2),(.243,a+.08),(.24,a+.31),(.091,a+.2)]
        verts=[(.03,r*math.cos(t),r*math.sin(t)) for r,t in profile]
        geom(fan,MT,'91b7bb',verts,[(0,1,2,3),(3,2,1,0)])
    egg(fan,MT,cream,(.074,0,0),(.08,.069,.069),16,7)
for name,x,z,r in [('Nose',2.12,0,.192),('Left',-.56,-.54,.24),('Right',-.56,.54,.24)]:
    gear=part('Gear'+name,(x,.98,z),plane)
    rod(gear,MT,'abc6c6',(0,0,0),(.08,r-.98,0),.048)
    rod(gear,MT,'779699',(-.23,-.02,0),(.08,r-.66,0),.027)
    wheel(part('Wheel'+name,(.08,r-.98,0),gear),(0,0,0),r,.135)
# Passenger seats face forward; visible through the open door.
for x in [-1.32,-.75,-.18,.39]:
    for z in [-.34,.35]:
        rounded(plane,CL,'d28b58',(x,1.27,z),(.39,.10,.32),.043)
        rounded(plane,CL,'37958f',(x-.18,1.46,z),(.085,.39,.33),.042)

world=part('Airfield')
# Deck and elegant 1930s-inspired scalloped terminal front.
rounded(world,TM,'c4ae84',(-.9,.015,-5.75),(13,.20,4.5),.095)
rounded(world,WD,'eac287',(-.9,1.15,-6.42),(10.7,2.2,2.44),.23)
for i in range(15):
    x=-5.9+i*.71
    rounded(world,GL,'417889',(x,1.14,-5.174),(.64,1.37,.07),.035)
    rod(world,MT,'78adb1',(x-.24,1.46,-5.129),(x+.23,1.66,-5.129),.025,n=7)
    rod(world,WD,cedar,(x-.34,.12,-5.01),(x-.34,2.18,-5.01),.051)
for side in [-1,1]:
    sec=[]
    for x in [-6.48,4.75]:
        sec.append([(x,1.89+1.11*math.sin(i*math.pi/18),-6.39+1.82*math.cos(i*math.pi/18)) for i in range(19)]+[(x,1.85,-8.23),(x,1.85,-4.55)])
    if side==1:rings(world,EN,'549a91',sec)
for x in [-6.45,-5.77,-4.90,-4.03,-3.16,-2.29,-1.42,-.55,.32,1.19,2.06,2.93,3.80,4.67]:
    for j in range(12):
        def arch(a):return (x,1.92+1.11*math.sin(a),-6.39+1.83*math.cos(a))
        rod(world,MT,'caa76d',arch(j*math.pi/12),arch((j+1)*math.pi/12),.018,n=6)
# Terminal canopy and control tower.
rounded(world,EN,cream,(-.96,2.03,-4.63),(10.52,.16,1.15),.07)
for x in [-5.6,-3.4,-1.2,1,3.2]:
    rod(world,MT,teal,(x,.09,-4.13),(x,1.95,-4.13),.045)
    for d in [-1,1]:rod(world,MT,teal,(x,1.58,-4.13),(x+d*.30,1.99,-4.13),.028)
rounded(world,WD,cream,(3.53,2.25,-6.91),(1.7,4.50,1.65),.20)
rounded(world,EN,orange,(3.53,3.80,-6.91),(2.01,.16,1.91),.055)
rounded(world,GL,'408892',(3.53,4.27,-6.91),(2.10,.86,2.00),.15)
rounded(world,EN,teal,(3.53,4.78,-6.91),(2.40,.21,2.20),.095)
for x in [2.62,3.05,3.55,4.01,4.43]:
    rod(world,MT,cream,(x,3.88,-5.92),(x,4.68,-5.92),.031)
rod(world,MT,gold,(3.53,4.85,-6.91),(3.53,5.53,-6.91),.038)
egg(world,EN,orange,(3.53,5.57,-6.91),(.12,.12,.12))
for x in [-4.83,-2.42,.04,2.40]:
    rounded(world,WD,cedar,(x,.36,-4.65),(.89,.095,.32),.045)
    for dx in [-.32,.32]:rounded(world,MT,teal,(x+dx,.22,-4.65),(.08,.26,.20),.025)
# Large curved-roof hangar with ribbed portal east of the terminal.
for sx in [-1,1]:
    rounded(world,WD,'ca9773',(11.0+sx*2.02,.95,-7.1),(.16,1.9,4.10),.06)
sec=[]
for z in [-9.27,-5.0]:
    sec.append([(11+2.16*math.cos(i*math.pi/22),1.52+1.43*math.sin(i*math.pi/22),z) for i in range(23)]
               +[(11+2.03*math.cos(i*math.pi/22),1.52+1.29*math.sin(i*math.pi/22),z) for i in reversed(range(23))])
rings(world,EN,'c97c58',sec)
rounded(world,EN,'527775',(11.0,.98,-8.98),(3.99,1.96,.16),.065)
for sx in [-1,1]:
    rounded(world,EN,'629c9a',(11+sx*1.44,.86,-5.0),(1.2,1.72,.12),.05)
    for row in range(5):rounded(world,MT,'9cbbad',(11+sx*1.44,.33+.27*row,-4.92),(1.10,.025,.022),.009)
# Surface markings, taxi lighting, and a three-ringed windsock.
rounded(world,TM,'829397',(0,-.125,0),(105,.24,6.8),.1)
rounded(world,TM,'a6a897',(-.8,-.102,-3.0),(17,.24,3.3),.09)
for x in range(-46,49,4):
    rounded(world,EN,'efdfb1',(x,.009,-.45),(1.68,.012,.072),.004)
for z in [-3.07,3.07]:
    for x in range(-46,49,6):
        rounded(world,EN,'ecdaab',(x,.007,z),(4.95,.011,.044),.0035)
        rod(world,MT,'8f8c73',(x,0,z*1.13),(x,.16,z*1.13),.050)
        egg(world,EN,'f6c770',(x,.19,z*1.13),(.075,.056,.075),10,5)
pole=(-6.9,-2.95)
rod(world,MT,'cda675',(pole[0],0,pole[1]),(pole[0],3.15,pole[1]),.066,.038)
for k in range(5):
    r=.27-.037*k
    rod(world,CL,ivory if k%2 else orange,(-6.9-.26*k,3.02-.08*k,-2.95),(-6.9-.26*(k+1),3.02-.08*(k+1),-2.95),r,r-.037,n=16)

# A little portable brass-railed stairway aligned with the real cabin threshold.
stairs=part('BoardingSteps',(1.28,0,0))
for i in range(6):
    h=.16*(i+1);z=2.12-.245*i
    rounded(stairs,EN,teal,(0,h/2,z),(.70,h,.246),.024)
    rounded(stairs,EN,cream,(0,h,z),(.75,.032,.255),.014)
for x in [-.37,.37]:
    for z,h in [(2.22,.15),(.89,.96)]:
        rod(stairs,MT,gold,(x,h,z),(x,h+.39,z),.020)
    rod(stairs,MT,gold,(x,.54,2.22),(x,1.35,.89),.025)
# Luggage cart with two travel cases. Main movable case has wraparound straps.
cart=part('LuggageCart',(-2.33,0,2.65))
rounded(cart,MT,'487977',(0,.24,0),(1.35,.12,.65),.055)
for x in [-.45,.45]:
    for z in [-.23,.23]:wheel(cart,(x,.115,z),.115,.079)
for z in [-.25,.25]:rod(cart,MT,gold,(-.59,.28,z),(-.72,.91,z),.028)
rod(cart,MT,teal,(-.72,.91,-.25),(-.72,.91,.25),.046)
def suitcase(owner,p,sc,fabric,strap):
    x,y,z=p; w,h,d=sc
    rounded(owner,CL,fabric,p,sc,.095)
    for side in [-1,1]:
        rounded(owner,CL,strap,(x+side*w*.29,y,z),(w*.078,h+.012,d+.025),.025)
        rounded(owner,MT,gold,(x+side*w*.29,y+.045,z+d/2+.025),(w*.12,.080,.030),.012)
    for dx in [-.15,.15]:rod(owner,MT,gold,(x+dx,y+h/2,z),(x+dx,y+h/2+.09,z),.020)
    rod(owner,CL,strap,(x-.15,y+h/2+.09,z),(x+.15,y+h/2+.09,z),.035)
    # Enamel wing luggage tag.
    rounded(owner,MT,ivory,(x,y-.02,z+d/2+.023),(w*.23,h*.26,.024),.012)
    rod(owner,EN,teal,(x-.055,y-.025,z+d/2+.044),(x+.057,y+.005,z+d/2+.044),.013)
suitcase(cart,(-.30,.50,0),(.50,.40,.45),'cd8d56',navy)
bag=part('CarryCase',(-1.97,.31,2.65))
suitcase(bag,(0,.31,0),(.73,.62,.42),orange,'613e34')
# Rolling landscape is a continuous vertex-tinted island, with winding meadow
# boundaries, scattered flowers, stands of alpine fir and distant layered peaks.
def ground(x,z):
    margin=max(0,abs(z)-4.4)
    if -11<z<4.4 and -10<x<17:margin=0
    return -.15+min(1,margin*.10)*(1.1+math.sin(x*.14+z*.05)*.80+math.cos(z*.18-x*.05)*.68)

v=[]; faces=[]; colors=[]
N=47; M=39
for j in range(M):
    z=-63+j*3.2
    for i in range(N):
        x=-72+i*3.2
        v.append((x,ground(x,z),z))
for j in range(M-1):
    for i in range(N-1):
        a=j*N+i
        gx,_,gz=v[a]
        n=math.sin(gx*.074+gz*.094)+math.sin(gx*.05-gz*.12)
        color=['72984c','80a654','90b35c','9abc67'][min(3,max(0,int((n+2)*.99)))]
        faces.append((a,a+N,a+N+1,a+1));colors.append(color)
geom(world,'Alpine meadow',colors,v,faces)
def fir(x,z,h,tint):
    y=ground(x,z)
    rod(world,WD,cedar,(x,y-.1,z),(x,y+h*.73,z),h*.054,h*.031,n=7)
    for k in range(3):
        base=y+h*(.19+.20*k);rad=h*(.32-.057*k)
        crown=[]
        for frac,rr in [(0,.70),(.17,1),(.35,.93),(.69,.49),(1,.025)]:
            row=[]
            for i in range(11):
                th=i*TAU/11+k*.44
                r=rad*rr*(.95+.07*math.sin(i*3+k))
                row.append((x+r*math.cos(th),base+frac*h*(.43-.02*k)+.048*h*math.sin(i*4+k)*(1-frac),z-r*math.sin(th)))
            crown.append(row)
        rings(world,FR,tint[k],crown)
for i in range(250):
    x=rng.uniform(-66,66);z=rng.uniform(-51,49)
    if abs(z)<6.8 or (-13<z<-4 and -10<x<17) or (0<z<16 and -11<x<13):continue
    fir(x,z,rng.uniform(1.7,4.2),rng.choice([('285847','387058','548461'),('356748','4d8750','76a558'),('4b7042','6f9151','b1ac57')]))
for i in range(90):
    x=rng.uniform(-29,30);z=rng.uniform(-14,18)
    if abs(z)<4.1 or (-11<z<-3 and -8<x<15):continue
    y=ground(x,z)
    for j in range(4):
        dx=rng.uniform(-.29,.29);dz=rng.uniform(-.31,.31)
        flower(world,FR,x+dx,y,z+dz,rng.uniform(.18,.37),rng.choice([ivory,'ffb343','e78a99']),j*.41)
for i in range(32):
    th=i*TAU/32
    x,z=67*math.cos(th),66*math.sin(th)
    h=rng.uniform(1.2,4.4);w=rng.uniform(7,13)
    sections=[]
    for k,(y,r) in enumerate([(-1,1),(.38*h,.74),(.64*h,.47),(.77*h,.32),(.91*h,.16),(h,.03)]):
        row=[]
        for j in range(11):
            a=j*TAU/11
            rr=r*w*(1+.12*math.sin(j*3.11+i))
            row.append((x+rr*math.cos(a)+k*.25,y+.04*h*math.sin(j*2+i)*(1-k/6),z-rr*math.sin(a)))
        sections.append(row)
    rings(world,FR,lambda k,j:['698d82','799d8c','84a497','91ab9e','a5bcac'][k],sections)
# Articulated cloud gang, low enough to be framed during the flight.
clouds=part('CloudBelt')
for i in range(23):
    x=rng.uniform(-57,62);z=rng.uniform(-42,39);y=rng.uniform(9,18)
    for j in range(3):
        egg(clouds,FR,rng.choice(['fff2d5','fff3dc','ffefd2']),(x+j*1.2,y+.5*math.sin(j*2),z), (1.48,.60+rng.random()*.46,.95),12,7)

# Batch meshes in local rest coordinates. Recalculate smooth normals consistently
# per connected component; mirrored patches, airfoils and panel edges remain separate.
export_glb(OUT)
print('Airport GLB',OUT.stat().st_size)
