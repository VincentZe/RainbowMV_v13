"""Retarget the ends of the baked SOP ribbons onto the two adjacent 3D paths."""
import numpy as np

def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)

def incoming(z,lane,w,r,f,focal):
    # Sample the last turn of the stellarator. Keep perspective depth when
    # converting from the original 91-degree camera to the HIP camera.
    d=(9.6-z)*.318-.46
    local=np.clip(d,-1.,7.)
    a=r['head']+local*.1
    spin=r['spin']
    b=3*a+.32*np.sin(5*a)+spin
    # Join adjacent tubes on a shared seam so they unwrap as one sheet.
    centre=lane+w-.5
    s=(2.5-centre)*.351*.64
    h=.1742*np.cos(6*a+spin*2+.69*centre)
    radius=9.33+1.24*np.cos(5*a)+s*np.sin(b)+h*np.cos(b)
    up=1.3*np.sin(5*a)+s*np.cos(b)-h*np.sin(b)-.22
    torus=np.array(r['torus']).reshape(4,4).T
    p=np.stack((np.sin(a)*radius,up,np.cos(a)*radius,np.ones_like(d)),1)@torus[:3].T
    p[:,2]-=d-local
    phi=.58*d+r['travel']*.14+centre*.13
    q=np.stack((.55*np.sin(phi)+.047*np.sin(centre+phi),
                .27*np.cos(phi*1.4)+.214*(2.5-centre)-.88,-d-.19),1)
    pull=np.maximum(smooth(174.95,176.73,f/30),smooth(4.,11.,np.abs(d)))
    p+=(q-p)*pull[:,None]
    p[:,:2]*=r['focal']/focal
    return p*3.45

def outgoing(z,lane,w,r,focal):
    # Sample the bank, twist and signed section from the actual WHERE rail.
    # Keep a separate, monotonically increasing depth at the pinch.
    s=np.interp(z,9.6-27*np.linspace(1,0,513)-104*np.linspace(1,0,513)**5,
                np.linspace(0,1,513))
    d=2410*s**3.4+np.maximum(0,z-9.6)*360
    table=np.array(r['profile'])
    x,y,h,bend=(np.interp(d,np.arange(len(table))*3,row) for row in table.T)
    v=(lane+w)/3-1.
    offset=h*v*(1+bend*v)
    x=x-r['sa']*offset-960
    y=y+r['ca']*offset-540
    c,sn=np.cos(r['roll']),np.sin(r['roll'])
    # Clear the back of the O and R even when the camera looks across their
    # full stack of LED plates, then approach the camera outside the type.
    depth=28/(1+d/1030)*(1-.46*bend*v)
    radius=np.hypot(x+960-r['ox'],y+540-r['oy'])
    depth=np.minimum(depth,14.4*focal/np.maximum(1.,radius))
    return np.stack(((c*x+sn*y)*depth/focal,(sn*x-c*y)*depth/focal,-depth),1)

def seam(p,z,lane,w,r,f):
    # The SOP separates the individual ropes with a per-lane spiral.
    # Evaluate that term on the continuous cross section during the flip.
    def spiral(i,u):
        phi=-.24*r['travel']-.206*z+i*.37
        a=(i+.5)*np.pi/3+phi
        return (1.25*np.cos(a)+1.54*(u-.5)+.55*np.sin(.81*phi),
                .91*np.sin(a)+.49*np.cos(.37*phi))
    x0,y0=spiral(lane,w)
    x1,y1=spiral(lane+w-.5,.5)
    close=1.-smooth(5267,5275,f)
    twist=1.-smooth(5256,5285,f)
    p[:,0]+=close*twist*(x1-x0)
    p[:,1]+=close*twist*(y1-y0)
    # Give the turning edge some depth; the twist travels up the ribbon.
    p[:,1]-=close*(lane+w-3)*.45*np.cos(.19*z)

def match(d,f,r):
    m=d['cam']
    focal=float(d['focal'])
    p=d['SPECTRUM_P']
    local=d['SPECTRUM_local']
    w=d['SPECTRUM_offset']+local[:,1]*d['SPECTRUM_span']
    lane=d['SPECTRUM_lane']
    z=p[:,2]
    streak=d['SPECTRUM_kind']>0
    entry=f<5275
    if entry:
        seam(p,z,lane,w,r,f)
        dst=incoming(z,lane,w,r,f,focal)
        t=1.-smooth(5260,5275,f)
    else:
        dst=outgoing(z,lane,w,r,focal)
        t=smooth(5320,5331,f)
    # Lift the travelling glints above the base skin, relative to the same eye.
    dst[streak]*=.993
    goal=dst@m[:3,:3].T+m[:3,3]
    p+=(goal-p)*t
    rgb=d['SPECTRUM_Cd']
    rgb[~streak]*=1.+.33*t
    align_conduit(d,r,t,entry)

def align_conduit(d,r,t,entry=False):
    # Keep the moving guide rings on the same vanishing point as the beam.
    m=d['cam']
    focal=float(d['focal'])
    c,sn=np.cos(r['roll']),np.sin(r['roll'])
    dx,dy=r['ox']-960,r['oy']-540
    for key in ('Conduit','ATOMIZATION'):
        if key+'_P' not in d:continue
        xyz=d[key+'_P']
        view=xyz.astype(float)
        dist=11.-xyz[:,2]
        if not entry:
            view[:,:2]*=1.58
        view[:,0]+=(dx*c+dy*sn)*dist/focal
        view[:,1]+=(dx*sn-dy*c)*dist/focal
        view[:,2]=-dist
        xyz+=(view@m[:3,:3].T+m[:3,3]-xyz)*t
