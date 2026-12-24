"""Create an editable 16-bit cover. Run psd_passes.py in Blender first.
Uses psd-tools==1.28.0 in out/cover/psd_lib, OpenCV, and numpy.
"""
import sys
import os
from pathlib import Path
import cv2 as cv
import numpy as np
from pair import dest, OUT, W, H, scale, fit, diffuse, load, prep
sys.path.insert(0,str(OUT/'psd_lib'))
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer,Group
from psd_tools.psd.image_resources import ImageResource
from psd_tools.psd.tagged_blocks import TaggedBlocks
from psd_tools.constants import BlendMode,Resource,Tag,Compression
from psd_tools.composite import composite

stills=OUT/'psd_passes'
file=dest/'Rainbow_Factory_Layered_4K.psd'
def group(parent,title):
    g=Group.new(parent,'Group',open_folder=True)
    g.name=title
    g.blend_mode=BlendMode.PASS_THROUGH
    return g

def layer(parent,title,im,mode=BlendMode.NORMAL):
    # Crop empty bounds, retain scene-space registration.
    x=y=0
    if im.shape[2]==4:
        x,y,w,h=cv.boundingRect((im[:,:,3]>.00002).astype('uint8'))
        im=im[y:y+h,x:x+w,[2,1,0,3]]
    else:im=im[:,:,::-1]
    print(title,im.shape,flush=True)
    p=PixelLayer.fromarray(im.clip(0,1),parent,'Art',top=y,left=x,compression=Compression.ZIP_WITH_PREDICTION)
    p.name=title
    p.blend_mode=mode
    return p

def straight(im):
    im[:,:,:3]/=np.maximum(im[:,:,3:],1e-6)
    return im

def change(before,after):
    # The paired Cycles passes include indirect reflections on surrounding metal.
    # Solve for the least opacity that reproduces both light and shadow within gamut.
    d=after-before
    a=np.max(np.abs(d)/np.maximum(np.where(d>0,1-before,before),1e-6),axis=2)
    a=np.minimum(a*1.12,1.)
    a[np.max(np.abs(d),axis=2)<.0016]=0
    color=before+d/np.maximum(a[:,:,None],1e-6)
    color[a==0]=0
    return np.dstack([color,a])

def screen(parent,title,light):
    a=light.max(axis=2,keepdims=True)
    rgb=light/np.maximum(a,1e-6)
    layer(parent,title,np.concatenate([rgb,a],axis=2),BlendMode.SCREEN)

def base_layers(doc):
    base=group(doc,'03  仿星器与旋涡')
    raw=load(stills/'Hardware.png')
    layer(base,'仿星器 · 无烟底图',raw)
    intake=load(stills/'Intake.png')
    layer(base,'旋涡内壁与细丝',change(raw,intake))
    layer(base,'彩烟与白烟 · 含环境反光',change(intake,load(dest/'Close_Plate.png')))

def foreground(doc):
    fg=group(doc,'02  前景螺旋与星星  ·  关掉此组切换 B 版')
    stream=group(fg,'彩虹螺旋')
    for label,key in [('六色光带','Ribbon'),('散线','Flyaways')]:
        layer(stream,label,load(stills/(key+'.png')))
    light=prep(load(dest/'Close_Plate_Orbit.png'))[:,:,:3]**2
    halo=.25*diffuse(light,6)+.19*diffuse(light,18)
    screen(stream,'光带柔光',halo)
    layer(fg,'随行粒子',load(stills/'Sparks.png'))
    pilot=group(fg,'四角星')
    layer(pilot,'星体',load(stills/'Star.png'))
    y,x=np.ogrid[:H,:W]
    d=((x-.777*W)**2+(y-.502*H)**2).astype('float32')/scale**2
    warm=(.58*np.exp(-d/910)+.23*np.exp(-d/3500))[:,:,None]*np.array([.24,.61,1],np.float32)
    screen(pilot,'暖色光晕',warm/np.maximum(1-halo,.001))

def titles(doc):
    g=group(doc,'01  片名')
    pos=(2064,1495),.168,301,340,7.5
    for name,im in [('FACTORY',fit('Pressure',*pos)),('RAINBOW',fit('Overture',(2880,900),.60/6,292.8,202.5,6))]:
        row=group(g,name)
        shadow=np.zeros_like(im)
        shadow[:,:,3]=.38*diffuse(im[:,:,3],14)+.48*diffuse(im[:,:,3],3.5)
        layer(row,'柔投影',shadow,BlendMode.MULTIPLY)
        layer(row,name+' · 字形',straight(im))
        if name=='FACTORY':
            p=layer(row,'撕裂飞丝与高光',straight(fit('Spray',*pos)))
            p.opacity=214

def build():
    doc=PSDImage.new('RGB',(W,H),depth=16)
    section=doc._record.layer_and_mask_information
    section.tagged_blocks=TaggedBlocks()
    section.tagged_blocks.set_data(Tag.LAYER_16)
    profile=Path(os.environ['SystemRoot']) / 'System32/spool/drivers/color/sRGB Color Space Profile.icm'
    doc.image_resources[Resource.ICC_PROFILE]=ImageResource(key=Resource.ICC_PROFILE,data=profile.read_bytes())
    base_layers(doc)
    foreground(doc)
    titles(doc)
    doc._update_record()
    for i,rec in enumerate(section.tagged_blocks.get_data(Tag.LAYER_16).layer_records):
        rec.tagged_blocks.set_data(Tag.LAYER_ID,i+1)
    doc.save(file)
    print('Saved',file,file.stat().st_size,flush=True)

def verify():
    doc=PSDImage.open(file)
    assert doc.size==(3840,2160) and doc.depth==16 and len(doc)==3
    print('Pixel layers',sum(not o.is_group() for o in doc.descendants()),flush=True)
    for key in ['A_Orbit','B_Core']:
        doc[1].visible=key.startswith('A')
        im,_,alpha=composite(doc,force=True)
        assert np.min(alpha)>.999
        a=im[:,:,::-1]
        ref=load(dest/('Rainbow_Factory_'+key+'_4K.png'))
        diff=np.abs(a-ref)*255
        print('Check',key,'MAE / 255',diff.mean(),'p99',np.percentile(diff,99),'max',diff.max(),flush=True)
        preview=cv.resize(a,(960,540),interpolation=cv.INTER_AREA)
        cv.imwrite(str(stills/(key+'.png')),np.round(255*preview).clip(0,255).astype('uint8'))
        assert diff.mean()<.85

if __name__=='__main__':
    if '--verify' not in sys.argv:build()
    verify()
