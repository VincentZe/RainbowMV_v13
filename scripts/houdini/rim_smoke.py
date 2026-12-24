"""Bake the moving-frame smoke tile for the reactor, using Python + NumPy + Numba.

x runs along the lip (periodic), y runs outwards and z is height. Velocity
is in cells per 1/30 s. Transport only the residual flow here; the much
faster bulk rotation and the rising free surface are applied at playback.
"""
import gzip
from pathlib import Path

import numpy as np
from numba import njit, prange

ROOT = Path(__file__).resolve().parents[2]
X, Y, Z = 256, 48, 48
FRAMES = 67  # 135.0 to 141.6 at 10 Hz, with 3 simulation steps per sample


@njit(inline='always')
def sample(a, x, y, z, k):
    x = x % X
    y = min(Y-1.001, max(0., y))
    z = min(Z-1.001, max(0., z))
    i, j, l = int(x), int(y), int(z)
    f, g, h = x-i, y-j, z-l
    r = (i+1) % X
    a0 = (1-f)*a[l,j,i,k] + f*a[l,j,r,k]
    a1 = (1-f)*a[l,j+1,i,k] + f*a[l,j+1,r,k]
    b0 = (1-f)*a[l+1,j,i,k] + f*a[l+1,j,r,k]
    b1 = (1-f)*a[l+1,j+1,i,k] + f*a[l+1,j+1,r,k]
    return (1-h)*((1-g)*a0+g*a1) + h*((1-g)*b0+g*b1)


@njit(parallel=True, fastmath=True)
def advect(src, dst):
    for z in prange(1,Z-1):
        for y in range(1,Y-1):
            for x in range(X):
                u,v,w = src[z,y,x,0],src[z,y,x,1],src[z,y,x,2]
                for k in range(4):
                    dst[z,y,x,k] = sample(src,x-u,y-v,z-w,k)


@njit(parallel=True, fastmath=True)
def emit(src, dst, vents, t):
    # Correct the first-order dissipation of density by advecting back.
    # Leave velocity slightly dissipative so that old eddies die out.
    for z in prange(1,Z-1):
        for y in range(1,Y-1):
            wall = min(1., .25*min(y,Y-1-y,Z-1-z,z))
            for x in range(X):
                u,v,w = src[z,y,x,0],src[z,y,x,1],src[z,y,x,2]
                error = src[z,y,x,3] - sample(dst,x+u,y+v,z+w,3)
                rho = max(0., min(1., dst[z,y,x,3]+.44*error))
                jet, centre, swirl, lean = vents[x]
                q = np.exp(-.099*(y-centre)**2-.14*(z-5.)**2)*jet
                # An unsteady line of jets, buoyancy, and a crosswind
                # that peels the tops of the billows towards the bore.
                dst[z,y,x,0] = wall*(.981*dst[z,y,x,0]+.35*q*swirl+.007)
                dst[z,y,x,1] = wall*(.984*dst[z,y,x,1]+.45*q*lean-.00063*z)
                dst[z,y,x,2] = wall*(.977*dst[z,y,x,2]+.59*q+.055*rho)
                dst[z,y,x,3] = wall*min(1., .968*rho+.48*q)


@njit(parallel=True, fastmath=True)
def project(a, div, p, tmp):
    for z in prange(1,Z-1):
        for y in range(1,Y-1):
            for x in range(X):
                div[z,y,x] = .5*(a[z,y,(x+1)%X,0]-a[z,y,x-1,0]
                    +a[z,y+1,x,1]-a[z,y-1,x,1]+a[z+1,y,x,2]-a[z-1,y,x,2])
    # Warm-start the pressure solve from the preceding step.
    for it in range(12):
        for z in prange(1,Z-1):
            for y in range(1,Y-1):
                for x in range(X):
                    tmp[z,y,x] = (p[z,y,(x+1)%X]+p[z,y,x-1]+p[z,y-1,x]
                        +p[z,y+1,x]+p[z+1,y,x]+p[z-1,y,x]-div[z,y,x])/6.
        p,tmp = tmp,p
    for z in prange(1,Z-1):
        for y in range(1,Y-1):
            for x in range(X):
                a[z,y,x,0] -= .5*(p[z,y,(x+1)%X]-p[z,y,x-1])
                a[z,y,x,1] -= .5*(p[z,y+1,x]-p[z,y-1,x])
                a[z,y,x,2] -= .5*(p[z+1,y,x]-p[z-1,y,x])


def bake():
    src = np.zeros((Z,Y,X,4),np.float32)
    dst = np.zeros_like(src)
    div,p,tmp = [np.zeros((Z,Y,X),np.float32) for _ in range(3)]
    x = np.arange(X)*2*np.pi/X
    data = bytearray()
    for step in range(-45,3*(FRAMES-1)+1):
        t = step/30.
        jet = np.maximum(.0, .55+.46*np.cos(9*x+4*t)+.31*np.sin(19*x-5.1*t)
                         +.28*np.cos(3*x-2.3*t)+.17*np.cos(47*x+8*t))
        jet *= 1+.64*np.exp(-((t-2.17)/.23)**2)
        vents = np.column_stack([jet,24+2.8*np.cos(6*x-3*t)+2*np.sin(11*x+t),
                                  np.sin(17*x-4*t),np.cos(7*x+3*t)+.36*np.cos(24*x-t)])
        advect(src,dst)
        emit(src,dst,vents,t)
        project(dst,div,p,tmp)
        src,dst = dst,src
        if step>=0 and step%3==0:
            density = (src[:,:,:,3]*255+.5).astype('uint8')
            data.extend(density.tobytes())
            if step%30==0:
                print('time',t,'max',density.max(),'mean',density.mean(),flush=True)
    assert len(data)==FRAMES*Z*Y*X
    path = ROOT/'src/reactor/rim-density.bin'
    path.write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
    print(path,path.stat().st_size)


if __name__ == '__main__':
    bake()
