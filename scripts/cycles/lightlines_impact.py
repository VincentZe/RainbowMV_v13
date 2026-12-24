"""Continue the six real SOP lanes through the counter into the WHERE rail."""
import numpy as np
from lightlines_join import smooth,outgoing,align_conduit

def through(d,f,rail):
    p=d['SPECTRUM_P']
    lane=d['SPECTRUM_lane']
    w=d['SPECTRUM_offset']+d['SPECTRUM_span']*d['SPECTRUM_local'][:,1]
    u=(lane+w)/3.-1.
    z=p[:,2].copy()
    m=d['cam']
    streak=d['SPECTRUM_kind']>0
    # Pinch the spectral sheet within the O. Keep an open half-metre of
    # vertical headroom for the camera above the incoming light.
    throat=1.-smooth(3.8,15.,np.abs(z+2.4))
    width=5.8-5.52*throat
    fall=smooth(-18.,-5.,z)
    q=p.copy()
    q[:,0]=1.207+u*width
    q[:,1]=-2.022-.41*throat-(1.-throat)*(.7+fall*1.1)+.01*streak
    q[:,1]+=.055*u*u+.016*np.sin(6*z-.84*f+u*21.)
    q[:,2]=z
    p+=(q-p)*smooth(5310,5321,f)
    if rail:
        # A small banking wave runs ahead of the last tier. The projected
        # light path is identical to the next scene at the end of the cut.
        target=outgoing(z,lane,w,rail,float(d['focal']))
        target[streak]*=.993
        # The last two LED plates must clear before the twist reaches the
        # near side. Start banking the outer shell a few frames earlier.
        align_conduit(d,rail,smooth(5325.,5330.,f))
        t=smooth(5328.7,5330.,f)
        dst=target@m[:3,:3].T+m[:3,3]
        p+=(dst-p)*t
        d['SPECTRUM_Cd'][~streak]*=1.+.33*t
    # Give the O a clear core. The old jets end below the lens.
    if f>=5320:
        d.pop('REFRACTED_SPRAY_P',None)
