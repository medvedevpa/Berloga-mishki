"""Model and render the three V20 visitors. Run: blender -b -t 2 -P tools/build-guests.py.

All shapes, surface colours, fibre tiles and portrait lighting are authored here.
Coordinates use metres, Z up, viewer on negative Y. Each articulated part stores
its geometry relative to its own pivot. No published assets are overwritten.
"""
import math
import random
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'optional/house'
OUT.mkdir(exist_ok=True, parents=True)
TAU = math.tau
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
tmp = TemporaryDirectory()


def srgb(code):
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)
                 for v in (int(code[i:i+2], 16)/255 for i in (0, 2, 4)))


def lerp(a, b, t):
    return tuple(x * (1-t) + y*t for x, y in zip(a, b))


def smooth(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)


def surfmat(name, rough, texture=None):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    bs = nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Specular IOR Level'].default_value = .38
    attr = nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Paint'
    links.new(attr.outputs['Color'], bs.inputs['Base Color'])
    if texture:
        image = bpy.data.images.load(str(texture))
        image.colorspace_settings.name = 'Non-Color'
        image.pack()
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = image
        normal = nodes.new('ShaderNodeNormalMap')
        normal.inputs['Strength'].default_value = .72
        links.new(tex.outputs['Color'], normal.inputs['Color'])
        links.new(normal.outputs['Normal'], bs.inputs['Normal'])
    return material


def tile(name, cloth=False):
    """Periodic micro-normal maps, generated at 2x then filtered to reduce shimmer."""
    n = 256
    noise = random.Random(202018 if cloth else 202019)
    if cloth:
        yy, xx = np.mgrid[0:n, 0:n]
        h = (np.cos(xx*TAU/16)*np.cos(yy*TAU/32)**2 +
             np.cos(yy*TAU/16)*np.sin(xx*TAU/32)**2)*.43
    else:
        height = Image.new('L', (n, n), 110)
        draw = ImageDraw.Draw(height)
        for i in range(1200):
            x, y = noise.randrange(n), noise.randrange(n)
            length = noise.randrange(7, 26)
            sweep = noise.choice([-2,-1,0,1,2,3])
            value = noise.randrange(62, 177)
            for dx in [-n, 0, n]:
                for dy in [-n, 0, n]:
                    px, py = x+dx, y+dy
                    draw.line([(px,py), (px+sweep*.4+1,py+length*.55),(px+sweep,py+length)], fill=value, width=2)
        h = np.asarray(height.filter(ImageFilter.GaussianBlur(1)), dtype=float)/124
    dx = (np.roll(h,-1,1)-np.roll(h,1,1))*.83
    dy = (np.roll(h,-1,0)-np.roll(h,1,0))*.83
    normals = np.stack([-dx, dy, np.ones_like(dx)], axis=2)
    normals /= np.linalg.norm(normals,axis=2)[:,:,None]
    path = Path(tmp.name)/(name+'.png')
    Image.fromarray(np.uint8((normals*.5+.5)*255)).save(path)
    return path


FUR = surfmat('Velour • directional nap', .84, tile('Fibre'))
FABRIC = surfmat('Cotton • woven twill', .78, tile('Weave', True))
SATIN = surfmat('Smooth bill, pads and thread', .54)
GLASS = surfmat('Polished inset eyes', .25)
PALETTE = {}
BUFFERS = defaultdict(lambda: [[], [], [], []])
PIVOTS = {}
ROOTS = {}


def color(code):
    if not isinstance(code, str):
        return code
    if code not in PALETTE:
        PALETTE[code] = srgb(code)
    return PALETTE[code]


def pivot(name, co, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    PIVOTS[name] = Vector(co)
    obj.location = Vector(co) - (PIVOTS[parent.name] if parent else Vector((0,0,0)))
    return obj


def grid(parent, mat, rows, cols, shape, shades, repeat=(1,1)):
    """Append a smooth parametric surface to an articulated part's material batch."""
    coords, faces, pigment, uv = BUFFERS[(parent,mat)]
    start = len(coords)
    origin = PIVOTS[parent.name]
    for i in range(rows+1):
        v = i/rows
        for j in range(cols):
            u = j/cols
            xyz = shape(u,v)
            coords.append(tuple(Vector(xyz)-origin))
            pigment.append(color(shades(u,v,xyz) if callable(shades) else shades))
    for i in range(rows):
        for j in range(cols):
            a=start+cols*i+j
            b=start+cols*i+(j+1)%cols
            faces.append((a,b,b+cols,a+cols))
            u0,u1 = j/cols*repeat[0],(j+1)/cols*repeat[0]
            v0,v1 = i/rows*repeat[1],(i+1)/rows*repeat[1]
            uv.extend(((u0,v0),(u1,v0),(u1,v1),(u0,v1)))


def ell(parent, mat, c, r, shade, twist=0, sizes=(12,24), bend=0):
    """Soft closed shape. Positive tilt tips its crown towards positive X."""
    sn, cs = math.sin(twist), math.cos(twist)
    def surface(u,v):
        lat = math.pi*(v-.5)
        z = math.sin(lat)*r[2]
        s = max(.001, math.cos(lat))
        x = r[0]*math.cos(u*TAU)*s*(1+bend*math.sin(lat))
        return c[0]+x*cs+z*sn, c[1]+r[1]*math.sin(u*TAU)*s, c[2]+z*cs-x*sn
    grid(parent,mat,*sizes,surface,shade,(2,1.3))


def sample(keys,t):
    """Uniform Catmull-Rom interpolation through authored section rings."""
    n = len(keys)-1
    k = min(n-1,int(t*n))
    f = t*n-k
    a,b,c,d = keys[max(0,k-1)],keys[k],keys[k+1],keys[min(n,k+2)]
    return [(.5*((2*q)+(-p+r)*f+(2*p-5*q+4*r-s)*f*f+(-p+3*q-3*r+s)*f**3)) for p,q,r,s in zip(a,b,c,d)]


def loft(parent, mat, keys, shade, sizes=(22,36), repeat=(3,2)):
    """A closed, continuously modelled stack of asymmetric elliptical sections."""
    def surface(u,v):
        x,y,z,rx,ry = sample(keys,v)
        return x+max(.0003,rx)*math.cos(u*TAU), y+max(.0003,ry)*math.sin(u*TAU),z
    grid(parent,mat,*sizes,surface,shade,repeat)


def stroke(parent, mat, points, width, shade, steps=12, sides=6):
    """Pressure-tapered three-dimensional stitch, smile, seam or lock of fur."""
    def surface(u,v):
        p = Vector(sample(points,v))
        delta = Vector(sample(points,min(1,v+.001)))-Vector(sample(points,max(0,v-.001)))
        axis = delta.normalized()
        ref = Vector((0,1,0)) if abs(axis.y)<.94 else Vector((1,0,0))
        side = axis.cross(ref).normalized()
        up = axis.cross(side)
        thin = max(.03,math.sin(math.pi*v)**.44)
        return p+width*thin*(math.cos(u*TAU)*side+math.sin(u*TAU)*up)
    grid(parent,mat,steps,sides,surface,shade)


def textured(base, light, belly, width):
    a,b,c = color(base),color(light),color(belly)
    def shade(u,v,p):
        x,y,z = p
        variation = .12+.13*math.cos(u*TAU+1.5)+.055*math.sin(v*9)
        fur = lerp(a,b,max(0,variation))
        front = max(0,-math.sin(u*TAU))
        return lerp(fur,c,smooth((.52-v)*8)*smooth((front-width)*4))
    return shade


DARK='39282C'
CREAM='FFF2DC'
TOAST='965A38'
FRECKLE='A76B4B'
EYES_GLINT='FFFEF3'


def eyes(prefix, head, species, basez, cy, dx):
    iris = {'Rabbit':('402B25','C6883D'), 'Fox':('343D39','96BD71'),'Duck':('2F394A','6EBAD5')}[species]
    size = 1.04 if species=='Duck' else 1
    for s, side in [(-1,'L'),(1,'R')]:
        x=s*dx
        z=basez+(.006 if side=='L' else 0)
        eye=pivot(prefix+'Eye'+side,(x,cy,z),head)
        # Entire eye including rim is compressed around its centre for blinks.
        ell(eye,SATIN,(x,cy+.011,z+.003),(.115*size,.064,.139*size),DARK,twist=s*.05)
        ell(eye,GLASS,(x,cy-.005,z-.001),(.106*size,.068,.126*size),'FFF6DC',twist=s*.05)
        irisnode=pivot(prefix+'Iris'+side,(x,cy-.060,z),eye)
        def irispaint(u,v,xyz,x=x,z=z):
            xx, yy, zz=xyz
            a=math.atan2((zz-z)/.1,(xx-x)/.084)
            ray=.09*(.5+.5*math.sin(23*a+2*math.sin(11*a)))
            t=min(1,max(0,.37+.37*(z-zz)/.1+ray))
            return lerp(color(iris[0]),color(iris[1]),t)
        ix=x-s*.008
        ell(irisnode,GLASS,(ix,cy-.060,z+.001),(.087*size,.034,.101*size),irispaint,sizes=(16,36))
        ell(irisnode,GLASS,(ix,cy-.084,z+.009),(.057*size,.024,.072*size),'241C24')
        ell(irisnode,GLASS,(ix-.025,cy-.107,z+.047),(.026,.008,.024),EYES_GLINT,sizes=(8,14))
        ell(irisnode,GLASS,(ix+.023,cy-.107,z-.021),(.010,.005,.010),'E3EFF9',sizes=(6,10))
        if species=='Fox':
            stroke(eye,SATIN,[(x+s*.070,cy-.036,z+.085),(x+s*.112,cy-.021,z+.089),(x+s*.132,cy-.001,z+.103)],.011,DARK)
        stroke(head,FUR,[(x-s*.060,cy+.054,z+.162),(x,cy+.054,z+.178),(x+s*.078,cy+.074,z+.150)],.014,
               '985F41' if species=='Rabbit' else '80482F' if species=='Fox' else 'CF842B')


def ear(prefix,head,s,side,species):
    rabbit=species=='Rabbit'
    base=1.43 if rabbit else 1.40
    x=s*(.143 if rabbit else .226)
    node=pivot(prefix+'Ear'+side,(x,.015,base),head)
    if rabbit:
        coords=[(x,.025,base,.06,.052),(x+s*.020,.043,1.56,.096,.073),(x+s*.051,.048,1.75,.113,.071),
                (x+s*(.097 if s==-1 else .043),.038,1.94 if s==-1 else 1.91,.083,.047),
                (x+s*(.12 if s==-1 else .037),.028,2.01 if s==-1 else 1.97,.003,.003)]
        def interior(u,v,p):
            front = max(0,-math.sin(u*TAU))
            m = smooth((front-.43)*4)*smooth((v-.09)*8)*smooth((.95-v)*8)
            return lerp(color('EBC6A4'),color('D38D88'),m)
    else:
        coords=[(x,.042,base-.027,.13,.093),(x+s*.035,.048,1.50,.144,.097),
                (x+s*.067,.070,1.64,.101,.063),(x+s*.093,.096,1.77,.018,.016),(x+s*.091,.093,1.79,.002,.001)]
        def interior(u,v,p):
            front=max(0,-math.sin(u*TAU))
            edge=lerp(color('E37B37'),color('69463E'),smooth((v-.64)*4))
            inside=lerp(color('EDBEA9'),color('B27978'),v)
            return lerp(edge, inside, smooth((front-.56)*5)*smooth((v-.09)*9)*smooth((.93-v)*9))
    loft(node,FUR,coords,interior,(19,30))


def forelock(prefix,head,species):
    base={'Rabbit':1.51,'Fox':1.48,'Duck':1.46}[species]
    shade={'Rabbit':'E9C3A2','Fox':'DA7837','Duck':'F5C459'}[species]
    for dx,length,skew in [(-.073,.099,-.044),(-.012,.143,.055),(.052,.09,.078)]:
        loft(head,FUR,[(dx,-.083,base-.038,.044,.061),
                        (dx+.2*skew,-.098,base+.008,.060,.055),
                        (dx+.7*skew,-.094,base+length*.66,.034,.029),
                        (dx+skew,-.080,base+length,.001,.001)],shade,(9,16))


def muzzle(prefix,head,species):
    rabbit=species=='Rabbit'
    mouthz=1.054 if rabbit else 1.025
    front=-.342 if rabbit else -.384
    jaw=pivot(prefix+'Jaw',(0,-.222,mouthz+.013),head)
    ell(jaw,FUR,(0,-.245,mouthz-.031),(.119,.095,.073),CREAM)
    # A softly curved mouth flanked by two separately shaded whisker pillows.
    ell(jaw,SATIN,(0,front+.011,mouthz+.006),(.091,.018,.051),'6A3A39')
    ell(jaw,SATIN,(0,front-.005,mouthz-.018),(.049,.010,.018),'EB9991')
    for s in [-1,1]:
        ell(head,FUR,(s*.075,front+.061,mouthz+.065),
            (.111 if rabbit else .128,.097,.083 if rabbit else .073),CREAM,twist=-s*.12)
        for j,(xx,zz) in enumerate([(.054,.071),(.084,.083),(.092,.055)]):
            ell(head,SATIN,(s*xx,front-.034+.004*j,mouthz+zz),(.007,.004,.006),FRECKLE,sizes=(5,8))
        if rabbit:
            for j in range(2):
                stroke(head,SATIN,[(s*.129,front-.011,mouthz+.07+j*.013),
                                   (s*.212,front+.002,mouthz+.07+j*.029),
                                   (s*.291,front+.015,mouthz+.064+j*.043)],.0024,'B99779',8,5)
    nosez=mouthz+.118
    ncol='BF7D72' if rabbit else '443232'
    loft(head,SATIN,[(0,front-.046,nosez-.032,.003,.003),(0,front-.047,nosez-.014,.045,.024),
                     (0,front-.038,nosez+.015,.064,.034),(0,front-.029,nosez+.030,.040,.021),
                     (0,front-.029,nosez+.033,.002,.002)],ncol,(10,22))
    if rabbit:
        ell(jaw,SATIN,(-.011,front-.008,mouthz+.022),(.018,.007,.022),'FFEDCF',sizes=(7,12))


def head_and_face(prefix,body):
    duck=prefix=='Duck'
    head=pivot(prefix+'Head',(0,0,.92),body)
    keys=[(0,-.015,.885,.061,.079),(0,-.038,.932,.174,.160),(0,-.042,1.012,.268,.227),
          (0,-.034,1.133,.340,.265),(0,-.013,1.27,.334,.249),
          (0,.007,1.4,.285,.221),(0,.018,1.501,.178,.155),(0,.019,1.545,.007,.008)]
    if prefix=='Fox':
        keys[3]=(0,-.023,1.138,.356,.258)
        keys[1]=(0,-.060,.94,.156,.162)
    if duck:
        keys=[(x,y+.006,z-.026,rx*1.016,ry) for x,y,z,rx,ry in keys]
    def paint(u,v,p):
        x,y,z=p
        if duck:
            base=lerp(color('F6CA60'),color('FFE9A2'),.25+.32*(1-v))
            blush = math.exp(-((abs(x)-.242)/.059)**2-((z-1.11)/.058)**2)*smooth((-y-.10)*7)
            return lerp(base,color('F6AB67'),blush*.72)
        fox=prefix=='Fox'
        side=abs(x)/.34
        smalltuft=.013*math.sin(side*19)+.007*math.sin(side*41)
        line=(1.133 if fox else 1.066)+(.10 if fox else .06)*side+smalltuft
        factor=smooth((line-z)*30+.50)*smooth((.12-y)*7)
        base=lerp(color('D86B2D' if fox else 'DAB290'),color('F7A04E' if fox else 'EAC9A6'),
                  .34+.15*math.cos(u*TAU+1.5)+.18*math.sin(v*math.pi))
        return lerp(base,color('FFE9C9' if fox else 'F5DEC2'),factor)
    loft(head,FUR,keys,paint,(30,56))
    if duck:
        # Domed bill with a rounded projecting lip and a separate movable lower bill.
        jaw=pivot(prefix+'Jaw',(0,-.19,1.075),head)
        ell(jaw,SATIN,(0,-.29,1.063),(.144,.144,.047),'D98435',sizes=(13,30))
        ell(head,SATIN,(0,-.30,1.086),(.149,.154,.043),'AB642C',sizes=(12,30))
        loft(head,SATIN,[(0,-.302,1.082,.041,.087),(0,-.308,1.093,.151,.160),
                         (0,-.280,1.113,.144,.154),(0,-.254,1.145,.090,.090),
                         (0,-.235,1.158,.006,.010)],'F7A540',(14,36))
        for s in [-1,1]:
            ell(head,SATIN,(s*.056,-.324,1.133),(.012,.017,.007),'AD6C38',twist=s*.18,sizes=(6,10))
        eyes(prefix,head,prefix,1.258,-.216,.143)
    else:
        muzzle(prefix,head,prefix)
        eyes(prefix,head,prefix,1.277,-.220,.151)
        for s,label in [(-1,'L'),(1,'R')]:
            ear(prefix,head,s,label,prefix)
    forelock(prefix,head,prefix)
    return head


def character(prefix):
    root=pivot('Guest'+prefix,(0,0,0))
    ROOTS[prefix]=root
    torso=pivot(prefix+'Torso',(0,0,.55),root)
    duck=prefix=='Duck'
    fox=prefix=='Fox'
    coat='518C88' if fox else 'E7B340' if duck else '74A9BA'
    fur='E48A48' if fox else 'FFE09A' if duck else 'E7C3A3'
    loft(torso,FABRIC,[(0,0,.22,.12,.11),(0,.01,.32,.25,.17),(0,.015,.53,.255,.19),
                       (0,.01,.76,.20,.15),(0,0,.91,.12,.10),(0,0,.94,.04,.04)],coat,(24,40))
    # Sewn front placket, collar, buttons and two patch pockets.
    stroke(torso,FABRIC,[(0,-.176,.33),(0,-.199,.53),(0,-.158,.77),(0,-.109,.88)],.018,'FFF1CF',20,8)
    for z in [.45,.60,.75]:
        ell(torso,SATIN,(0,-.205 if z<.7 else -.175,z),(.022,.015,.022),'B77A3C',sizes=(7,12))
    for s,side in [(-1,'L'),(1,'R')]:
        ell(torso,FABRIC,(s*.125,-.168,.43),(.073,.027,.079),coat,twist=s*.14)
        stroke(torso,SATIN,[(s*.18,-.195,.46),(s*.13,-.203,.446),(s*.08,-.195,.46)],.005,'EBD8AC')
        arm=pivot(prefix+'Arm'+side,(s*.195,.005,.79),torso)
        ell(arm,FABRIC,(s*.258,-.005,.63),(.105,.109,.219),coat,twist=s*.30)
        ell(arm,FABRIC,(s*.299,-.03,.47),(.092,.10,.041),'FFF0CE',twist=s*.23)
        ell(arm,FUR,(s*.31,-.045,.409),(.095,.105,.101),fur,twist=s*.24)
        if not duck:
            ell(arm,FUR,(s*.235,-.11,.43),(.046,.05,.059),fur,twist=s*.2)
            for j in range(2):
                stroke(arm,SATIN,[(s*(.29+.035*j),-.137,.39),(s*(.287+.035*j),-.142,.423)],.003,'BB9879')
        if side=='R':pivot(prefix+'GripR',(s*.30,-.125,.40),arm)
        leg=pivot(prefix+'Leg'+side,(s*.128,.025,.31),root)
        ell(leg,FUR,(s*.127,.029,.19),(.092,.105,.155),fur)
        ell(leg,FUR,(s*.139,-.077,.072),(.137 if not duck else .16,.187,.070),fur if not duck else 'F6A548')
        if duck:
            for j in range(3):
                stroke(leg,SATIN,[(s*.139+(j-1)*.055,-.20,.078),(s*.139+(j-1)*.036,-.10,.105)],.006,'D48935')
    tail=pivot(prefix+'Tail',(0,.15,.35),torso)
    if fox:
        loft(tail,FUR,[(0,.16,.28,.06,.07),(.14,.26,.29,.13,.14),(.29,.32,.39,.18,.19),
                      (.39,.35,.58,.17,.17),(.43,.32,.76,.10,.11),(.40,.28,.85,.001,.001)],
             lambda u,v,p:lerp(color('D78242'),color('FFF0CF'),smooth((v-.65)*8)),(28,32))
    else:
        ell(tail,FUR,(0,.225,.35),(.12,.12,.12),'FFF0D6' if not duck else fur)
    head_and_face(prefix,torso)
    # An original cotton neckerchief ties each friend's silhouette together.
    ell(torso,FABRIC,(0,-.04,.87),(.14,.10,.039),'DC795F' if fox else 'BD736D' if not duck else '5A9690')
    ell(torso,FABRIC,(.07,-.112,.831),(.055,.032,.09),'DC795F' if fox else 'BD736D' if not duck else '5A9690',twist=-.4)


for species in ['Rabbit','Fox','Duck']:
    character(species)
for (owner,material),(verts,faces,colors,uv) in BUFFERS.items():
    mesh=bpy.data.meshes.new(owner.name+' '+material.name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    paint=mesh.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
    paint.data.foreach_set('color',[c for rgb in colors for c in (*rgb,1)])
    uv_layer=mesh.uv_layers.new(name='Weave')
    uv_layer.data.foreach_set('uv',[c for xy in uv for c in xy])
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    obj.parent=owner
bpy.ops.export_scene.gltf(filepath=str(OUT/'guests-v20.glb'),export_format='GLB',export_yup=True,
                          export_cameras=False,export_lights=False,export_materials='EXPORT')
print('GUESTS_READY', (OUT/'guests-v20.glb').stat().st_size,flush=True)

# Reproducible portraits for large child-facing contacts and the lightweight scene.
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=False
scene.render.resolution_x=512
scene.render.resolution_y=640
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.film_transparent=True
scene.world.color=(.24,.24,.24)
scene.view_settings.view_transform='AgX'
for location,energy,size in [((-3,-4,5),550,4),((3,-2,3),350,3),((1,3,4),600,3)]:
    light=bpy.data.lights.new('Portrait softbox','AREA');light.energy=energy;light.shape='DISK';light.size=size
    obj=bpy.data.objects.new('Portrait softbox',light);scene.collection.objects.link(obj);obj.location=location
    obj.rotation_euler=(Vector((0,0,1))-obj.location).to_track_quat('-Z','Y').to_euler()
camera=bpy.data.cameras.new('Portrait');cam=bpy.data.objects.new('Portrait',camera);scene.collection.objects.link(cam)
scene.camera=cam;cam.location=(2.6,-7,2.8);cam.rotation_euler=(Vector((0,0,1.03))-cam.location).to_track_quat('-Z','Y').to_euler()
camera.type='ORTHO';camera.ortho_scale=2.34
for species,slug in [('Rabbit','rabbit'),('Fox','fox'),('Duck','duck')]:
    for name,root in ROOTS.items():
        for obj in [root,*root.children_recursive]:obj.hide_render=name!=species
    renderpath=Path(tmp.name)/(slug+'.png');scene.render.filepath=str(renderpath)
    bpy.ops.render.render(write_still=True)
    Image.open(renderpath).save(ROOT/'assets'/('guest-'+slug+'-v20.webp'),quality=94,method=6)
print('PORTRAITS_READY',flush=True)
