"""Preview only. Composite luminous bars onto the independent FACTORY test stills."""
from expose import ROOT,project,layer,lin,encode,image,blur,mono,json,cv2,np
import argparse
D=ROOT/'test/prism'
def flare(img,site):
    x,y=site[:2]
    amp=site[13]
    if amp<.02:return
    tint=site[10:13]
    x0=max(int(x-372),0);x1=min(int(x+373),1920)
    y0=max(int(y-166),0);y1=min(int(y+167),1080)
    if x0>=x1 or y0>=y1:return
    v,u=np.ogrid[y0:y1,x0:x1]
    u=u.astype('f')-x;v=v.astype('f')-y
    r2=u*u+v*v
    r=np.sqrt(r2)
    hot=.76+.24*tint
    lens=1.59*np.exp(-r2/(2*(4.3+amp*4.)**2))
    lens+=.38*np.exp(-r2/535.)
    fall=np.exp(-(u/165.)**2-((v+.027*u)/2.31)**2)
    beam=np.exp(-(u/243.)**2-((v+.027*u)/7.1)**2)
    rad=np.arctan2(v,u)
    star=np.maximum(.0,np.cos(8*rad+.21))**12
    spark=star*.82*np.exp(-r/26.)+1.7*np.exp(-r/12.)
    scattering=.53*np.exp(-r/24.)+.099*np.exp(-r2/6900.)
    img[y0:y1,x0:x1]+=amp*((lens+spark)[:,:,None]*hot+(scattering+.16*fall+.057*beam)[:,:,None]*tint)

def render(f,label,white=False):
    id=f'{f:05d}'
    meta=json.loads((ROOT/'refs/factory'/(id+'.json')).read_text())
    geo=project(np.load(D/(id+'.npy')),meta,1.)
    plate=lin(image(ROOT/'frames'/(id+'.png')).astype('f')/255.)
    scene=dict(base=plate,depth=np.zeros((1,1),dtype='f'),parts=np.split(geo,np.flatnonzero(np.diff(geo[:,9]))+1))
    if white:
        jets=layer(scene,{0:.97,1:1.16})
        star=layer(scene,{2:.87,3:1.45})
    else:
        # A bright, thin core rides in a much broader saturated shaft.
        # Retain the spectral identity of each stroke well into the glare.
        rays=scene['parts']
        for k,p in enumerate(rays):
            tone=np.power(p[:,10:13],1.26)
            coverage=.95 if k in (0,1) else .24
            p[:,3:6]=p[:,3:6]*(1.-coverage)+coverage*tone
        rays[0][:,6]*=1.48
        rays[1][:,6]*=1.17
        outer=layer(scene,{0:1.46,1:1.34})
        rays[0][:,6]*=.227
        rays[0][:,3:6]=.36+.64*rays[0][:,10:13]
        core=layer(scene,{0:.69})
        jets=outer+core
        star=layer(scene,{2:.84,3:1.36})
        # On a very bright section of the original ribbon, transfer a
        # fraction of the old flux to the spectrum of the outgoing ray.
        scatter=blur(outer,5.)+.43*blur(outer,12.5)
        peak=scatter.max(axis=2,keepdims=True)
        chroma=scatter/(peak+.00001)
        absorb=(1.-np.exp(-peak*1.71))*(1.-chroma)**1.45
        plate*=1.-.43*absorb
    halo=np.zeros_like(plate)
    for site in scene['parts'][0][::88]:
        flare(halo,site)
    thin=jets+star
    energy=.97*thin+blur(thin,1.4)*.39+blur(thin,4.1)*.47+blur(thin,11)*.48+blur(thin,33)*.72+halo*(1. if white else .78)
    shade=blur(mono(jets),16.)
    shade=.21*np.minimum(1.,shade*2.)*(1.-np.minimum(1.,mono(jets)))
    film=plate*(1.-shade[:,:,None])
    if not white:
        # Let the jet leave a hot lip around the dark type even when an
        # adjacent beam would pour over the whole face at the downbeat.
        ink=image(ROOT/'refs/factory'/(id+'-mask.png'))[:,:,0].astype('f')/255
        face=blur(cv2.erode(ink,np.ones((11,11),np.uint8)),3.)
        local=np.minimum(1.,blur(mono(energy),24.)*3.)
        film*=1.-face[:,:,None]*(.11+local[:,:,None]*.16+.14*meta['kick'])
        energy*=1.-face[:,:,None]*(.35+.19*meta['kick'])
        energy*=1.-.15*meta['kick']
    result=1.-(1.-film)*np.exp(-energy)
    dest=D/label
    dest.mkdir(exist_ok=True)
    assert np.isfinite(result).all()
    assert cv2.imwrite(str(dest/(id+'.png')),encode(result)[:,:,::-1],[cv2.IMWRITE_PNG_COMPRESSION,3])
    print('SPARK',f,round(float((result-plate).mean()),4),round(float(energy.max()),2),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--white',action='store_true')
    p.add_argument('--label')
    p.add_argument('--frames',nargs='+',type=int,default=[5290,5294,5301,5308,5312])
    a=p.parse_args()
    for frame in a.frames:render(frame,a.label or ('study' if a.white else 'edge'),a.white)
