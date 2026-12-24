"""Render Houdini centreline caches at their actual camera depth.

Widths are in world units. Integrate a Gaussian cross section along each
segment, keeping subpixel energy stable as the camera moves. The two AOVs
are unbounded linear light plus a signed linear plate correction.
"""
import os
os.environ.setdefault('OPENCV_IO_ENABLE_OPENEXR','1')
import numpy as np
from pathlib import Path
import math, json, argparse, time
import cv2
import numba as nb

ROOT=Path(__file__).resolve().parents[2]/'out/cycles/houdini'
SHOTS=json.loads(Path(__file__).with_name('shots.json').read_text())
cv2.setNumThreads(4)
def smooth(a,b,v):
    q=np.clip((v-a)/(b-a),0.,1.)
    return q*q*(3.-2.*q)
def lin(z):return np.where(z<.04045,z/12.92,((z+.055)/1.055)**2.4)
def encode(z):
    z=np.maximum(z,0.)
    return np.rint(np.clip(np.where(z<.0031308,z*12.92,1.055*z**(1/2.4)-.055),0.,1.)*255).astype('uint8')
def mono(img):return cv2.cvtColor(img,cv2.COLOR_RGB2GRAY)
def blur(img,sigma):
    if sigma<.18:return img
    r=max(1,int(sigma/2.75))
    if r==1:return cv2.GaussianBlur(img,(0,0),sigma)
    small=cv2.resize(img,(max(1,img.shape[1]//r),max(1,img.shape[0]//r)),interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small,(0,0),sigma/r),img.shape[1::-1],interpolation=cv2.INTER_LINEAR)
def glow(a,res,broad=1.):
    return a*.83+blur(a,res*.95)*.24+blur(a,res*3.75)*.43+blur(a,res*13)*.59+blur(a,res*37)*(.69*broad)

def project(data,meta,scale):
    matrix=np.array(meta['camera']).reshape(4,4).T
    v=(data[:,:3]-matrix[:3,3])@matrix[:3,:3]
    z=-v[:,2]
    focal=540/math.tan(math.radians(meta['fov']*.5))
    screen=(v[:,:2]*[1,-1]*focal/np.maximum(z,.001)[:,None]+[960,540])*scale-.5
    a=data.copy()
    a[:,:2]=screen
    a[:,2]=z
    a[:,6]*=focal/np.maximum(z,.001)*scale
    return a

@nb.njit(cache=True,fastmath=True)
def expose(picture,depth,src,mix,bias,aa):
    H,W=picture.shape[:2]
    for i in range(1,len(src)):
        a=src[i-1];b=src[i]
        if b[8]<=a[8] or b[7]+a[7]<.00001 or min(a[2],b[2])<.1:continue
        x0=a[0];y0=a[1];dx=b[0]-x0;dy=b[1]-y0
        if min(x0,b[0])>W+20 or max(x0,b[0])< -20 or min(y0,b[1])>H+20 or max(y0,b[1])< -20:continue
        length=math.sqrt(dx*dx+dy*dy)
        if length>W*1.1:continue
        width=max(.02,min(.5*(a[6]+b[6]),13.))
        alpha=(a[7]+b[7])*.5*mix
        sigma2=(width*.377)**2+aa*aa
        inv=.5/sigma2
        d=max(1,int(math.ceil(length*.99/math.sqrt(sigma2))))
        r=min(16,int(math.ceil(2.91*math.sqrt(sigma2))))
        flux=width*(length+.34*width*(b[8]>.999))*alpha/(d*6.2831853*sigma2)
        if flux<1.e-6:continue
        for j in range(d):
            q=(j+.5)/d
            x=x0+dx*q
            y=y0+dy*q
            z=a[2]+q*(b[2]-a[2])
            for iy in range(max(0,int(y)-r),min(H,int(y)+r+1)):
                dy2=(iy-y)**2
                for ix in range(max(0,int(x)-r),min(W,int(x)+r+1)):
                    ds=((ix-x)**2+dy2)*inv
                    if ds>4.3:continue
                    vis=1.
                    if bias>0.:
                        vis=min(1.,max(0.,(depth[iy,ix]-z)/bias+.73))
                        if vis<.001:continue
                    f=math.exp(-ds)*flux*vis
                    for c in range(3):picture[iy,ix,c]+=f*(a[3+c]+q*(b[3+c]-a[3+c]))
def image(path,target=None):
    im=cv2.imread(str(path))
    if im is None:raise ValueError(path)
    if target is not None and im.shape[1::-1]!=target:
        im=cv2.resize(im,target,interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(im,cv2.COLOR_BGR2RGB)
def layer(scene,ids,bias=0.,width=.397):
    o=np.zeros_like(scene['base'])
    for k,intensity in ids.items():
        P=scene['parts'][k]
        expose(o,scene['depth'],P,intensity,bias,width)
    return o

def factory(scene):
    meta=scene['meta'];s=scene['scale']
    source=scene['base']
    plate=scene['clean']
    m=scene['mask'][:,:,0]/np.float32(255)
    wash=meta['amount']
    rim=layer(scene,{0:1.04})
    drag=layer(scene,{1:.87})
    face=layer(scene,{2:.89})
    spark=layer(scene,{3:1.14})
    # Small exposed sites tear away, radiating along the same ray as the
    # simulation. Keep a core of opaque ink even during the peak.
    h,w=m.shape
    u,v=np.meshgrid(np.arange(w,dtype='f'),np.arange(h,dtype='f'))
    c=math.cos(meta['roll']);d=math.sin(meta['roll'])
    x=(meta['ox']-960)*c+(meta['oy']-540)*d+960
    y=-(meta['ox']-960)*d+(meta['oy']-540)*c+540
    dx=u+.5-x*s;dy=v+.5-y*s
    distance=np.hypot(dx,dy)+1.e-4
    k=np.arctan2(dx,dy)
    phase=(meta['time']-176.027)*13.8
    rough=(np.sin(1169*k+3.*np.cos(k*223.+phase*.27))*.52+
           np.cos(k*442.+np.sin(phase*.55+37.*k))*.71+
           np.sin(123.*k+phase*.21+1.53*np.cos(90.*k))*.36)
    tear=np.maximum(0.,rough+.04)**2.03
    ui=scene['ui']
    impact=(1.+.43*meta['kick'])*wash*ui.get('pass0',1)*ui.get('fray',1)*ui.get('force',1)
    dist=(2.6+21.4*tear)*impact*s
    X=u-dist*dx/distance
    Y=v-dist*dy/distance
    def warp(im):return cv2.remap(im,X,Y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    displaced=warp(m)
    wear=np.clip((m-displaced)*1.18,0.,1.)*.9
    # Thin remnants of shadow stretch off the far sides. The counters are
    # sampled from their own boundaries, independent of the outer contour.
    fringe=np.clip(displaced-m,0.,1.)*.55
    edge=np.minimum(1.,blur(mono(rim),1.71*s))
    # Carry the bright type outline along with a torn chip. Leaving a
    # stationary, perfectly straight hairline here breaks the silhouette.
    chipped=blur(np.maximum(wear,fringe),1.55*s)
    damage=np.minimum(.97,wear+.14*edge*m+.46*chipped)
    surface=source+(plate-source)*damage[:,:,None]
    mix=np.minimum(.95,fringe+chipped*.53)
    surface=surface+(warp(source)-surface)*mix[:,:,None]
    trails=drag*(1.-.76*m[:,:,None])
    air=.76*face+spark*(1.-.43*m[:,:,None])
    # A thin slip of the illuminated beam remains on the broken lip.
    lip=np.clip(blur(displaced,2.1*s)-displaced,0.,1.)*m*impact
    torn=plate*(.21*wear+.24*fringe+1.23*lip)[:,:,None]
    fx=glow(.48*rim+.77*trails+air+torn,s,.43)
    return surface,fx

def vortex(scene):
    meta=scene['meta'];s=scene['scale']
    orig=scene['base']
    mask=scene['mask']
    subsurface=layer(scene,{0:.83},.065)
    strands=layer(scene,{1:1.12},.052)
    beads=layer(scene,{2:2.29,3:1.65},.045)
    feed=layer(scene,{4:1.63},.041)
    silk=layer(scene,{5:1.12},.051)
    strength=smooth(135.02,136.5,meta['time'])*(1.-smooth(140.73,142.14,meta['time']))
    # Occluded ripples displace the highlight on the liquid only. Shadows
    # decay separately, keeping airborne filaments off the painted surface.
    thin=mono(subsurface+.82*strands+silk)
    crest=blur(thin,1.65*s)
    a=cv2.Sobel(crest,cv2.CV_32F,1,0,ksize=3)*s
    b=cv2.Sobel(crest,cv2.CV_32F,0,1,ksize=3)*s
    x,y=np.meshgrid(np.arange(orig.shape[1],dtype=np.float32),np.arange(orig.shape[0],dtype=np.float32))
    guard=blur(mask,1.3*s)*mask
    dx=np.tanh(a*5.)*(4.3*s)*guard;dy=np.tanh(b*5.)*(4.3*s)*guard
    refracted=cv2.remap(orig,x+dx,y+dy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    shadow=blur(np.roll(thin,(round(4*s),round(2*s)),(0,1)),3.1*s)
    facing=np.clip((a+.82*b)*1.6,-.69,.38)
    close=smooth(139.65,140.76,meta['time'])
    dim=guard*((.19+.04*close)*strength+np.clip(1.72*shadow,0.,.46)-facing*.38)
    surface=refracted*(1.-dim[:,:,None])
    # Keep the last remaining colours rich as the bore fills the frame.
    # Loss of saturation belonging to the edit stays in the neutral bands.
    avg=mono(surface)
    chroma=surface-avg[:,:,None]
    surface=np.clip(surface+(.23*strength*guard)[:,:,None]*chroma,0.,1.)
    fx=glow((subsurface+strands+beads+silk)*(1.-.21*close)+feed,s,.36)
    return surface,fx

def lens(scene):
    orig=scene['base'];clean=scene['clean'];s=scene['scale']
    t=scene['meta']['time']-187.83
    lead=layer(scene,{0:.92},.032)
    echo=layer(scene,{1:.83},.032)
    glass=layer(scene,{2:1.2,3:1.15,4:.84},.028)
    # Keep a little of the existing air displacement, but make the
    # brightest impulse trace the actual glass and its foreshortening.
    surface=clean+.76*(orig-clean)
    field=blur(mono(lead+echo),10.*s)
    dx=cv2.Sobel(field,cv2.CV_32F,1,0,ksize=3)*s
    dy=cv2.Sobel(field,cv2.CV_32F,0,1,ksize=3)*s
    x,y=np.meshgrid(np.arange(orig.shape[1],dtype='f'),np.arange(orig.shape[0],dtype='f'))
    strength=29.*s*smooth(0.,.024,t)*(1.-smooth(.16,.33,t))
    ax=strength*np.tanh(dx*5.);ay=strength*np.tanh(dy*5.)
    copy=surface.copy()
    for j,w in enumerate([.86,1.,1.14]):
        surface[:,:,j]=cv2.remap(copy[:,:,j],x+w*ax,y+w*ay,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    wake=np.clip((field-blur(mono(lead),2.4*s)*.76)*3.1,0.,1.)
    surface*=1.-.58*wake[:,:,None]
    fx=glow(lead+echo+glass,s,.89)
    return surface,fx

def render(shot,f,config):
    scale=config.width/1920
    resolution=(config.width,round(config.width*9/16))
    root=ROOT/'refs'/shot
    meta=json.loads((root/f'{f:05d}.json').read_text())
    frame=ROOT/('test' if config.draft else 'cache')/shot/f'{f:05d}.npy'
    data=np.load(frame)
    geo=project(data,meta,scale)
    rgb=lambda name:lin(image(root/f'{f:05d}-{name}.png',resolution).astype('f')/255.)
    ui=frame.with_suffix('.json')
    state=dict(base=rgb('original'),meta=meta,scale=scale,ui=json.loads(ui.read_text()) if ui.is_file() else {})
    if shot!='vortex':state['clean']=rgb('clean')
    if shot=='factory':
        state['mask']=image(root/f'{f:05d}-mask.png',resolution)
        state['depth']=np.zeros((1,1),dtype='f')
    else:
        raw=image(root/f'{f:05d}-depth.png')
        z=(raw[:,:,0].astype('f')*256.+raw[:,:,1])*.001
        matte=raw[:,:,2]/np.float32(255)
        state['depth']=cv2.resize(z,resolution,interpolation=cv2.INTER_NEAREST)
        state['mask']=cv2.resize(matte,resolution,interpolation=cv2.INTER_AREA)
    state['parts']=np.split(geo,np.flatnonzero(np.diff(geo[:,9]))+1)
    surface,fx=globals()[shot](state)
    if data[:,7].max()==0.:surface=state['base']
    assert np.isfinite(surface).all() and np.isfinite(fx).all()
    # Exponential shoulder compresses only added energy, keeping the
    # original AgX/WebGL image byte-identical where no new light arrived.
    result=surface+(1.-surface)*(1.-np.exp(-fx))
    path=ROOT/('test' if config.draft else 'frames')
    if config.label:path=path/config.label
    path.mkdir(exist_ok=True,parents=True)
    tmp=path/f'{f:05d}.part.png'
    assert cv2.imwrite(str(tmp),encode(result)[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,2])
    tmp.replace(path/f'{f:05d}.png')
    if not config.draft:
        for name,pixels in [('light',fx),('correction',surface-state['base'])]:
            folder=ROOT/'exr'/shot/name
            folder.mkdir(exist_ok=True,parents=True)
            assert cv2.imwrite(str(folder/f'{f:05d}.exr'),np.ascontiguousarray(pixels[:,:,::-1],np.float32),
                [cv2.IMWRITE_EXR_TYPE,cv2.IMWRITE_EXR_TYPE_HALF])
    return float(abs(result-state['base']).mean()),float(fx.max())

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('shots',nargs='+',choices=list(SHOTS))
    p.add_argument('--frames')
    p.add_argument('--draft',action='store_true')
    p.add_argument('--width',type=int,default=1920)
    p.add_argument('--step',type=int,default=1)
    p.add_argument('--label')
    args=p.parse_args()
    if not args.draft:assert args.width==1920 and not args.label
    for shot in args.shots:
        d=SHOTS[shot]
        seq=list(map(int,args.frames.split(','))) if args.frames else list(range(d['first'],d['last']+1,args.step))
        for f in seq:
            if not d['first']<=f<=d['last']:continue
            start=time.monotonic()
            mean,peak=render(shot,f,args)
            if f%10==0 or f in (seq[0],seq[-1]) or args.frames:
                print('EXPOSE',shot,f,'%.3fs'%(time.monotonic()-start),round(mean,6),round(peak,3),flush=True)
