"""Composite sRGB lettering after AgX. Both A/B use the same Cycles plate."""
from pathlib import Path
import cv2 as cv
import numpy as np
import sys

OUT=Path(__file__).resolve().parents[2]/'out/cover'
dest=OUT/'delivery'
proof='--proof' in sys.argv
W=1280 if proof else 3840
H=W*9//16
scale=W/960
def load(p):
    m=cv.imread(str(p),cv.IMREAD_UNCHANGED)
    if m is None:raise FileNotFoundError(p)
    return m.astype(np.float32)/np.iinfo(m.dtype).max
def prep(src):
    src[:,:,:3]*=src[:,:,3:4]
    return src
def fit(label,center,span,x,y,angle):
    im=prep(load(OUT/(label+'.png')))
    ratio=span*scale
    if ratio<.8:
        factor=.7/ratio
        im=cv.resize(im,None,fx=1/factor,fy=1/factor,interpolation=cv.INTER_AREA)
        center=tuple(a/factor for a in center)
        ratio*=factor
    m=cv.getRotationMatrix2D(center,angle,ratio)
    m[:,2]+=np.array([x,y])*scale-center
    return cv.warpAffine(im,m,(W,H),flags=cv.INTER_CUBIC).clip(0,1)
def diffuse(mask,radius):
    small=cv.resize(mask,(W//4,H//4),interpolation=cv.INTER_AREA)
    return cv.resize(cv.GaussianBlur(small,(0,0),radius*scale/4),(W,H),interpolation=cv.INTER_LINEAR)
def over(bg,fg):
    return bg*(1-fg[:,:,3:4])+fg[:,:,:3]
def write(path,im,bits=8):
    val=65535 if bits==16 else 255
    assert cv.imwrite(str(path),np.round(im.clip(0,1)*val).astype(np.uint16 if bits==16 else np.uint8))
def art():
    rainbow=fit('Overture',(2880,900),.60/6,292.8,202.5,6)
    pos=(2064,1495),.168,301,340,7.5
    factory=fit('Pressure',*pos)
    spark=fit('Spray',*pos)
    # Shade the type locally so the structure stays visible on the left.
    shadow=np.maximum(rainbow[:,:,3],factory[:,:,3])
    shade=.38*diffuse(shadow,14)+.48*diffuse(shadow,3.5)
    result=np.zeros_like(rainbow)
    result[:,:,3]=shade
    for layer in (factory,spark*.84,rainbow):
        result[:,:,:3]=over(result[:,:,:3],layer)
        result[:,:,3]+=layer[:,:,3]*(1-result[:,:,3])
    if not proof:
        alpha=result[:,:,3:4]
        straight=result.copy()
        straight[:,:,:3]/=np.maximum(alpha,1e-5)
        write(dest/'Close_Titles.png',straight)
    return result
def glow(img,fx):
    color=over(img,fx)
    light=fx[:,:,:3]**2
    halo=.25*diffuse(light,6)+.19*diffuse(light,18)
    Y,X=np.ogrid[:H,:W]
    d=((X-.777*W)**2+(Y-.502*H)**2)/scale**2
    halo+=(.58*np.exp(-d/910)+.23*np.exp(-d/3500))[:,:,None]*np.array([.24,.61,1])
    return color+(1-color)*halo
def main():
    base=cv.resize(load(dest/'Close_Plate.png'),(W,H),interpolation=cv.INTER_AREA)
    orbit=cv.resize(prep(load(dest/'Close_Plate_Orbit.png')),(W,H),interpolation=cv.INTER_AREA)
    titles=art()
    previews=[]
    for key,img in [('A_Orbit',glow(base,orbit)),('B_Core',base)]:
        im=over(img,titles)
        previews.append(cv.resize(im,(800,450),interpolation=cv.INTER_AREA))
        if not proof:
            path=dest/('Rainbow_Factory_'+key)
            write(str(path)+'_4K.png',im,16)
            upload=cv.resize(im,(1920,1080),interpolation=cv.INTER_LANCZOS4)
            assert cv.imwrite(str(path)+'_1080p.jpg',np.round(upload.clip(0,1)*255).astype(np.uint8),
                [cv.IMWRITE_JPEG_QUALITY,96,cv.IMWRITE_JPEG_SAMPLING_FACTOR,cv.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    write((OUT/'closeproof.png') if proof else (dest/'Close_AB.png'),np.vstack([previews[0],np.full((8,800,3),.07),previews[1]]))
if __name__=='__main__':main()
