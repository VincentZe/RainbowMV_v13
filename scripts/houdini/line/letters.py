"""Vector punches for the title. Only numeric polygon meshes go into the HIP."""
import json,sys
import os
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[3]/'out/cycles/houdini'
sys.path.insert(0,str(ROOT/'temp/line-deps'))
import shapely as sh
from shapely import affinity
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
class Shape(BasePen):
    def __init__(self,font):
        super().__init__(font)
        self.loops=[]
    def _moveTo(self,p):
        self.loops.append([p])
    def _lineTo(self,p):
        self.loops[-1].append(p)
    def _qCurveToOne(self,p,q):
        a=np.array(self.loops[-1][-1])
        for v in np.linspace(.125,1.,8):
            self._lineTo((1-v)**2*a+2*v*(1-v)*np.array(p)+v**2*np.array(q))
    def _closePath(self): pass
font=TTFont(str(Path(os.environ['SystemRoot']) / 'Fonts/impact.ttf'))
chars=font.getGlyphSet()
def char(c):
    s=Shape(chars)
    chars[font.getBestCmap()[ord(c)]].draw(s)
    result=sh.Polygon()
    for curve in s.loops:
        result=result.symmetric_difference(sh.Polygon(curve).buffer(0))
    return result.simplify(1.45)
def layout(word):
    gs=[char(k) for k in word]
    widths=[(g.bounds[2]-g.bounds[0])*(.86+.32*i/(len(word)-1)) for i,g in enumerate(gs)]
    w,h=216*len(word),314
    factor=(w-20*(len(word)-1))/sum(widths)
    x=0.
    for i,(a,g) in enumerate(zip(widths,gs)):
        l,b,r,t=g.bounds
        sx=a*factor/(r-l);sy=h/(t-b)
        g=affinity.affine_transform(g,[sx,0.,0.,-sy,x-l*sx,t*sy])
        yield g
        x+=a*factor+20
def contours(word):
    w,h=216*len(word),314
    pointsets=[];faces=[];start=0;sites=[]
    for i,g in enumerate(layout(word)):
        for j,curve in enumerate([g.exterior,*g.interiors]):
            u=np.linspace(0,curve.length,int(curve.length/1.42),endpoint=False)
            p=sh.get_coordinates(sh.line_interpolate_point(curve,u))
            sites.append(np.column_stack([p/[w,h],np.full(len(p),i),np.full(len(p),j)]))
        # Punch the counter separately at each inset to avoid a black cap.
        for layer,pad in enumerate([0,3.7 if word=='FACTORY' else 10.,12.3]):
            geom=g if pad==0 else g.buffer(pad,quad_segs=3)
            tris=sh.constrained_delaunay_triangles(sh.segmentize(geom,29.))
            points=sh.get_coordinates(tris).reshape(-1,4,2)[:,:3,:].reshape(-1,2)
            data,ids=np.unique(points.round(5),axis=0,return_inverse=True)
            pointsets.append(np.column_stack([data/[w,h],np.full(len(data),i),np.full(len(data),layer)]))
            faces.append(start+ids.reshape(-1,3))
            start+=len(data)
    record=dict(pts=np.concatenate(pointsets).astype('f'),tri=np.concatenate(faces),sites=np.concatenate(sites).astype('f'))
    print(word,record['pts'].shape,record['tri'].shape)
    np.savez(ROOT/'test/line'/(word+'.npz'),**record)
if __name__=='__main__':
    for text in ['IN','THE','RAINBOW','FACTORY']:contours(text)
