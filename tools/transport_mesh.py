"""Small Blender game-space mesh batcher shared by the V21 transport assets.
Points are specified in right-handed Three.js coordinates, with Y facing up.
Object groups form the articulated joints. Meshes are batched by material.
"""
import math
import random
import tempfile
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector
from PIL import Image
import numpy as np

TAU = 2 * math.pi
batches = {}
materials = {}
groups = {}
tmp = tempfile.TemporaryDirectory()


def blender(v):
    x,y,z=v
    return x,-z,y


def part(name, xyz=(0,0,0), parent=None):
    o=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(o)
    if parent:
        o.parent=groups[parent]
    o.location=blender(xyz)
    groups[name]=o
    return name


def linear(rgb):
    return tuple((c/255/12.92 if c<=10 else ((c/255+.055)/1.055)**2.4)
                 for c in bytes.fromhex(rgb))


def material(name,rough,metal=0,detail=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    p=tree.nodes.get('Principled BSDF')
    c=tree.nodes.new('ShaderNodeVertexColor')
    c.layer_name='Tint'
    tree.links.new(c.outputs['Color'],p.inputs['Base Color'])
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if detail:
        size=128
        ng=np.random.default_rng(24)
        yy,xx=np.mgrid[:size,:size]
        phase=TAU*xx/size
        noise=ng.normal(0,1,(size,size))
        if detail=='grain':
            h=np.sin(yy/size*TAU*14+np.sin(phase)*2+np.sin(phase*3)*.7)*.35+noise*.08
        elif detail=='pebbles':
            h=noise*.36+np.sin(phase*6)*np.sin(yy/size*TAU*9)*.12
        else:
            h=noise*.08+np.sin(phase*16)*.13
        nx=np.roll(h,1,1)-np.roll(h,-1,1)
        ny=np.roll(h,1,0)-np.roll(h,-1,0)
        normal=np.dstack((nx,ny,np.ones_like(h)*2.5))
        normal/=np.linalg.norm(normal,axis=2)[:,:,None]
        for kind,arr in [('normal',np.uint8((normal*.5+.5)*255)),
                         ('orm',np.uint8(np.stack([np.ones_like(h), np.clip(rough+h*.16,0,1),np.zeros_like(h)+metal],2)*255))]:
            path=Path(tmp.name)/(detail+'-'+kind+'.png')
            Image.fromarray(arr).save(path)
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=bpy.data.images.load(str(path))
            tex.image.colorspace_settings.name='Non-Color'
            if kind=='normal':
                nm=tree.nodes.new('ShaderNodeNormalMap')
                nm.inputs['Strength'].default_value=.48
                tree.links.new(tex.outputs['Color'],nm.inputs['Color'])
                tree.links.new(nm.outputs['Normal'],p.inputs['Normal'])
            else:
                sep=tree.nodes.new('ShaderNodeSeparateColor')
                tree.links.new(tex.outputs['Color'],sep.inputs[0])
                tree.links.new(sep.outputs['Green'],p.inputs['Roughness'])
                tree.links.new(sep.outputs['Blue'],p.inputs['Metallic'])
    materials[name]=m


def geom(owner,mat,col,verts,faces,smooth=True):
    b=batches.setdefault((owner,mat),[[],[],[],[]])
    base=len(b[0]); b[0].extend(blender(p) for p in verts)
    cols=[col]*len(faces) if isinstance(col,str) else col
    for f,c in zip(faces,cols):
        b[1].append(tuple(base+i for i in f))
        b[2].append(c)
        b[3].append(smooth)


def rings(owner,mat,col,sections,closed=True,smooth=True):
    n=len(sections[0]); fs=[]; cs=[]
    for i in range(len(sections)-1):
        for j in range(n if closed else n-1):
            k=(j+1)%n
            fs.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
            cs.append(col(i,j) if callable(col) else col)
    if closed:
        fs += [tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))]
        cs += [cs[0],cs[-1]]
    geom(owner,mat,cs,[p for row in sections for p in row],fs,smooth)


def egg(owner,mat,color,p,scale,N=16,L=9):
    x,y,z=p; a,b,c=scale
    sec=[]
    for l in range(L+1):
        v=(l/L-.5)*math.pi*.9998
        sec.append([(x+a*math.cos(v)*math.cos(j*TAU/N),y+b*math.sin(v),z-c*math.cos(v)*math.sin(j*TAU/N)) for j in range(N)])
    rings(owner,mat,color,sec)


def rod(owner,mat,color,p,q,r,R=None,n=10):
    a,b=Vector(p),Vector(q)
    axis=(b-a).normalized()
    u=axis.cross(Vector((0,0,1)) if abs(axis.z)<.85 else Vector((0,1,0))).normalized()
    v=axis.cross(u).normalized()
    sections=[[tuple(c+rad*(math.cos(i*TAU/n)*u+math.sin(i*TAU/n)*v)) for i in range(n)] for c,rad in [(a,r),(b,r if R is None else R)]]
    rings(owner,mat,color,sections)


def rounded(owner,mat,color,p,s,r=.05):
    x,y,z=p; w,h,d=[k/2 for k in s]
    r=min(r,w*.95,d*.95,h*.95)
    sections=[]
    for dy,inset in [(-h,r*.68),(-h+r*.32,r*.2),(-h+r,0),(h-r,0),(h-r*.32,r*.2),(h,r*.68)]:
        row=[]
        for sx,sz,angle in [(1,-1,0),(-1,-1,90),(-1,1,180),(1,1,270)]:
            for k in range(4):
                th=math.radians(angle+k*30)
                row.append((x+sx*(w-r)+(r-inset)*math.cos(th),y+dy,z+sz*(d-r)-(r-inset)*math.sin(th)))
        sections.append(row)
    rings(owner,mat,color,sections)


def export_glb(out):
    import bmesh
    for (owner,surface),(verts,faces,colors,smooth) in batches.items():
        mesh=bpy.data.meshes.new(owner+' '+surface)
        mesh.from_pydata(verts,[],faces);mesh.update()
        tint=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='CORNER')
        uv=mesh.uv_layers.new(name='Planar detail') if surface in ['Wood grain','Tarmac and stone','Travel cloth','Alpine meadow'] else None
        table={}
        for f,c,sm in zip(mesh.polygons,colors,smooth):
            f.use_smooth=sm
            rgb=table.setdefault(c,(*linear(c),1))
            for i in f.loop_indices:
                tint.data[i].color=rgb
                if uv:
                    x,y,z=verts[mesh.loops[i].vertex_index]
                    a=f.normal
                    if surface=='Alpine meadow':
                        uv.data[i].uv=(x*.25,-y*.25)
                        continue
                    uv.data[i].uv=(x*.66,(-y if abs(a.z)>.65 else z)*.66) if abs(a.x)<.7 else (-y*.66,z*.66)
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free()
        o=bpy.data.objects.new(owner+' '+surface,mesh);bpy.context.collection.objects.link(o)
        o.parent=groups[owner];mesh.materials.append(materials[surface])
    out.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_extras=True)


def flower(owner, mat, x, y, z, height, hue, phase):
    """A five-petalled meadow flower and paired leaves, batched into the existing foliage mesh."""
    bud=(x+.09*height,y+height,z-.05*height)
    rod(owner,mat,'537a40',(x,y,z),bud,.017*height,.012*height,n=4)
    for side in [-1,1]:
        a=(x,y+height*.38,z)
        geom(owner,mat,'80ac53',[a,(x+side*.16*height,y+.58*height,z+.09*height),
             (x+side*.39*height,y+.71*height,z+.10*height),(x+side*.18*height,y+.46*height,z+.045*height)],[(0,1,2,3),(3,2,1,0)])
    radius=height*.27
    for i in range(5):
        th=phase+TAU*i/5
        pts=[bud]
        for a,l in [(-.84,.56),(-.44,1),(.05,1.11),(.49,.97),(.84,.55)]:
            pts.append((bud[0]+radius*l*math.cos(th+a),bud[1]+radius*l*.28,bud[2]+radius*l*math.sin(th+a)))
        geom(owner,mat,hue,pts,[(0,5,4,3,2,1),(1,2,3,4,5,0)])
    egg(owner,mat,'e9a338',(bud[0],bud[1]+radius*.15,bud[2]),(radius*.37,radius*.24,radius*.37),7,4)
