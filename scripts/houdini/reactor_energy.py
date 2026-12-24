"""Build a separate Houdini review scene for the reactor. Run via hython."""
import gzip
import json
import sys
from pathlib import Path

import hou
import numpy as np

sys.dont_write_bytecode = True
from build import OUT, camera, check_cam, stash

if hou.isUIAvailable():
    raise RuntimeError("Run in a fresh hython process")

FIRST, LAST = 3942, 4248
DEST = OUT/'sets/RF_Reactor_Siphon.hip'


def ensure(node):
    try:node.cook(force=True)
    except hou.OperationFailed:
        for op in node.parent().children():
            if op.errors():print(op.path(),op.errors())
        raise
    for op in node.parent().children():
        if op.errors():
            raise RuntimeError((op.path(),op.errors()))
    assert node.geometry().prim(0).attribValue('name')=='density'

# The simulation lives in the HIP. Load only two samples for scrubbing.
TILE = """
import gzip, numpy as np
node=hou.pwd()
geo=node.geometry()
u=min(65.9999,max(0.,(hou.frame()-4050)/3))
n=int(u)
def sample(i):
    data=node.dataBlock('rim_%02d'%i)
    return np.frombuffer(gzip.decompress(data),np.uint8).reshape(48,48,256)
rho=(sample(n).astype('f')*(1.-(u-n))+sample(n+1)*(u-n))/255.
# One ghost cell at each end for periodic trilinear filtering.
field=np.pad(rho,((0,0),(0,0),(1,1)),mode='wrap')
vol=geo.createVolume(258,48,48,hou.BoundingBox(-1/256,0,0,257/256,1,1))
vol.setAllVoxelsFromString(np.ascontiguousarray(field,'f').tobytes())
"""

GRID = """
geo=hou.pwd().geometry()
name=geo.addAttrib(hou.attribType.Prim,'name','')
res=int(hou.pwd().parent().node('CTRL').parm('grid').eval())
for field in ('density','Cd.x','Cd.y','Cd.z'):
    v=geo.createVolume(res,res//2,res,hou.BoundingBox(-13,-3.5,-13,13,9.5,13))
    v.setAttribValue(name,field)
"""

BEAMS = """
import math, numpy as np
from math import sin,cos,pi
geo=hou.pwd().geometry()
ctrl=hou.pwd().parent().node('CTRL')
t=hou.frame()/30
def ramp(a,b):
    u=min(1,max(0,(t-a)/(b-a)))
    return u*u*(3-2*u)
hit=math.exp(-((t-132.345)*9)**2)
palette=np.array([[255,64,84],[255,120,50],[255,211,72],[19,202,165],[41,136,247],[147,88,237]])/255.
colour=geo.addAttrib(hou.attribType.Point,'Cd',(1.,1.,1.))
alpha=geo.addAttrib(hou.attribType.Point,'Alpha',1.)
name=geo.addAttrib(hou.attribType.Prim,'name','')
def feed(a,b,s,reach,gain,width,label):
    if gain<.001 or reach<=0:return
    a,b,s=np.array(a),np.array(b),np.array(s)
    axis=b-a
    perp=np.cross(axis/np.linalg.norm(axis),s)
    pitch=width*ctrl.parm('width').eval()/6
    for j in range(6):
        centre=a+(2.5-j)*pitch*s
        pts=[]
        for k in range(12):
            angle=2*pi*k/12
            offset=.504*pitch*(cos(angle)*s+sin(angle)*perp)
            for side in range(2):
                p=geo.createPoint()
                p.setPosition(tuple(centre+offset+side*reach*axis))
                lane=j if label=='Axial' else int(label[-1])
                p.setAttribValue(colour,tuple((palette[lane]**2.2)*gain))
                p.setAttribValue(alpha,float(gain))
                pts.append(p)
        for k in range(12):
            face=geo.createPolygon()
            for idx in (2*k,2*k+2,2*k+3,2*k+1):face.addVertex(pts[idx%24])
            face.setAttribValue(name,label+'_'+str(j))
for i in range(6):
    a=pi/6+i*pi/3
    s,c=sin(a),cos(a)
    start=131.54+.056*(i%3)
    gain=ramp(start,start+.24)*(1-ramp(132.43,132.98))
    feed((20.86*s,-8.68,20.86*c),(.78*s,-14.48,.78*c),(c,0,-s),
         ramp(start,132.345),gain,.22+.77*gain+.34*hit,'Feed_%d'%i)
twist=(t-132.345)*1.64
gain=ramp(132.04,132.34)*(1-ramp(132.97,133.47))
feed((0,-14.32,0),(0,-45,0),(cos(twist),0,-sin(twist)),
     ramp(132.345,132.48),gain,.21+gain*1.69+.61*hit,'Axial')
"""


def build():
    hou.hipFile.clear(suppress_save_prompt=True)
    hou.setFps(30)
    hou.playbar.setFrameRange(FIRST,LAST)
    hou.playbar.setPlaybackRange(FIRST,LAST)
    hou.setFrame(4138)
    obj=hou.node('/obj')
    with gzip.open(OUT.parent/'capture/reactor.json.gz','rt',encoding='utf8') as src:
        rows=json.load(src)['frames']
    items=[]
    spin=[]
    for row in rows:
        f=round(30*row['time'])
        if not FIRST<=f<=LAST:continue
        m=hou.Matrix4(hou.Quaternion(tuple(row['quaternion'])).extractRotationMatrix3())
        m*=hou.hmath.buildTranslate(tuple(row['position']))
        items.append(dict(f=f,camera=list(m.asTuple()),fov=row['fov'],near=row['clip'][0],far=row['clip'][1]))
        if f>=4050:
            ref=json.loads((OUT/'refs/vortex'/f'{f:05d}.json').read_text())
            spin.append((ref['spin'],ref['beat'],ref['dip'],ref['bore']))
    assert len(items)==LAST-FIRST+1
    cam=camera(obj,'reactor',items)
    cam.parm('vm_background').set('$HIP/../../plates/reactor/$F5.png')
    check_cam(cam,items)
    net=obj.createNode('geo','FX_REACTOR')
    ctrl=net.createNode('null','CTRL')
    pt=ctrl.parmTemplateGroup()
    for key,label in [('width','Beam width'),('smoke','Smoke density'),('lift','Plume height'),('curl','Edge rolls')]:
        pt.append(hou.FloatParmTemplate(key,label,1,default_value=(1.,),min=0,max=2))
    pt.append(hou.IntParmTemplate('grid','Volume resolution',1,default_value=(288,),min=96,max=576))
    ctrl.setParmTemplateGroup(pt)
    ctrl.setColor(hou.Color((.92,.49,.13)))
    def python(name,source):
        n=net.createNode('python',name)
        n.parm('python').set(source)
        return n
    tile=python('Simulated_density',TILE)
    raw=gzip.decompress((OUT.parents[2]/'src/reactor/rim-density.bin').read_bytes())
    size=256*48*48
    for i in range(67):
        tile.setDataBlock('rim_%02d'%i,gzip.compress(raw[i*size:(i+1)*size],compresslevel=3))
    flow=stash(net,'Vortex_motion',dict(P=np.array(spin)[:,:3],bore=np.array(spin)[:,3]))
    hardware=net.createNode('alembic','Shutters_and_vessel')
    hardware.setParms(dict(fileName=str(OUT/'setup/hatch.abc'),loadmode=1,fps=30))
    hardware.parm('frame').setExpression('clamp($FF-3663,387,473)')
    hardware.setTemplateFlag(True)
    sdf=net.createNode('vdbfrompolygons','Animated_collision')
    sdf.setParms(dict(voxelsize=.089,exteriorbandvoxels=8,interiorbandvoxels=4,distancename='wall'))
    sdf.setInput(0,hardware)
    warp=net.createNode('volumewrangle','Wrap_around_open_sectors')
    warp.setInput(0,python('Density_and_colour',GRID))
    warp.setInput(1,tile)
    warp.setInput(2,flow)
    warp.setInput(3,sdf)
    warp.parm('snippet').set(Path(__file__).with_name('rim_smoke.vfl').read_text())
    vdb=net.createNode('convertvdb','Pack_density')
    vdb.setInput(0,warp)
    vdb.setParms(dict(conversion=1))
    grids=net.createNode('vdbvectormerge','OUT_VDB')
    grids.setInput(0,vdb)
    grids.setParms(dict(xgroup='@name=Cd.x',ygroup='@name=Cd.y',zgroup='@name=Cd.z',usexname=0,merge_name='Cd'))
    vis=net.createNode('volumevisualization','Rim_light')
    vis.setInput(0,warp)
    vis.setParms(dict(densityfield='density',cdfield='Cd',emitfield='density',
                      emitcdfield='Cd',emitscale=1.35,densityscale=2.1))
    out=net.createNode('merge','OUT')
    out.setInput(0,vis)
    out.setInput(1,python('Rainbow_guides',BEAMS))
    out.setDisplayFlag(True)
    out.setRenderFlag(True)
    net.layoutChildren()
    ctrl.setCurrent(True,True)
    note=obj.createStickyNote()
    note.setText('REACTOR   /   131.4 - 141.6 s   /   30 fps\nCAM_REACTOR uses the original Cycles plate.\nFX_REACTOR / CTRL adjusts the coloured volume and beam guides.\nThe review frames include optical shading and hardware occlusion.')
    note.setBounds(hou.BoundingRect(-2.5,2.5,9.4,5.1))
    note.setTextSize(.28)
    ensure(out)
    grids.cook(force=True)
    print('grids',[(p.attribValue('name'),p.type()) for p in grids.geometry().prims()],flush=True)
    print('hatch',hardware.geometry().boundingBox(),sdf.geometry().boundingBox(),flush=True)
    hou.hipFile.save(str(DEST))
    hou.hipFile.load(str(DEST),suppress_save_prompt=True)
    out=hou.node('/obj/FX_REACTOR/OUT')
    for f in [3970,4080,4138,4219]:
        hou.setFrame(f)
        ensure(out)
        g=out.geometry()
        mx=np.frombuffer(g.prim(0).allVoxelsAsString(),np.float32).max()
        print(f,g.intrinsicValue('primitivecount'),mx,flush=True)
        assert (mx>0 if f>=4080 else g.intrinsicValue('primitivecount')>400)
    print(DEST)


def export(frames):
    hou.hipFile.load(str(DEST),suppress_save_prompt=True)
    node=hou.node('/obj/FX_REACTOR/OUT_VDB')
    directory=OUT/'vdb/spiral'
    directory.mkdir(exist_ok=True,parents=True)
    for f in frames:
        target=directory/f'siphon_{f:05d}.vdb'
        if target.exists():continue
        hou.setFrame(f)
        g=node.geometry()
        if node.errors():raise RuntimeError(node.errors())
        assert {p.attribValue('name') for p in g.prims()}=={'density','Cd'}
        tmp=target.with_suffix('.part.vdb')
        g.saveToFile(str(tmp))
        tmp.replace(target)
        print('VDB',f,target.stat().st_size,flush=True)


if __name__=='__main__':
    if 'cache' in sys.argv:
        export(range(4065,4248))
    else:
        build()
        export([4138,4080,4175,4065,4101,4197,4220])
