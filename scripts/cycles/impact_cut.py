"""Finish the two-beat SOP insert. Inputs are Cycles beauty and beam EXRs."""
from concurrent.futures import ThreadPoolExecutor
import argparse
import lightlines_cut as cut
import cv2 as cv
import numpy as np

FIRST,LAST = 5267,5334


def shutter(rgb,f):
    # Direction reverses for the recoil and for the renewed charge.
    speed=np.interp(f,[5276,5278,5279,5280,5282,5283,5294,5296,5297,5307,5308,5309,5311,5313,5318,5324,5329,5332],
                      [0,.011,-.023,-.041,-.009,0,0,.014,0,0,0,-.037,0,.019,.043,.067,.062,0])
    if not speed:
        return rgb
    u=cut.ramp(5310,5319,f)
    centre=(960.+112.*np.sin(u*np.pi),718.-178.*u)
    mix=min(.58,abs(speed)*14)
    # Retain a sharp central exposure. Only the peripheral velocity smears
    # across a long distance as the first ring overtakes the camera.
    total=np.zeros_like(rgb)
    taps=10 if abs(speed)>.03 else 6
    for t in np.arange(1,taps+1)/taps:
        matrix=cv.getRotationMatrix2D(centre, .7*t*cut.ramp(5318,5326,f),1.+speed*t)
        total+=cv.warpAffine(rgb,matrix,(1920,1080),borderMode=cv.BORDER_REPLICATE)
    return cv.addWeighted(rgb,1.-mix,total,mix/taps,0.)


def negative(rgb):
    # Print a single solarised frame from the moving geometry. Preserve
    # the LED edges as dense black ink and the mid-exposures as vermilion.
    luma=cv.cvtColor(rgb,cv.COLOR_BGR2GRAY)
    light=1.-cut.ramp(.048,.146,luma)
    fire=1.-cut.ramp(.175,.315,luma)
    return np.stack([.003+.91*light,.002+.96*light,.005+.96*fire],axis=2)


def frame(f):
    beauty=cut.linear(f)[:,:,:3]
    gain=np.interp(f,[5275,5278,5279,5282,5294,5296,5299,5306,5307,5308,5311],
                     [1,.49,1.47,1,1,1.28,1,1,.81,1,1])
    # Solarise the linear negative before halation can fill the letter counters.
    if f==5308:
        rgb=negative(beauty)
    else:
        rgb=cut.glow(shutter(cut.soften(beauty,f)*gain,f))
    if f>=5330:
        # The new camera has already cleared the rear plate. Hand over
        # from the vanishing point outwards, following the same rail.
        r=cut.rail[str(f)]
        radius=np.hypot(cut.xx-r['ox'],cut.yy-r['oy'])/1650.
        mix=cut.ramp(5329.35,5331.7,f-radius*2.)
        clean=cv.imread(str(cut.CLEAN/f'{f:05d}.png'))
        assert clean is not None and clean.shape==rgb.shape
        rgb+=(cut.decode[clean]-rgb)*mix[:,:,None]
        if f<=5331:
            # A two-frame afterimage of the last white LED plate.
            edge=cv.resize(cut.linear(5329)[:,:,:3],(120,68),interpolation=cv.INTER_AREA)
            edge=cv.GaussianBlur(np.minimum(edge,4.),(0,0),8.)
            veil=cv.resize(edge,(2380,1340))[130:1210,230:2150]
            rgb+=(1.-rgb)*np.minimum(veil,.85)*(.21 if f==5330 else .045)
    img=cut.encode[np.rint(rgb.clip(0,1)*65535).astype('uint16')]
    assert np.isfinite(rgb).all() and img.max()>150, f
    out=cut.CUT/f'{f:05d}.png'
    tmp=out.with_suffix('.part.png')
    if not cv.imwrite(str(tmp),img,[cv.IMWRITE_PNG_COMPRESSION,1]):
        raise IOError(tmp)
    tmp.replace(out)
    return f


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames',type=int,nargs='*')
    args=parser.parse_args()
    cut.BASE=cut.SOURCE/'impact'
    cut.CUT=cut.BASE/'cut'
    cut.CUT.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        for f in pool.map(frame,args.frames or range(FIRST,LAST+1)):
            print('CUT',f,flush=True)
