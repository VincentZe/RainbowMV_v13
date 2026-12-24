"""Display-referred finishing pass on RGB composites, in global song frames."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import hashlib
import json
import time
import subprocess
from collections import deque

import cv2 as cv
import numpy as np
import pyopencl as cl
from scipy.interpolate import PchipInterpolator

from mux import OUT, FPS, ALL

ROOT = OUT / 'finish'
SOURCE = ROOT / 'negative'
GRADED = ROOT / 'graded'
FRAMES = ALL[-1][1]+1
cv.setNumThreads(2)


# Neutral luma input and output levels in display code values. Change the
# midtones without scaling every RGB channel by the ratio near black.
KNOTS = [0,8,20,40,76,122,170,209,239,255]
#                         Curve                            sat   cool warm  glow detail edge grain paper
LOOKS = {
    'stars':    ([0,6,17,39,77,128,180,217,244,254],       1.11, .45,.48, .41, .05, .18, 1.15,0),
    'title':    ([0,7,19,44,84,136,182,217,243,254],       1.09, .58,.60, .16, .11, .18, 1.15,0),
    'paper':    ([1,8,19,36,67,114,163,206,239,253],       1.18,-.53,.63, .12, .03, .08,  .78,1),
    'drawing':  ([0,6,15,32,73,126,179,218,242,253],       1.11, .58,.44, .26, .02, .15, 1.05,0),
    'steel':    ([0,11,26,46,82,132,183,217,242,253],      1.04, .83,.55, .12, .13, .15, 1.03,0),
    'wheel':    ([0,17,36,56,91,137,181,216,241,253],      1.06, .88,.54, .15, .12, .14,  .94,0),
    'forge':    ([0,8,20,40,81,137,187,219,242,253],       1.07, .97,.91, .11, .13, .17, 1.14,0),
    'press':    ([0,8,21,42,84,139,191,225,245,254],       1.04, .65,.56, .08, .09, .12, 1.09,.28),
    'vessel':   ([0,9,23,46,88,140,188,220,242,253],       1.08, .78,.38, .11, .12, .16,  .94,0),
    'arc':      ([0,9,21,42,81,130,179,212,239,253],       1.03, .62,.38, .13, .08, .14,  .82,0),
    'vortex':   ([0,8,18,35,74,135,190,222,244,254],       1.20, .58,.39, .12, .09, .19,  .48,0),
    'prism':    ([0,7,19,39,80,131,182,217,241,253],       1.04, .37,.66, .14, .07, .15, 1.04,0),
    'ash':      ([0,6,15,34,76,130,183,218,243,254],       1.03,   0,  0, .09, .09, .18, 1.23,0),
    'laser':    ([0,7,18,39,79,126,175,210,237,252],       1.05, .45,.26, .18, .04, .13,  .86,0),
    'optics':   ([0,10,25,47,87,134,176,211,237,252],      1.02, .76,.29, .15, .12, .16,  .82,0),
    'silicon':  ([0,10,23,43,82,132,181,216,240,253],      1.09, .80,.35, .09, .14, .15,  .95,0),
    'hall':     ([0,11,26,49,88,136,184,218,241,254],      1.04, .95,.28, .12, .11, .13,  .87,0),
    'cloud':    ([0,7,19,38,74,120,174,216,242,255],       1.09,-.18,.32, .09, .04, .06,  .57,.25),
    'ui':       (KNOTS,                                     1.00,   0,  0,   0,   0,   0,    0,0)
}
# Start and end of each dissolve into the next look. No auto exposure.
CUES = [
    (13.6,15.4,'title'), (21.9,23.4,'paper'), (35.94,36.33,'drawing'),
    (46.5,47.82,'steel'), (53.8,55.5,'wheel'), (62.7,64.55,'paper'),
    (72.25,72.97,'drawing'), (85.9,87.72,'steel'), (93.9,95.3,'forge'),
    (111.8,114.5,'press'), (122.12,122.94,'vessel'), (129.0,131.35,'arc'),
    (135.57,137.12,'vortex'), (141.52,142.68,'prism'),
    (152.2,155.3,'ash'), (168.22,174.78,'laser'), (186.1,188.12,'optics'),
    (194.3,196.3,'silicon'), (211.2,213.5,'hall'),
    (219.67,221.4,'cloud'), (221.8,224.,'ui'),
]
PROOF = [5,16.47,24.5,32,40,51.8,56,60.8,69,78.6,89.6,99.95,108.4,117.9,126,133.3,
         138.1,144.8,155.6,160.1,170.8,176.47,181.8,192,198.5,208,214.5,218.7,221.8,228]
TABLES = {key: np.r_[PchipInterpolator(KNOTS,v[0])(np.arange(256)),v[1:]].astype('f')
          for key,v in LOOKS.items()}

def controls(f):
    t=f/FPS
    old='stars'
    for a,b,new in CUES:
        if t<a:break
        if t<b:
            u=(t-a)/(b-a)
            return TABLES[old]+(TABLES[new]-TABLES[old])*u*u*(3.-2.*u)
        old=new
    return TABLES[old]

def read(f):
    im=cv.imread(str(SOURCE/f'{f:05d}.png'),cv.IMREAD_COLOR)
    if im is None or im.shape!=(1080,1920,3):raise ValueError(f'Invalid negative {f}')
    return im

# Bright pixels scatter their own light. Extract in linear space before
# minification so a narrow electric filament survives the blur.
x=np.arange(256,dtype=np.float32)/255
LINEAR=np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)
LIGHT=(LINEAR*np.clip((x-.54)*2.5,0,1)*255).astype('f')

def surface():
    rng=np.random.default_rng(714)
    def layer(w,h):
        return cv.resize(rng.standard_normal((h,w),dtype='f'),(1920,1080),interpolation=cv.INTER_CUBIC)
    # Fixed paper tooth. Independent from the moving monochrome grain.
    return 1.68*layer(1550,775)+1.24*layer(542,520)+.73*layer(125,146)+.41*layer(56,145)

PAPER=surface()
NOISE=np.random.default_rng(323).standard_normal((2048,2048),dtype='f')
NOISE=.82*NOISE+.54*cv.GaussianBlur(NOISE,(5,5),.68)

KERNEL=Path(__file__).with_suffix('.cl')

def filters(radius):
    profile=cv.getGaussianKernel(61,radius,cv.CV_32F)
    detail=cv.getGaussianKernel(61,3.2,cv.CV_32F)
    return np.column_stack([profile,detail])

class Lab:
    def __init__(self):
        context=cl.create_some_context(interactive=False)
        self.queue=cl.CommandQueue(context)
        print('GRADE',self.queue.device.name,flush=True)
        program=cl.Program(context,KERNEL.read_text()).build()
        self.extract=program.extract
        self.scatter=program.scatter
        self.develop=program.develop
        def const(data):
            return cl.Buffer(context,cl.mem_flags.READ_ONLY|cl.mem_flags.COPY_HOST_PTR,hostbuf=data)
        def buf(n):
            return cl.Buffer(context,cl.mem_flags.READ_WRITE,n)
        self.lights=const(LIGHT)
        self.noise,self.paper=const(NOISE),const(PAPER)
        self.image=buf(1920*1080*3)
        self.ctrl=buf(TABLES['stars'].nbytes)
        self.light,self.tmp,self.near,self.far=[buf(480*270*16) for _ in range(4)]
        self.radii=[(const(filters(1.65)),self.near),(const(filters(10.)),self.far)]
        self.result=buf(1920*1080*6)

    def grade(self,im,f):
        q=self.queue
        cl.enqueue_copy(q,self.image,im,is_blocking=False)
        cl.enqueue_copy(q,self.ctrl,controls(f),is_blocking=False)
        self.extract(q,(480,270),None,self.image,self.lights,self.light)
        for weights,dest in self.radii:
            self.scatter(q,(480*270,),None,self.light,self.tmp,weights,np.int32(1))
            self.scatter(q,(480*270,),None,self.tmp,dest,weights,np.int32(480))
        self.develop(q,(1920,1080),None,self.image,self.near,self.far,
                     self.noise,self.paper,self.ctrl,np.int32(f),self.result)
        out=np.empty_like(im,dtype=np.uint16)
        cl.enqueue_copy(q,out,self.result)
        return out

# Keep the deliberate hard three-colour edits in src/arena/impact.ts.
FLASHES=[(179.211,179.345),(179.993,180.127),(180.747,180.881),
         (183.066,183.2),(185.181,185.315),(186.311,186.44)]

def finish(lab,im,f):
    if f>=224*FPS or 3970<=f<=3972 or any(a<=f/FPS<b for a,b in FLASHES):
        return im.astype('uint16')*257
    return lab.grade(im,f)

def proof(lab):
    target=ROOT/'proof'
    target.mkdir(parents=True,exist_ok=True)
    picks=[]
    for t in PROOF:
        f=round(t*FPS)
        start=time.perf_counter()
        before=read(f)
        after=cv.convertScaleAbs(finish(lab,before,f),alpha=1/257)
        print(f'{f:05d}  {t:6.2f}s  {time.perf_counter()-start:.3f}s  '
              f'{before.mean():6.2f} -> {after.mean():6.2f}',flush=True)
        if not cv.imwrite(str(target/f'{f:05d}.png'),after,[cv.IMWRITE_PNG_COMPRESSION,2]):
            raise IOError(f'Unable to save graded proof {f}')
        pair=[cv.resize(img,(512,288),interpolation=cv.INTER_AREA) for img in (before,after)]
        strip=np.full((304,1064,3),21,np.uint8)
        strip[8:296,12:524]=pair[0]
        strip[8:296,540:1052]=pair[1]
        cv.rectangle(strip,(12,8),(95,31),(21,21,21),-1)
        cv.putText(strip,f'{f/FPS:06.2f}s',(18,24),cv.FONT_HERSHEY_SIMPLEX,.47,(240,240,240),1,cv.LINE_AA)
        picks.append(strip)
    def show(name,rows):
        top=np.full((44,1064,3),21,np.uint8)
        for x,title in ((14,'01   /   COMPOSITE'),(542,'02   /   FINAL GRADE')):
            cv.putText(top,title,(x,31),cv.FONT_HERSHEY_SIMPLEX,.56,(228,225,217),1,cv.LINE_AA)
        if not cv.imwrite(str(ROOT/(name+'.jpg')),np.vstack([top,*rows]),[cv.IMWRITE_JPEG_QUALITY,97]):
            raise IOError(name)
    for n in range(0,len(picks),5):
        show(f'proof-{n//5+1}',picks[n:n+5])
    show('compare',[picks[i] for i in [1,3,6,13,16,26]])
    (target/'shots.json').write_text(json.dumps([round(t*FPS) for t in PROOF]))

NAME='Rainbow_Factory_Graded_1080p30'
VIDEO_ARGS=[
    '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v','libx264','-preset','medium','-crf','12','-threads','8','-g','90',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv',
    '-movflags','+faststart',
]

def inputs(first,last):
    h=hashlib.sha256(Path(__file__).read_bytes()+KERNEL.read_bytes())
    for f in range(first,last+1):
        stat=(SOURCE/f'{f:05d}.png').stat()
        h.update(f'{f}:{stat.st_size}:{stat.st_mtime_ns};'.encode())
    return h.hexdigest()

def filenames(first,last):
    movie=GRADED/f'{first:05d}-{last:05d}.mp4'
    return movie,movie.with_suffix('.key')

def current(movie,key,stamp):
    return movie.exists() and key.exists() and key.read_text()==stamp

def encode(lab,first,last,replace):
    import mux
    movie,key=filenames(first,last)
    stamp=inputs(first,last)
    if not replace and current(movie,key,stamp):
        print('REUSE',movie.name,flush=True)
        return
    temp=movie.with_suffix('.part.mp4')
    cmd=['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pixel_format','bgr48le',
         '-video_size','1920x1080','-framerate',str(FPS),'-i','pipe:0',
         '-filter_threads','3',*VIDEO_ARGS,str(temp)]
    start=time.perf_counter()
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as ff, ThreadPoolExecutor(max_workers=3) as pool:
        # Bound the lookahead. Full-movie prefetch would require over 40 GB.
        waiting=deque()
        for i in range(first,last+5):
            if i<=last:
                waiting.append(pool.submit(read,i))
            if i>=first+4:
                f=i-4
                graded=finish(lab,waiting.popleft().result(),f)
                ff.stdin.write(memoryview(graded).cast('B'))
                if (f-first+1)%150==0:
                    print('FRAME',f,'of',FRAMES-1,flush=True)
        ff.stdin.close()
        if ff.wait():
            raise subprocess.CalledProcessError(ff.returncode,cmd)
    video=mux.probe(temp)['video']
    if int(video['nb_frames'])!=last-first+1 or video['color_space']!='bt709' or inputs(first,last)!=stamp:
        raise ValueError(f'Incomplete output or changed inputs during grade: {movie.name}')
    temp.replace(movie)
    key.write_text(stamp)
    print('GRADED',movie.name,round(time.perf_counter()-start,2),'s',flush=True)

def publish():
    import mux
    import audit
    for a,b in ALL:
        if not current(*filenames(a,b),inputs(a,b)):
            raise ValueError(f'Render missing or stale reel {a}-{b} before joining')
    mux.OUT=OUT/'storm/previews'
    mux.REELS=audit.REELS=GRADED
    audit.QC=mux.OUT/'qc'
    audit.QC.mkdir(exist_ok=True,parents=True)
    file=mux.join(ALL,NAME)
    stats=audit.video_report(file)
    if stats['frames']!=FRAMES or not stats['sync']:
        raise ValueError('Grade failed movie QC')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proof',action='store_true',help='Generate paired proofs in out/cycles/finish')
    parser.add_argument('--render',action='store_true',help='Encode all changed reels')
    parser.add_argument('--replace',action='store_true',help='Force re-encoding')
    parser.add_argument('--publish',action='store_true',help='Join reels, add soundtrack and validate')
    opt=parser.parse_args()
    if not (opt.proof or opt.render or opt.publish):
        parser.error('Choose --proof, --render or --publish')
    if opt.proof or opt.render:
        lab=Lab()
        if opt.proof:
            proof(lab)
        if opt.render:
            GRADED.mkdir(exist_ok=True,parents=True)
            for a,b in ALL:
                encode(lab,a,b,opt.replace)
    if opt.publish:
        publish()

if __name__=='__main__':
    main()
