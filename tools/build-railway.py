"""Build the Bluebird woodland railway. Run blender -b -t 2 -P tools/build-railway.py.
The exported centreline, couplers and animated wheel joints are shared with the game.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from transport_mesh import TAU, part, material, geom, rings, egg, rod, rounded, groups, export_glb

from transport_mesh import flower

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
root = Path(__file__).resolve().parents[1]
rng = random.Random(217)
metal, enamel, wood, stone, leaf, glass = 'Brushed bronze','Railway enamel','Oiled timber','Sandstone','Orchard leaves','Ceramic glass'
material(metal,.30,.53)
material(enamel,.35,.16)
material(wood,.78,0,'grain')
material(stone,.91,0,'pebbles')
material(leaf,.88)
material('Alpine meadow',.92)
material(glass,.20,.28)
teal, jade, dark, ink = '107578','39aca0','294751','263c46'
red, coral, golden, brass, cream = 'b83f39','ef7356','efbb61','c58a46','fff1c9'
white, blue, chestnut = 'fff5da','6fa8ad','955838'
route = part('BluebirdValley')
engine = part('Locomotive')
coach = part('Coach')
freight = part('Freight')

def lathe(o, surface, col, p, profile, axis, n=28):
    x,y,z=p
    sec=[]
    for a,r in profile:
        row=[]
        for i in range(n):
            u=r*math.cos(i*TAU/n);v=r*math.sin(i*TAU/n)
            row.append((x+a,y+u,z+v) if axis=='x' else (x+u,y+a,z+v) if axis=='y' else (x+u,y+v,z+a))
        sec.append(row)
    rings(o,surface,col,sec)

def beam(o,mat,col,a,b,w,h):
    a,b=Vector(a),Vector(b)
    d=(b-a).normalized()
    side=d.cross(Vector((0,1,0)) if abs(d.y)<.9 else Vector((0,0,1))).normalized()*w/2
    up=side.cross(d).normalized()*h/2
    rings(o,mat,col,[[tuple(c + side*s + up*t) for s,t in [(1,1),(1,-1),(-1,-1),(-1,1)]] for c in (a,b)],smooth=False)

def hoop(o,mat,col,p,axis,r,width,tube,n=28):
    x,y,z=p
    profile=[(-width/2,r-tube),(-width/2,r),(0,r+tube*.15),(width/2,r),(width/2,r-tube),(-width/2,r-tube)]
    vertices=[]
    for depth,rad in profile:
        for i in range(n):
            u=rad*math.cos(i*TAU/n);v=rad*math.sin(i*TAU/n)
            vertices.append((x+depth,y+u,z+v) if axis=='x' else (x+u,y+depth,z+v) if axis=='y' else (x+u,y+v,z+depth))
    faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
    geom(o,mat,col,vertices,faces)

def cap_roof(o,p,length,width,base,rise,col):
    x,y,z=p
    sec=[]
    for i in range(15):
        t=i/14
        zz=z+(t-.5)*width
        yy=y+base+rise*math.sin(math.pi*t)
        sec.append([(x-length/2,yy-.09,zz),(x+length/2,yy-.09,zz),(x+length/2,yy,zz),(x-length/2,yy,zz)])
    rings(o,enamel,col,sec)
    for sx in [-1,1]:
        for a,b in zip(sec,sec[1:]):
            j=3 if sx<0 else 2
            rod(o,metal,golden,a[j],b[j],.028,n=6)

def axle(o,key,x,y,r):
    joint=part(key,(x,y,0),o)
    rod(joint,metal,ink,(0,0,-.62),(0,0,.62),.078,n=10)
    for side in [-1,1]:
        z=side*.56
        # Raised steel flanges, open enamel spokes, inset eccentric pin.
        hoop(joint,metal,'647f81',(0,0,z),'z',r,.105,.055)
        hoop(joint,enamel,red,(0,0,z+side*.068),'z',r-.036,.040,.06)
        for k in range(10):
            th=k*TAU/10
            rod(joint,enamel,red,(.09*math.cos(th),.09*math.sin(th),z),
                ((r-.045)*math.cos(th),(r-.045)*math.sin(th),z),.025,.043,n=6)
        rod(joint,metal,brass,(0,0,z-side*.04),(0,0,z+side*.106),.106,n=18)
        rod(joint,enamel,cream,(0,0,z+side*.104),(0,0,z+side*.118),.064,n=16)
    return joint

# The steam engine has a shaped copper firebox, jacketing bands, matching rivets,
# arched cab eyebrow, piston cylinders, true bell-mouth stack and a slatted pilot.
rounded(engine,enamel,dark,(0,.75,0),(4.12,.24,1.30),.095)
lathe(engine,enamel,teal,(-.22,1.38,0),[(-.74,.40),(-.65,.55),(-.2,.58),(.43,.55),(1.23,.49),(1.43,.45)],'x',32)
for x,r in [(-.71,.56),(-.19,.58),(.40,.553),(.92,.52)]:
    hoop(engine,metal,golden,(x,1.38,0),'x',r+.009,.051,.018)
lathe(engine,enamel,dark,(1.13,1.38,0),[(-.20,.515),(.20,.51),(.28,.46),(.32,.36),(.345,.08)],'x',32)
hoop(engine,metal,golden,(1.42,1.38,0),'x',.46,.048,.028)
for a in range(12):
    th=a*TAU/12
    egg(engine,metal,brass,(1.46,1.38+.374*math.cos(th),.374*math.sin(th)),(.022,.034,.034),7,4)
rod(engine,metal,brass,(1.49,1.38,0),(1.53,1.38,0),.089,n=18)
lathe(engine,enamel,dark,(.84,1.77,0),[(0,.24),(.11,.21),(.23,.136),(.71,.158),(.87,.28),(.94,.29),(.99,.25),(.995,.18),(.86,.16)],'y')
hoop(engine,metal,brass,(.84,2.70,0),'y',.29,.05,.015)
for x,r,c in [(-.52,.22,teal),(.14,.18,brass)]:
    lathe(engine,metal if c==brass else enamel,c,(x,1.85,0),[(0,r*1.22),(.075,r*1.25),(.13,r),(.32,r),(.40,r*.83),(.45,r*.30)],'y',24)
# Driving cab with open, scalloped windows and soft-finished wooden interior.
rounded(engine,enamel,teal,(-1.345,1.24,0),(1.14,.86,1.29),.095)
for s in [-1,1]:
    for x in [-1.88,-.84]:
        rounded(engine,enamel,teal,(x,1.92,s*.58),(.11,1.05,.12),.05)
    rounded(engine,enamel,cream,(-1.36,1.62,s*.644),(1.11,.13,.06),.03)
    rounded(engine,metal,golden,(-1.36,2.36,s*.60),(1.2,.12,.12),.045)
    rounded(engine,metal,brass,(-1.35,1.32,s*.655),(.43,.23,.055),.05)
    for x in [-1.65,-1.05]:
        rod(engine,metal,brass,(x,1.33,s*.69),(x,1.33,s*.72),.029,n=8)
    for x in [-1.92,-.85,.05,.98]:
        rod(engine,metal,brass,(x,1.47,s*.46),(x,1.60,s*.62),.028,n=7)
    rod(engine,metal,golden,(-.84,1.62,s*.63),(1.02,1.62,s*.57),.026,n=9)
    rounded(engine,enamel,dark,(-.16,.91,s*.66),(3.77,.066,.28),.029)
    lathe(engine,metal,teal,(1.06,.61,s*.57),[(-.37,.16),(-.3,.20),(.25,.20),(.32,.16)],'x',20)
    for x in [.77,1.29]:hoop(engine,metal,golden,(x,.61,s*.57),'x',.203,.042,.012,20)
cap_roof(engine,(-1.36,0,0),1.62,1.66,2.39,.23,red)
rounded(engine,wood,chestnut,(-1.6,1.64,0),(.39,.12,.71),.055)
lathe(engine,metal,brass,(1.23,2.01,0),[(-.13,.135),(0,.19),(.19,.20),(.21,.155)],'x',22)
rod(engine,glass,'fff1a5',(1.435,2.01,0),(1.449,2.01,0),.155,n=22)
for z in [-.49,0,.49]:
    beam(engine,metal,dark,(1.55,.74,z),(2.17,.29,z*1.35),.056,.085)
for i in range(9):
    z=(i-4)*.145
    beam(engine,enamel,red,(1.66,.79,z*.87),(2.13,.30,z),.067,.065)
rounded(engine,enamel,red,(1.85,.735,0),(.31,.25,1.38),.075)
for i,x in enumerate([-.98,-.21,.56]):axle(engine,'DrivingAxle'+str(i),x,.455,.385)
axle(engine,'PilotAxle',1.47,.335,.265)
for side in [-1,1]:
    o=part('PistonRod'+('L' if side<0 else 'R'),(0,.455,side*.727),engine)
    beam(o,metal,'efc991',(-.98,0,0),(.69,0,0),.064,.088)
    for x in [-.98,-.21,.56]:rod(o,metal,dark,(x,0,-.018),(x,0,.031),.065,n=12)
    rod(engine,metal,'c8c6b3',(.60,.62,side*.72),(1.21,.62,side*.72),.046,n=10)

def car_base(o,label,col):
    rounded(o,enamel,ink,(0,.52,0),(3.04,.20,1.23),.07)
    rounded(o,wood,'b57b49',(0,.73,0),(3.14,.17,1.42),.07)
    for s in [-1,1]:
        for j in range(3):
            rounded(o,metal,dark,(s*.91,.49+j*.055,0),(.60-.10*j,.045,1.17),.015)
        axle(o,label+str(0 if s<0 else 1),s*.99,.36,.29)
        rod(o,metal,ink,(s*1.43,.58,0),(s*1.79,.58,0),.078,n=12)
        hoop(o,metal,golden,(s*1.72,.58,0),'y',.123,.052,.04,14)
        for z in [-.45,.45]:
            rod(o,metal,ink,(s*1.43,.62,z),(s*1.64,.62,z),.062,n=12)
            rod(o,metal,brass,(s*1.64,.62,z),(s*1.68,.62,z),.107,n=14)
    for s in [-1,1]:
        rounded(o,enamel,col,(0,.81,s*.68),(2.95,.17,.083),.035)
car_base(coach,'CoachAxle',teal)
car_base(freight,'FreightAxle',coral)
rod(engine,metal,dark,(-1.90,.58,0),(-2.18,.58,0),.085)
hoop(engine,metal,golden,(-2.16,.58,0),'y',.11,.06,.045,14)
for x in [-.94,.02,.96]:
    rounded(coach,wood,chestnut,(x,1.06,0),(.47,.17,1.03),.066)
    rounded(coach,enamel,'e6b66e',(x-.19,1.34,0),(.12,.48,1.03),.055)
# The passenger side has a working half-door and two running-board steps.
# Keep a real gap between the stanchions so a guest can walk through it.
gate=part('CoachGate',(-.39,.83,.675),coach)
for side in [-1,1]:
    sections=[(0,2.81)] if side<0 else [(-.93,.95),(.95,.92)]
    for cx,width in sections:
        for y,c in [(1.02,'247c76'),(1.15,'176660')]:
            rounded(coach,enamel,c,(cx,y,side*.65),(width,.15,.083),.037)
        rounded(coach,metal,golden,(cx,1.25,side*.65),(width+.05,.062,.09),.023)
        for end in [-1,1]:
            egg(coach,metal,brass,(cx+end*(width/2-.09),1.11,side*.708),(.026,.026,.016),7,5)
    for x in [-1.32,-.46,.46,1.31]:
        rounded(coach,wood,'dfa961',(x,1.77,side*.61),(.10,1.16,.11),.034)
        rounded(coach,metal,brass,(x,2.22,side*.61),(.159,.119,.15),.05)
for y,c in [(.17,teal),(.32,jade)]:
    rounded(gate,enamel,c,(.39,y,0),(.79,.139,.075),.032)
rounded(gate,metal,golden,(.39,.42,0),(.82,.052,.092),.022)
for xx in [.055,.72]:
    rounded(gate,wood,chestnut,(xx,.25,-.052),(.059,.36,.065),.019)
for yy in [.12,.35]:
    rod(gate,metal,golden,(.0,yy-.045,.039),(.0,yy+.045,.039),.04,n=10)
for y,z in [(.27,1.04),(.53,.85)]:
    rounded(coach,wood,'b98151',(0,y,z),(.86,.078,.32),.027)
    rounded(coach,metal,brass,(0,y+.009,z+.163),(.85,.042,.033),.016)
    for xx in [-.38,.38]:
        beam(coach,metal,ink,(xx,.65,.56),(xx,y-.05,z+.04),.047,.047)
cap_roof(coach,(0,0,0),3.20,1.58,2.28,.22,'306f71')
for s in [-1,1]:
    for sl in range(4):
        rounded(freight,wood,['cc7546','c56b41','d78c52','e19c61'][sl],(0,.90+sl*.134,s*.64),(3.0,.123,.08),.019)
    for x in [-1.35,-.44,.44,1.35]:
        rounded(freight,enamel,'80745b',(x,1.10,s*.70),(.08,.58,.038),.01)
        for y in [.91,1.31]:
            egg(freight,metal,'e1b684',(x,y,s*.728),(.031,.031,.017),8,4)
    rounded(freight,wood,chestnut,(s*1.44,1.08,0),(.095,.56,1.33),.028)
for x in [-.79,.12,.88]:
    lathe(freight,wood,'b77742',(x,.84,.10),[(0,.20),(.06,.24),(.29,.285),(.56,.24),(.60,.20)],'y',15)
    for y,r in [(1.02,.27),(1.29,.263)]:hoop(freight,metal,'617778',(x,y,.10),'y',r,.048,.014,15)

# The exact samples used to sweep the rails travel in the GLB as a node extra.
# The gameplay interpolates this same centreline by travelled distance.
def centre(x):
    return (x, .0, 1.16*math.sin((x+8)*.13)+.45*math.sin(x*.26))
def lateral(x,offset):
    px,_,pz=centre(x)
    slope=.1508*math.cos((x+8)*.13)+.117*math.cos(x*.26)
    gain=1/math.sqrt(1+slope*slope)
    return (px-slope*gain*offset,0,pz+gain*offset)
def terrain(x,z):
    # A gently sunken stream, not a river painted over level tracks.
    creekx=10+.9*math.sin(z*.32)
    valley=min(1,abs(x-creekx)/2.75)
    base=-.19-2.0*(1-valley*valley*(3-2*valley))
    return base+(.12*math.sin(x*.72+z*.54)+.13*math.cos(z*.62))*min(1,max(0,(abs(z-centre(x)[2])-3.8)*.2))
xs=[-27+i*.25 for i in range(303)]
groups[route]['trackXZ']=[v for x in xs for v in [x,centre(x)[2]]]

# Meadow terrain with a meandering cut down to the stream.
gridx=list(range(-41,54))
gridz=list(range(-33,26,2))
palette=['71974c','779d51','83a957','8eb05d','99b964']
verts=[(x,terrain(x,z),z) for x in gridx for z in gridz]
faces=[]; colors=[]; nz=len(gridz)
for i,x in enumerate(gridx[:-1]):
    for j,z in enumerate(gridz[:-1]):
        n=i*nz+j; faces.append((n,n+1,n+nz+1,n+nz))
        colors.append(palette[min(4,max(0,int(2+1.12*math.sin(x*.19+z*.22)+.8*math.sin(z*.36))))])
geom(route,'Alpine meadow',colors,verts,faces)
water=part('WillowBrook')
for j in range(-26,21):
    za,zb=j*1.25,(j+1)*1.25
    xa=10+.9*math.sin(za*.32); xb=10+.9*math.sin(zb*.32)
    w=1.38
    geom(water,glass,['57b5ab','51afa8','60bdb0'][j%3],[(xa-w,-1.12,za),(xa+w,-1.12,za),(xb+w,-1.12,zb),(xb-w,-1.12,zb)],[(0,1,2,3)],False)
    if j%2==0:
        rod(water,glass,'a6dfcf',(xa-.46,-1.107,za+.25),(xa+.07,-1.107,za+.41),.018,n=5)
        egg(water,stone,'a1ac94',(xa+1.18,-.98,za+.5),(.32,.22,.37),9,5)

def track(xlist,off,main):
    for side in [-1,1]:
        sect=[]
        for x in xlist:
            _,_,basez=lateral(x,off)
            row=[]
            for w,y in [(-.077,.022),(.077,.022),(.077,.045),(.023,.045),(.023,.087),(.055,.091),(.055,.128),(-.055,.128),(-.055,.091),(-.023,.087),(-.023,.045),(-.077,.045)]:
                X,_,Z=lateral(x,off+side*.56+w);row.append((X,y-.058,Z))
            sect.append(row)
        rings(route,metal,'677473',sect,smooth=False)
    for x in xlist[::2]:
        X,_,Z=lateral(x,off-1.02);Y,_,W=lateral(x,off+1.02)
        beam(route,wood,rng.choice(['795c48','88694f','937454']),(X,-.10,Z),(Y,-.10,W),.19,.10)
        for s in [-.66,.66]:
            X,_,Z=lateral(x,off+s)
            rod(route,metal,'9a8d73',(X,-.055,Z),(X,-.031,Z),.039,n=5)
track(xs,0,True)
track([x for x in xs if -23<=x<=-8],2.1,False)
# Low trestle bridge with masonry footings, diagonal struts and warm timber rails.
for s in [-1,1]:
    for x in [7.0,8.8,10.6,12.4]:
        X,_,Z=lateral(x,s*1.05)
        rounded(route,stone,'a09275',(X,-1.54,Z),(.53,.58,.49),.12)
        beam(route,wood,chestnut,(X,-1.47,Z),(X,-.12,Z),.22,.19)
        beam(route,wood,'ba8857',(X,-.16,Z),(X,.57,Z),.10,.10)
        if x<12:
            U,_,V=lateral(x+1.8,s*1.05)
            beam(route,wood,'bb8d62',(X,-1.22,Z),(U,-.16,V),.13,.16)
            beam(route,wood,'c89564',(X,-.14,Z),(U,-1.20,V),.13,.14)
            beam(route,wood,'cb9e6b',(X,.55,Z),(U,.55,V),.11,.09)
            beam(route,wood,'996744',(X,-.18,Z),(U,-.18,V),.17,.22)
# Tunnel: real hollow, vaulted stone interior; individual voussoirs form faceted portals.
def arch_ring(x,inner,outer,depth,col,ang1=0,ang2=math.pi,steps=25):
    zz=centre(x)[2]
    sections=[]
    for k in range(steps+1):
        t=ang1+(ang2-ang1)*k/steps
        sections.append([(x+side,1.52+r*math.sin(t),zz+r*math.cos(t)) for side,r in [(-depth/2,inner),(-depth/2,outer),(depth/2,outer),(depth/2,inner)]])
    rings(route,stone,col,sections,smooth=False)
arch_ring(20.3,1.72,2.14,3.65,'867f69')
for x in [18.4,22.20]:
    for k in range(13):
        arch_ring(x,1.68,2.22,.45,['c3ad88','dec59a','d1b88c'][k%3],k*math.pi/13+.005,(k+1)*math.pi/13-.005,3)
    for side in [-1,1]:
        for i in range(4):
            rounded(route,stone,['c1ad84','d2b78d'][i%2],(x,.10+i*.39,centre(x)[2]+side*1.96),(.48,.38,.55),.04)
for s in [-1,1]:
    zz=centre(20.3)[2]
    rounded(route,stone,'91886d',(20.3,.69,zz+s*1.92),(3.76,1.7,.47),.07)
    # Low planted embankments reveal both end portals and leave the camera a sight line.
    for k in range(4):
        x=18.95+k*.85
        egg(route,stone,['9d9275','9e956e','aaa07e','a69875'][k],(x,.41,zz+s*(2.24+.11*k)),(.63,.69,.56),11,6)
        egg(route,leaf,['7e9b59','839e63','829b60','94aa67'][k],(x,.93,zz+s*(2.18+.07*k)),(.56,.27,.41),11,6)
    for x in [18.68,19.48,20.28,21.08,21.88]:
        for row in range(3):
            rounded(route,stone,['ab9776','baa47e','ae9d7c'][row],(x,.29+row*.43,zz+s*2.15),(.75,.39,.16),.044)
# A planted roof follows the arch instead of a single large crown hiding the mouth.
for k in range(5):
    x=18.88+k*.69
    for z in [-.95,-.24,.55,1.08]:
        y=1.52+math.sqrt(2.14**2-z*z)
        egg(route,leaf,['829661','839d62','92a96c','889e65'][k%4],(x,y,centre(x)[2]+z),(.51,.22,.48),10,6)
# Station buildings with terracotta dormer roofs, inset windows and hanging clocks.
def cottage(x,z,scale,roof,clock=False):
    def pt(dx,y,dz):return x+dx*scale,y*scale-.18,z+dz*scale
    def box(dx,y,dz,w,h,d,c,m=wood):
        rounded(route,m,c,pt(dx,y,dz),(w*scale,h*scale,d*scale),.038*scale)
    box(0,1.02,0,3.77,2.1,2.32,'f3cf90')
    for s in [-1,1]:
        for k in range(9):
            box(0,.22+k*.222,s*1.168,3.64,.02,.023,'d5aa75')
    # Gable runs along the x-axis, with gold fascia and raised metal seams.
    for s in [-1,1]:
        xx, yy,zz=pt(-2.12,2.14,s*1.5);ux,vv,ww=pt(2.12,2.14,s*1.5)
        a=pt(-2.12,3.14,0);b=pt(2.12,3.14,0)
        geom(route,enamel,roof,[a,b,(ux,vv,ww),(xx,yy,zz)],[(0,1,2,3)],False)
        for k in range(12):
            xx=-2.06+k*.37
            beam(route,enamel,'944d46',pt(xx,3.15,0),pt(xx,2.15,s*1.50),.044*scale,.041*scale)
        beam(route,wood,'ffdfa0',pt(-2.16,2.12,s*1.50),pt(2.16,2.12,s*1.50),.11*scale,.11*scale)
        for end in [-1,1]:
            beam(route,wood,'f9d697',pt(end*2.12,3.15,0),pt(end*2.12,2.14,s*1.50),.11*scale,.09*scale)
    for end in [-1,1]:
        geom(route,wood,'e7b779',[pt(end*1.87,2.00,-1.12),pt(end*1.87,2.00,1.12),pt(end*1.87,2.9,0)],[(0,1,2)],False)
    for winx in [-1.21,1.19]:
        box(winx,1.18,1.19,.74,1.02,.075,'fff0b8')
        box(winx,1.19,1.24,.56,.81,.035,'527e82',glass)
        box(winx,1.19,1.27,.052,.83,.04,'ffe6a1')
        box(winx,1.25,1.27,.57,.056,.04,'ffe6a1')
        box(winx,.69,1.28,.85,.13,.23,'c9764b')
    box(0,.95,1.20,.65,1.67,.12,'267f7b',enamel)
    box(0,1.26,1.27,.44,.63,.06,'9bc6af',glass)
    egg(route,metal,golden,pt(.22,.82,1.32),(.05*scale,)*3,9,4)
    box(1.26,2.91,-.38,.45,1.07,.44,'bb7758',stone)
    box(1.26,3.46,-.38,.53,.13,.53,'e6b48c',stone)
    if clock:
        for s in [-1,1]:
            rod(route,wood,cream,pt(s*2.5,0,1.84),pt(s*2.5,2.37,1.84),.087*scale)
        cap_roof(route,pt(0,0,1.65),5.55*scale,1.24*scale,2.34*scale,.19*scale,teal)
        cx,cy,cz=pt(0,2.13,1.91)
        for r,w,c,m in [(.30,.10,brass,metal),(.245,.135,cream,enamel)]:
            rod(route,m,c,(cx,cy,cz),(cx,cy,cz+w*scale),r*scale,n=24)
        for dx,dy in [(0,.17),(.14,-.026)]:
            rod(route,metal,ink,(cx,cy,cz+.15*scale),(cx+dx*scale,cy+dy*scale,cz+.15*scale),.018*scale,n=6)
    return

for x,roof in [(-12,'bf6654'),(2.6,'ca7456'),(32,'96725c')]:
    zz=centre(x)[2]
    cottage(x,zz-3.72,1.02,roof,True)
    rounded(route,stone,'bbac8d',(x,.001,zz-2.32),(7.2,.36,2.28),.14)
    for k in range(13):
        rounded(route,stone,'dfc99a',(x-3.18+k*.53,.198,zz-1.28),(.49,.048,.20),.018)
    for k in [-2.23,2.25]:
        X=x+k
        rod(route,metal,teal,(X,.18,zz-1.82),(X,2.31,zz-1.82),.049,n=9)
        lathe(route,metal,teal,(X,2.3,zz-1.82),[(0,.14),(.28,.26),(.32,.21)],'y',12)
        egg(route,glass,'ffdf94',(X,2.45,zz-1.82),(.12,.17,.12),12,6)
for x,z in [(-22,-8),(-5,-12),(7,-11),(17,-10),(27,-7),(38,-12)]:
    cottage(x,z,rng.uniform(.7,.94),rng.choice(['bc7964','76978a','ca8c60']))

# A small waiting deck at each pickup is clear of both running lines.
# A timber crossing lets the visitor reach either coach position after coupling.
for x in [-13.65,.35]:
    for j in range(11):
        xx=x+(j-5)*.30
        X,_,Z=lateral(xx,3.85)
        rounded(route,wood,['a97653','b2825a','ad7b58'][j%3],(X,.035,Z),(.32,.21,1.53),.026)
    for end in [-1,1]:
        X,_,Z=lateral(x+1.45*end,4.5)
        rod(route,metal,teal,(X,.13,Z),(X,.86,Z),.073,n=10)
        egg(route,metal,golden,(X,.91,Z),(.087,.067,.087),11,6)
    for xx in [-.42,-.14,.14,.42]:
        X,_,Z=lateral(x+xx,2.12)
        # Flush crossing planks fit between the polished rail heads.
        rounded(route,wood,'a58a60',(X,.023,Z),(.23,.075,.78),.018)
# Botanical silhouettes: lobed broadleaf crowns, branching trunks, alternating
# light-catching cedar whorls, two-tone foxgloves, grass blades and daisy meadows.
def cedar(x,z,h):
    y=terrain(x,z)
    rod(route,wood,'906746',(x,y,z),(x+.05,y+h*.80,z),h*.042,h*.018,7)
    for j in range(3):
        sec=[]
        for lev,r in [(0,.76),(.16,1),(.62,.55),(1,.02)]:
            row=[]
            for k in range(10):
                th=k*TAU/10+j*.53
                rr=h*(.31-j*.056)*r*(1+.103*math.sin(k*2.37+j))
                row.append((x+rr*math.cos(th),y+h*(.15+j*.19+lev*(.49-j*.01))+.05*h*(1-lev)*math.sin(k*3.2+j),z+rr*math.sin(th)))
            sec.append(row)
        rings(route,leaf,['478572','509279','73a87c'][j],sec)
def orchard(x,z,h):
    y=terrain(x,z)
    rod(route,wood,'957054',(x,y,z),(x,y+h*.74,z),h*.052,h*.031,n=8)
    for k in range(4):
        th=k*TAU/4+.38
        X=x+.19*h*math.cos(th);Z=z+.19*h*math.sin(th)
        rod(route,wood,'a78261',(x,y+h*.35,z),(X,y+h*.70,Z),h*.029,h*.017,n=6)
        egg(route,leaf,['78aa6f','8bb46e','99bd72','75a874'][k],(X,y+h*(.68+.12*(k%2)),Z),(.25*h,.25*h,.24*h),10,6)
    egg(route,leaf,'98bc72',(x,y+h*.87,z),(h*.25,h*.20,h*.25),11,6)
for i in range(290):
    x=rng.uniform(-38,47); z=rng.uniform(-27,22)
    rel=z-centre(x)[2]
    if -6.1<rel<8 or 5<rel<16 and -25<x<39 or abs(x-10)<2.3:continue
    if any((x-X)**2+(z-Z)**2<4.6 for X,Z in [(-22,-8),(-5,-12),(7,-11),(17,-10),(27,-7),(38,-12)]):continue
    (cedar if i%3 else orchard)(x,z,rng.uniform(2.2,5.9))
for i in range(170):
    x=rng.uniform(-23,37); z=centre(x)[2]+rng.choice([-1,1])*rng.uniform(1.66,6.6)
    if (-23<=x<=-8 and 0<z-centre(x)[2]<3.7) or abs(x-10)<2.5 or 17<x<23 or any(abs(x-a)<4.1 and z<centre(x)[2] for a in [-12,2.6,32]):continue
    y=terrain(x,z)
    for j in range(3):
        X=x+(j-1)*.14; Z=z+(j%2)*.14
        flower(route,leaf,X,y,Z,rng.uniform(.19,.36),rng.choice(['fff3cd','e98d81','f6ca60','bba9d4']),j*.49)
# Distant hill silhouettes graduate to warm blue-green mist.
for i in range(36):
    angle=i*TAU/36;X=4+56*math.cos(angle);Z=37*math.sin(angle);h=rng.uniform(1.7,4.3)
    sec=[]
    for j,(frac,rad) in enumerate([(0,1),(.34,.86),(.64,.56),(.87,.28),(1,.03)]):
        row=[]
        for k in range(12):
            th=k*TAU/12;rr=rad*(7.5+1.5*math.sin(k*3+i))
            row.append((X+rr*math.cos(th),-.3+frac*h+.42*math.sin(i+k)*(1-frac),Z+rr*math.sin(th)))
        sec.append(row)
    rings(route,leaf,lambda j,k: ['90af9b','9eb8a1','acc4af','c0cbb5'][j],sec)
OUT=root/'optional/railway/railway-v21.glb'
export_glb(OUT)
print('Railway GLB',OUT.stat().st_size)
