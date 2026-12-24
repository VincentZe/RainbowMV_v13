"""Finish the Lightlines insert in scene-linear space and check it in context."""
import os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import argparse,json,subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2
import numpy as np
from mux import OUT,MUSIC,FPS

cv2.setNumThreads(2)
SOURCE=OUT/'lightlines'
BASE=SOURCE
MASTER=OUT/'Rainbow_Factory_Final_1080p30.mp4'
CLEAN=OUT/'composite/lightlines_clean'
CUT=BASE/'cut'
CUT.mkdir(exist_ok=True)
FIRST,LAST=5246,5337
PRE,POST=FIRST-60,LAST+60
FFMPEG=['ffmpeg','-nostdin','-v','error','-y']
grid=np.arange(256,dtype=np.float32)/255
decode=np.where(grid<.04045,grid/12.92,((grid+.055)/1.055)**2.4)
grid=np.linspace(0,1,65536,dtype=np.float32)
encode=np.rint(255*np.where(grid<.0031308,grid*12.92,1.055*grid**(1/2.4)-.055)).astype('uint8')
yy,xx=np.mgrid[:1080,:1920].astype(np.float32)
dist=np.hypot(xx-960,yy-540)/1102
rail=json.loads((SOURCE/'rail.json').read_text())

def original():
    for start,end in ((PRE,FIRST-1),(LAST+1,POST)):
        subprocess.run([*FFMPEG,'-ss',f'{start/FPS:.9f}','-i',str(MASTER),'-frames:v',str(end+1-start),
            '-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24',
            '-compression_level','1','-start_number',str(start),str(CUT/'%05d.png')],check=True)

def ramp(a,b,x):
    s=np.clip((x-a)/(b-a),0,1)
    return s*s*(3-2*s)

def linear(f,suffix=''):
    im=cv2.imread(str(BASE/'linear'/f'{f:05d}{suffix}.exr'),-1)
    assert im is not None and im.shape==(1080,1920,4) and np.isfinite(im).all(),f
    return im

def diffraction(rgb):
    # Only the HDR pin lights exceed this level. Energy and position are
    # measured after occlusion, including partial cuts by the moving jets.
    peak=np.max(rgb,axis=2)
    core=(peak>14).astype(np.uint8)
    if not core.any():return
    _,_,regions,_=cv2.connectedComponentsWithStats(cv2.dilate(core,np.ones((11,11),np.uint8)))
    for x,y,w,h,area in regions[1:]:
        energy=np.maximum(peak[y:y+h,x:x+w]-14,0)
        mass=energy.sum()
        if mass<1:continue
        cx=x+np.dot(energy.sum(axis=0),np.arange(w))/mass
        cy=y+np.dot(energy.sum(axis=1),np.arange(h))/mass
        power=min(1.38,(mass/500)**.78)
        hue=(rgb[y:y+h,x:x+w]*energy[:,:,None]).sum((0,1))
        hue=np.power(hue/hue.max(),1.95)
        window=np.s_[max(0,y-152):y+152,max(0,x-245):x+245]
        a,b=xx[window]-cx,yy[window]-cy
        r=np.hypot(a,b)
        fall=np.exp(-r/42)
        star=2.2*np.exp(-r*r/114)+.43*fall
        for angle,size,width,gain in [(-.024,78,1.75,1.15),(1.547,32,1.23,.44),
                                      (.725,29,1.47,.55),(-.845,31,1.32,.58)]:
            v=(a*np.sin(angle)-b*np.cos(angle))/(width+.009*r)
            star+=gain*np.exp(-r/size-v*v)
        star*=(1-ramp(140,230,np.abs(a)))*(1-ramp(94,138,np.abs(b)))
        rgb[window]+=(power*star)[:,:,None]*hue

def soften(beauty,f):
    """Recombine the premultiplied light pass before the lens and display curve."""
    light=cv2.imread(str(BASE/'beam'/f'{f:05d}.exr'),-1)
    assert light is not None and light.shape==(1080,1920,4) and np.isfinite(light).all(),f
    beam=np.minimum(light[:,:,:3],beauty)
    # Keep subpixel spark energy in the sharp branch. Transfer some energy
    # from the wider strands to their penumbra, without lifting the cavities.
    gain=2**(-.64)
    core=beam*gain
    narrow=cv2.GaussianBlur(core,(0,0),1.45)
    soft=core*.46+narrow*.31
    for scale,sigma,mix in [(3,2.1,.155),(8,3.3,.075)]:
        half=cv2.resize(core,(1920//scale,1080//scale),interpolation=cv2.INTER_AREA)
        blur=cv2.GaussianBlur(half,(0,0),sigma)
        soft+=cv2.resize(blur,(1920,1080))*mix
    # Hold the colour at the outer edge, and leave the thinnest jets bright.
    coverage=cv2.GaussianBlur(light[:,:,3],(0,0),2.7)[:,:,None]
    soft+=(1.-coverage)*.23*core
    return beauty-beam+soft

def glow(rgb):
    # Scene-linear optical spread. Keep the LEDs and the thin split jets sharp.
    rgb=np.maximum(0,rgb)
    prism=BASE!=SOURCE
    bright=cv2.resize(np.minimum(rgb,6.) if prism else rgb,(960,540),interpolation=cv2.INTER_AREA)
    bright*=ramp(.88 if prism else .51,1.47 if prism else 1.34,bright.max(2))[:,:,None]
    spread=np.zeros_like(rgb)
    for k,weight in ((2,.115),(6,.092),(16,.064),(40,.049)):
        sample=cv2.resize(bright,(1920//k,1080//k),interpolation=cv2.INTER_AREA)
        sample=cv2.GaussianBlur(sample,(0,0),1.78)
        spread+=cv2.resize(sample,(1920,1080))*weight
    if prism:
        diffraction(rgb)
    rgb=rgb+spread
    # Shoulder for hot reflections without washing out the black cavities.
    peak=np.maximum(rgb-.81,0)
    rgb=np.minimum(rgb,.81)+.19*(1-np.exp(-peak/.19))
    return rgb

def composite(f):
    hero=linear(f)[:,:,:3]
    if BASE!=SOURCE:
        hero=soften(hero,f)
    out=CUT/f'{f:05d}.png'
    if f<=5263 or f>=5328:
        clean=cv2.imread(str(CLEAN/out.name))
        assert clean.shape==(1080,1920,3)
        if f<5250 or f>=5335:
            rgb=clean
        else:
            keys=linear(f,'_type')
            if f<5264:
                # The next guide ring overtakes the eye from the centre out.
                weight=ramp(5252.9,5259.3,f-dist*3.05)
                show=ramp(5249.6,5251.65,f)
            else:
                r=rail[str(f)]
                radius=np.hypot(xx-r['ox'],yy-r['oy'])/1600
                weight=1-ramp(5328,5332.4,f-radius*2.4)
                show=1-ramp(5332.25,5335,f)
            # The Cycles holdout is premultiplied and includes true 3D shutter.
            over=glow(keys[:,:,:3])*show+decode[clean]*(1.-keys[:,:,3:4]*show)
            linear_rgb=over+(glow(hero)-over)*weight[:,:,None]
            rgb=encode[np.rint(linear_rgb.clip(0,1)*65535).astype('uint16')]
    else:
        rgb=encode[np.rint(glow(hero)*65535).astype('uint16')]
    assert cv2.imwrite(str(out),rgb,[cv2.IMWRITE_PNG_COMPRESSION,1])
    return f

def mux(name,first,last):
    out=BASE/(name+'.mp4')
    tmp=out.with_suffix('.part.mp4')
    subprocess.run([*FFMPEG,'-framerate',str(FPS),'-start_number',str(first),
         '-i',str(CUT/'%05d.png'),'-i',str(MUSIC),'-map','0:v','-map','1:a',
         '-vf',f'trim=end_frame={last+1-first},scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
         '-af',f'aresample=48000,atrim=start_sample={first*1600}:end_sample={(last+1)*1600},asetpts=PTS-STARTPTS',
         '-c:v','libx264','-crf','12','-preset','medium','-colorspace','bt709','-color_primaries','bt709',
         '-color_trc','bt709','-color_range','tv','-c:a','aac','-b:a','320k','-movflags','+faststart',str(tmp)],check=True)
    info=json.loads(subprocess.check_output(['ffprobe','-loglevel','error','-show_streams','-of','json',str(tmp)]))
    video,audio=info['streams']
    assert int(video['nb_frames'])==last+1-first and video['r_frame_rate']=='30/1'
    assert int(audio['sample_rate'])==48000 and abs(float(audio['duration'])-(last+1-first)/30)<.002
    assert float(video['start_time'])==float(audio['start_time'])==0
    tmp.replace(out)
    print(out,video['nb_frames'],audio['duration'],flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--prism',action='store_true')
    parser.add_argument('--reuse-context',action='store_true')
    parser.add_argument('--frames',type=int,nargs='+')
    parser.add_argument('--stills',action='store_true')
    args=parser.parse_args()
    if args.prism:
        BASE=SOURCE/'prism'
        CUT=BASE/'cut'
        CUT.mkdir(exist_ok=True,parents=True)
    if not args.reuse_context:original()
    with ThreadPoolExecutor(max_workers=4) as pool:
        for f in pool.map(composite,args.frames or range(FIRST,LAST+1)):
            if f%10==0:print('FINISHED',f,flush=True)
    if not args.stills:
        mux('Lightlines_Cycles_context',PRE,POST)
        mux('Lightlines_Cycles',FIRST,LAST)
