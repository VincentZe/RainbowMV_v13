"""Read the saved Lightlines SOPs without touching the Houdini COP output or saving the HIP."""
import hashlib, sys, json
from pathlib import Path
import numpy as np
import hou

ROOT=Path(__file__).resolve().parents[3]/'out/cycles'
HIP=ROOT/'houdini/sets/RF_In_The_Rainbow_Factory_Lightlines.hip'
DEST=ROOT/'lightlines/geo'
impact='--impact' in sys.argv
if impact:
    sys.argv.remove('--impact')
    HIP=HIP.with_name('RF_Lightlines_Breakthrough.hip')
    DEST=DEST.parent/'impact/geo'
DEST.mkdir(exist_ok=True,parents=True)
assert not hou.isUIAvailable()
hou.hipFile.load(str(HIP),suppress_save_prompt=True)
net=hou.node('/obj/STAGE')
cam=hou.node('/obj/CAM')
ctrl=net.node('CTRL')
assert hou.fps()==30 and not ctrl.evalParm('detail')
info=dict(source=HIP.name,sha256=hashlib.sha256(HIP.read_bytes()).hexdigest(),fps=hou.fps(),
          camera=cam.path(),controls={p:ctrl.evalParm(p) for p in
          ['reach','levels','inside','pitch','wire','glow','deflection','power','speed','depth']})
print(info,flush=True)
(DEST/'origin.json').write_text(json.dumps(info,indent=2))

groups={
  'LETTERPRESS':['part','word','tier','letter'],
  'SPECTRUM':['lane','offset','span','kind','local'],
  'Conduit':['arch','part','seg','local'],
  'REFRACTED_SPRAY':['mode','headfade'],
  'ATOMIZATION':['mode']
}
tips={}
for key in groups:
    wr=net.createNode('attribwrangle','export_'+key)
    wr.setInput(0,net.node(('Strike_' if impact else '')+key))
    wr.parm('class').set('primitive')
    wr.parm('snippet').set('int idx[]=primpoints(0,@primnum); i@p0=idx[0]; i@p1=idx[1]; i@p2=idx[2]; i@p3=idx[3]; i@size=len(idx);')
    tips[key]=wr
def pull(key,fields,out):
    g=tips[key].geometry()
    assert g is not None and not tips[key].errors(), (key,tips[key].errors())
    n=g.intrinsicValue('pointcount')
    if n==0:return
    for k in ['P','Cd']+fields:
        attr=g.findPointAttrib(k)
        if not attr:raise KeyError((key,k))
        if attr.dataType()==hou.attribData.Int:
            vals=np.frombuffer(g.pointIntAttribValuesAsString(k),np.int32)
        else:vals=np.frombuffer(g.pointFloatAttribValuesAsString(k),np.float32)
        assert np.isfinite(vals).all(), (key,k)
        out[key+'_'+k]=vals.reshape(n,attr.size()) if attr.size()>1 else vals
    sides=3 if key=='LETTERPRESS' else 4
    prim=lambda a:np.frombuffer(g.primIntAttribValuesAsString(a),np.int32)
    ids=np.stack([prim('p'+str(i)) for i in range(sides)],axis=1)[prim('size')==sides]
    out[key+'_poly']=ids
    assert ids.max()<n and ids.min()>=0 and ids.max()>100
frames=[int(a) for a in sys.argv[1:]] or list(dict.fromkeys([5308,5294,5301,5254,5265,5333,5336,*range(5246,5338)]))
for f in frames:
    hou.setFrame(f)
    data=dict(cam=np.array(cam.worldTransform().asTuple()).reshape(4,4).T,
              focal=cam.evalParm('focal')*1920/cam.evalParm('aperture'))
    for k,v in groups.items():pull(k,v,data)
    target=DEST/f'{f:05d}.npz'
    tmp=target.with_suffix('.part.npz')
    np.savez(tmp,**data)
    tmp.replace(target)
    print('EXPORTED',f,round(float(data['focal']),2),target.stat().st_size,flush=True)
