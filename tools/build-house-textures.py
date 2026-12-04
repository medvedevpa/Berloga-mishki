"""Small repeatable V20 texture set. Called by build-house.py inside Blender."""
import math
import random

import numpy as np
from PIL import Image, ImageDraw


def make_textures(folder, repo):
    rng = np.random.default_rng(2020)
    w, h = 768, 384
    y, x = np.indices((h, w))
    u, v = x / w, y / h
    # Growth rings bend and close around knots. Fine fibres stay aligned with the plank.
    wave = v + .03*np.sin(2*np.pi*u) + .008*np.sin(6*np.pi*u+9*v)
    for cx, cy, size in [(.29,.57,.10),(.72,.18,.07),(.90,.91,.11)]:
        dx = np.minimum(abs(u-cx), 1-abs(u-cx))
        dy = (v-cy+.5)%1-.5
        wave += .11*dy*np.exp(-(dx/.13)**2)/(np.abs(dy)+size)*np.exp(-(dy/.18)**2)
    annual = np.cos(2*np.pi*(11*wave + .20*np.sin(12*np.pi*wave)))
    grain = 8.5*annual - 10*np.clip((annual-.69)/.31,0,1)**3
    grain += 2.4*np.sin(2*np.pi*(88*wave+.2*np.cos(8*np.pi*u))) + rng.normal(0,1.3,(h,w))
    grain += 3*np.cos(np.pi*2*(wave*2.0+u*.06))
    for cx,cy in [(.29,.57),(.72,.18),(.90,.91)]:
        radius = np.sqrt(((u-cx)/.068)**2+((v-cy)/.038)**2)
        grain -= (5+7*np.cos(radius*15)) * np.exp(-radius**2*1.6)
    wood = np.clip(np.array([221,180,125])[None,None,:]+grain[:,:,None]*[1,.9,.72],0,255).astype('uint8')
    Image.fromarray(wood).save(folder/'grain.jpg',quality=84,subsampling=0)
    # Embroidery uses concentric braid, scallops, seed stitches and eight-petal flowers.
    size = 768
    rug = Image.new('RGB',(size,size),'#d58448')
    draw=ImageDraw.Draw(rug)
    def disk(pos, radius, fill, outline=None, width=1):
        cx,cy=pos
        draw.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),fill,outline,width)
    def flower(cx,cy,r,ink):
        for j in range(6):
            a=math.tau*j/6
            disk((cx+math.cos(a)*r*.62,cy+math.sin(a)*r*.62),r*.39,ink)
        disk((cx,cy),r*.29,'#d99b42')
    middle=(size/2,size/2)
    for r,ink in [(381,'#69473b'),(377,'#e4b482'),(373,'#c45b42'),(361,'#f4cb85'),(355,'#197677'),(332,'#ebae66'),(326,'#a94b3a'),(318,'#f5d894'),(310,'#db9a61'),(306,'#f6d69d'),(296,'#edd19d')]:
        disk(middle,r,ink)
    for i in range(88):
        a=math.tau*i/88
        coords=[(384+344*math.cos(a+off),384+344*math.sin(a+off)) for off in (-.011,.011)]
        draw.line(coords,fill='#cee1b5',width=4)
    for i in range(28):
        a=math.tau*i/28
        cx,cy=384+284*math.cos(a),384+284*math.sin(a)
        flower(cx,cy,6,'#ad6848')
    for radius, ink in [(205,'#e6bf8c'),(198,'#f2d5a5'),(125,'#ddb480'),(121,'#f0ce99')]:
        disk(middle,radius,ink)
    # Delicate central compass blossom, leaves and starbursts read at play distance.
    for j in range(8):
        a=math.tau*j/8
        pts=[]
        for i in range(49):
            t=math.tau*i/48
            length=42+30*math.cos(t); across=12*math.sin(t)
            pts.append((384+length*math.cos(a)-across*math.sin(a),384+length*math.sin(a)+across*math.cos(a)))
        draw.polygon(pts,fill='#c48d60')
        cx,cy=384+102*math.cos(a),384+102*math.sin(a);disk((cx,cy),4,'#c08c5b')
    disk(middle,12,'#b07551')
    pix=np.asarray(rug).astype(float); y,x=np.indices((size,size))
    weave=(2.0*np.cos(y*2.2)+2.4*np.cos(x*2.2)+rng.normal(0,1.2,y.shape))[:,:,None]
    Image.fromarray(np.uint8(np.clip(pix+weave,0,255))).save(folder/'woven.jpg',quality=86)
    # Reuse the approved V14 forest beyond the openings. The room remains true geometry.
    forest=Image.open(repo/'assets/forest-backdrop-v14.png').convert('RGB')
    forest.thumbnail((1200,800),Image.Resampling.LANCZOS)
    forest.save(folder/'view.jpg',quality=87)
    # Hand-blocked cotton wallpaper. Small twig marks disappear naturally in the distance.
    s=256; paper=Image.new('RGB',(s,s),'#f4dfb4'); d=ImageDraw.Draw(paper)
    for yy in (0,128,256):
        for xx in ((0,128,256) if yy!=128 else (64,192)):
            d.line([(xx-6,yy+11),(xx+4,yy-9)],fill='#d5bc8a',width=2)
            d.ellipse((xx-9,yy-2,xx-2,yy+3),fill='#d8be91')
            d.ellipse((xx+2,yy-9,xx+9,yy-4),fill='#d8be91')
    paper.save(folder/'paper.jpg',quality=88)
    # Warm contact shadows are textured so reduced-motion / shadowless rendering retains volume.
    s=128; y,x=np.indices((s,s)); d=((x-(s-1)/2)/(s/2))**2+((y-(s-1)/2)/(s/2))**2
    rgba=np.zeros((s,s,4),dtype='uint8'); rgba[:,:,:3]=[69,42,31]
    rgba[:,:,3]=(115*np.clip(1-d,0,1)**3).astype('uint8')
    Image.fromarray(rgba).save(folder/'shade.png')
