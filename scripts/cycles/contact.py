"""Label decoded frames with the edit clock. Works with the master or a local cut."""
import argparse,math
import cv2
from PIL import Image,ImageDraw,ImageFont
from mux import OUT,FPS
DEFAULT='Rainbow_Factory_Cycles_1080p30'
PICKS=[.87,4.43,16.6,23.43,32.4,42.57,49.5,52.53,56.43,60.82,72.98,79.8,
       87.78,89.57,97.65,105.7,108.4333,111.4,113.5,120.33,122.43,127.93,132.345,137.9,
       145.33,153.67,158.4,161.2,169.2,175.23,181.07,187.86,191.5,198.47,206.9,209.53,
       213.55,217.63,220.9,228.7]

def font(size):
    for face in ['consola.ttf','DejaVuSansMono.ttf']:
        try:
            return ImageFont.truetype(face,size)
        except OSError:
            continue
    return ImageFont.load_default()

def make(src,offset,frames,target,width,columns):
    cap=cv2.VideoCapture(str(src))
    assert cap.isOpened(),src
    assert abs(cap.get(cv2.CAP_PROP_FPS)-FPS)<1e-5
    n=round(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cols=min(columns,len(frames))
    w,h=width,round(width*9/16)
    pad=4
    height=0 if len(frames)==1 else max(23,width//20)
    face=font(round(height*.56)) if height else None
    bg=(14,16,22)
    cw,ch=w+pad,h+height+pad
    sheet=Image.new('RGB',(cw*cols-pad,ch*math.ceil(len(frames)/cols)-pad),bg)
    d=ImageDraw.Draw(sheet)
    for i,f in enumerate(frames):
        idx=f-offset
        assert 0<=idx<n,(f,offset,n)
        cursor=round(cap.get(cv2.CAP_PROP_POS_FRAMES))
        if 0<=idx-cursor<=15:
            for j in range(idx-cursor):assert cap.grab()
        else:assert cap.set(cv2.CAP_PROP_POS_FRAMES,idx)
        ok,frame=cap.read()
        assert ok and round(cap.get(cv2.CAP_PROP_POS_FRAMES))==idx+1,f
        im=cv2.cvtColor(cv2.resize(frame,(w,h),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB)
        x,y=i%cols*cw,i//cols*ch
        sheet.paste(Image.fromarray(im),(x,y))
        if height:
            d.text((x+5,y+h+height//2),'%07.3f s'%(f/FPS),fill=(224,229,243),font=face,anchor='lm')
            d.text((x+w-6,y+h+height//2),'F %05d'%f,fill=(128,153,180),font=face,anchor='rm')
    cap.release()
    if target.suffix=='.png':sheet.save(target)
    else:sheet.save(target,quality=95,subsampling=0)
    print('CONTACT',target,len(frames))

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('movie',nargs='?',default=DEFAULT)
    p.add_argument('--offset',type=int,default=0,help='first global frame in this cut')
    p.add_argument('--frames')
    p.add_argument('--times')
    p.add_argument('--out',default='overview.jpg')
    p.add_argument('--width',type=int,default=480)
    p.add_argument('--cols',type=int,default=4)
    a=p.parse_args()
    samples=[int(x) for x in a.frames.split(',')] if a.frames else [
        round(float(x)*FPS) for x in (a.times.split(',') if a.times else PICKS)]
    make(OUT/(a.movie+'.mp4'),a.offset,samples,OUT/a.out,a.width,a.cols)
