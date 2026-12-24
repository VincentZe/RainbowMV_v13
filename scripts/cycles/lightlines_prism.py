"""Spectral irradiance along the SOP's own material coordinates."""
import numpy as np
from lightlines_join import smooth

W,H=4096,256
DYE=np.array([[1,.012,.086],[1,.188,.015],[1,.734,.014],
              [.016,1,.62],[.027,.328,1],[.61,.075,1]],np.float32)

def palette(q):
    u=np.clip(q*6-.5,0.,4.99999)
    i=u.astype(np.int32)
    t=smooth(.18,.82,u-i)[...,None]
    return DYE[i]*(1-t)+DYE[i+1]*t

def pressure(f):
    return smooth(5277,5287,f)*(1.-smooth(5313,5325,f))

def obstruction(d):
    """Integrate the cross section of the moving rear caps along the rays.
    Each scan line intersects triangles, retaining counters and the narrow
    slits between adjacent glyphs. Divergence increases towards the feet."""
    faces=d['LETTERPRESS_poly']
    ids=faces[:,0]
    caps=(d['LETTERPRESS_word'][ids]==3)&(d['LETTERPRESS_part'][ids]==2)
    xyz=d['LETTERPRESS_P'][faces[caps]]
    if not len(xyz): return np.zeros(W,np.float32)
    x,y=xyz[:,:,0],xyz[:,:,1]
    ym,yM=y.min(),y.max()
    centre=(x.min()+x.max())*.5
    delta=np.zeros(W+1,np.float32)
    x1,y1=np.roll(x,-1,axis=1),np.roll(y,-1,axis=1)
    for v in (np.arange(48)+.5)/48:
        row=yM+(ym-yM)*v
        hits=(y>row)!=(y1>row)
        q=x+(row-y)*(x1-x)/np.where(hits,y1-y,1.)
        pairs=q[hits].reshape(-1,2)
        span=13.5+4.7*v
        ix=np.clip(np.rint(((pairs-centre)/span+.5)*W),0,W).astype(np.int32)
        np.add.at(delta,ix.min(1),1.)
        np.add.at(delta,ix.max(1),-1.)
    shadow=np.cumsum(delta[:-1])/48
    return np.convolve(shadow,np.hanning(27)/13,mode='same').astype(np.float32)

def texture(d,f,kick):
    wash=pressure(f)
    rng=np.random.default_rng(137)
    u=(np.arange(W,dtype=np.float32)+.5)/W
    z=(np.arange(H,dtype=np.float32)[:,None]+.5)/H*39.-28.
    time=(f-5280)/30
    hue=palette(u)
    # Three strata of independent travelling light. Coordinates are fixed to
    # the fibres, not the screen, including on the reverse side of each bend.
    def bundle(count,sharp):
        phase,length,speed,level=rng.random((4,count),dtype=np.float32)
        a=u*count+.19*np.sin(u*87)+.064*np.cos(u*251)
        k=a.astype(np.int32)%count
        hot=np.exp(-sharp*((a%1)-.5)**2)
        t=(z*(.038+.072*length[k])+phase[k]-time*(1.93+speed[k]*3.05))%1
        tail=smooth(.14,.925,t)**2*(1-smooth(.925,1.,t))
        return hot*(.18+.94*level[k])*(.21+tail*1.17)
    filaments=bundle(461,42)
    wires=bundle(188,77)
    flutes=bundle(67,19)
    # Broad and narrow shafts, with much faster accents than the shafts.
    a=u*133+.38*np.sin(u*41-time*3.4)
    caustic=.5+.5*np.sin(a+.53*np.sin(a*.47+time*6)+.4*np.cos(a*1.3-time*5))
    knots=(.5+.5*np.cos(u*406+1.6*np.sin(u*89-time*5)))**7
    ripple=(.5+.5*np.sin(u*245+z*.58-time*29+2.3*np.cos(u*57)))**6
    shadow=obstruction(d) if wash>0 and 'LETTERPRESS_word' in d else np.zeros(W,np.float32)
    transmission=np.exp(-6.3*shadow)
    after=smooth(-8.,-.3,z)*wash
    clear=1.-after*(1.-transmission)
    door=np.exp(-((z+9.6)/6.7)**2)*wash
    hot=.73+(.35+.23*kick)*wash
    value=(.38+.68*caustic+.46*knots+.99*flutes+.21*ripple)*hot
    value*=.93+door*.66
    value*=.046+.954*clear
    energy=filaments*.61+wires*1.98+flutes*.11
    energy*=(.65+.79*wash)*(.11+.89*clear)
    # Nearly white cores with a coloured skirt. Preserve a few weak rays
    # behind the solid plates to leave texture in the deepest shadows.
    flare=(knots**2*.11+.014+caustic**11*.24)*door
    slit=after*transmission**2*(.037+1.03*caustic**5+.52*knots)
    # Let the outer red and violet dissolve into a few freely moving fibres
    # instead of forming a pair of solid white borders next to F and Y.
    edge=smooth(.0,.18,np.minimum(u,1.-u))
    bank=(1.-.37*wash*(1.-edge))*(.72+.28*wash)
    value*=1.-wash*(1.-edge)*(.28+.31*(1.-caustic))
    pixels=np.empty((H,W,4),np.float32)
    for k in range(3):
        dye=hue[:,k]
        pixels[:,:,k]=value*dye+(energy+flare+slit)*(.43+.77*dye)*bank+.003
    pixels[:,:,3]=1
    return pixels

def glints(d,f,wash):
    # Energise a handful of physical pin lights. Lens response is applied
    # only to their visible, depth-tested HDR cores.
    xyz=d['LETTERPRESS_P']
    mask=(d['LETTERPRESS_word']==3)&(d['LETTERPRESS_tier']==0)&(d['LETTERPRESS_part']==3)
    cd=d['LETTERPRESS_Cd']
    # Letter, fraction of width and height, peak frame, relative energy.
    sites=[(0,.04,.7,5288,1.),(0,.79,.99,5307,.72),(1,.50,.02,5296,1.13),
           (2,.94,.39,5305,.76),(3,.55,.83,5293,.83),(3,.88,.99,5312,.82),
           (4,.46,.02,5300,1.34),(5,.84,.49,5291,1.18),(5,.31,.02,5316,.8),
           (6,.93,.94,5298,1.17),(0,.02,.12,5313,.84),(4,.35,1.,5285,.81)]
    for letter,x,y,peak,power in sites:
        indices=np.flatnonzero(mask&(d['LETTERPRESS_letter']==letter))
        if not len(indices):continue
        p=xyz[indices]
        pt=p.min(0)+(p.max(0)-p.min(0))*np.array([x,y,.5])
        pin=p[np.argmin(np.sum((p-pt)**2,axis=1))]
        amplitude=(.06+np.exp(-((f-peak)/4.4)**2))*power*wash
        dist=np.sum((p-pin)**2,axis=1)
        color=palette(np.array([(letter+.5)/7]))[0]
        cd[indices]+=np.exp(-dist[:,None]/.0028)*amplitude*100*(.57+.43*color)

def prepare(d,f):
    wash=pressure(f)
    p=d['SPECTRUM_P']
    u=(d['SPECTRUM_lane']+d['SPECTRUM_offset']+d['SPECTRUM_span']*d['SPECTRUM_local'][:,1])/6
    z=p[:,2].copy()
    d['SPECTRUM_uv']=np.stack((u,np.clip((z+28)/39,0,1),np.zeros_like(u)),axis=1)
    if not wash:return
    # Open up the fan while the beam is under pressure. Move the same
    # caustic streaks as the glassy skin so their parallax is preserved.
    t=wash*smooth(-46,-20,z)
    p[:,0]*=1.+.77*t
    p[:,1]+=t*((-3.86-.145*z+.035*np.sin(35*u+.28*z-.86*f))-p[:,1])
    p[:,1]+=.052*t*(d['SPECTRUM_kind']!=0)
    d['Conduit_P'][:,:2]*=1.+.155*wash
    if 'LETTERPRESS_P' in d:
        glints(d,f,wash)
    if 'REFRACTED_SPRAY_mode' in d:
        cd=d['REFRACTED_SPRAY_Cd']
        m=d['REFRACTED_SPRAY_mode']
        cd*=np.choose(m.astype(int),[1.13,1.46,1.35,1.04,.94])[:,None]
