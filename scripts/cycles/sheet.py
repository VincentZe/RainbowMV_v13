"""Contact sheet of any frame folders under out/cycles."""
from pathlib import Path
from PIL import Image,ImageDraw
import argparse,math
OUT=Path(__file__).resolve().parents[2]/'out/cycles'
p=argparse.ArgumentParser()
p.add_argument('shots',nargs='+')
p.add_argument('--base',default='proof')
p.add_argument('--name',default='sheet')
p.add_argument('--cols',type=int,default=4)
p.add_argument('--width',type=int,default=330)
p.add_argument('--stride',type=int,default=1)
p.add_argument('--times',type=str)
a=p.parse_args()
pics=[]
for shot in a.shots:
    folder=OUT/a.base/shot
    for f in sorted(folder.glob('*.*')):
        if not f.stem.isdigit() or f.suffix not in ('.png','.jpg'): continue
        if a.times and int(f.stem) not in [round(float(x)*30) for x in a.times.split(',')]:continue
        pics.append(f)
pics=pics[::a.stride]
w,h=a.width,round(a.width*9/16)
cols=min(len(pics),a.cols)
rows=math.ceil(len(pics)/cols)
sheet=Image.new('RGB',(w*cols,(h+20)*rows),(13,17,24))
d=ImageDraw.Draw(sheet)
for i,f in enumerate(pics):
    x,y=i%cols*w,i//cols*(h+20)
    im=Image.open(f).convert('RGBA').resize((w,h),Image.Resampling.LANCZOS)
    sheet.paste(im,(x,y),im)
    d.text((x+6,y+h+3),'%s    %.3f   #%s'%(f.parent.name,int(f.stem)/30,f.stem),fill=(210,229,248))
sheet.save(OUT/(a.name+'.jpg'),quality=94,subsampling=0)
