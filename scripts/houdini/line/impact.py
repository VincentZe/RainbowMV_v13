"""Build an independent two-beat Lightlines HIP from the original live SOPs."""
from pathlib import Path
import numpy as np
import hou

root=Path(__file__).resolve().parents[3]/'out/cycles'
source=root/'houdini/sets/RF_In_The_Rainbow_Factory_Lightlines.hip'
dest=source.with_name('RF_Lightlines_Breakthrough.hip')
hou.hipFile.load(str(source),suppress_save_prompt=True)
net=hou.node('/obj/STAGE')
cam=hou.node('/obj/CAM')
orig=cam.copyTo(cam.parent())
orig.setName('CAM_archive')
# The old view-dependent mask stays on its original rail while the front
# plates move. The passage is re-lit independently of that mask.
for child in net.children():
    parm=child.parm('snippet')
    if parm and '/obj/CAM' in parm.rawValue():
        parm.set(parm.rawValue().replace('/obj/CAM','/obj/CAM_archive'))
cam.setPreTransform(hou.hmath.identityTransform())
for name in ['t','r','s']:
    cam.parmTuple(name).deleteAllKeyframes()
cam.parm('focal').deleteAllKeyframes()
cam.parm('near').set(.014)
cam.parmTuple('s').set((1.,1.,1.))
for tag in ('LETTERPRESS','Conduit','REFRACTED_SPRAY','ATOMIZATION','SPECTRUM'):
    inlet=net.node(tag)
    if tag=='LETTERPRESS':
        shift=net.createNode('timeshift','First_contact')
        shift.setInput(0,inlet)
        shift.parm('frame').setExpression('if($FF<5273,$FF,clamp($FF,5285,5314))')
        shift.setPosition(inlet.position()+hou.Vector2(1.55,-1.4))
        inlet=shift
    wr=net.createNode('attribwrangle','Strike_'+tag)
    wr.setInput(0,inlet)
    wr.parm('class').set('point')
    wr.parm('snippet').set('#define '+tag.upper()+' 1\n'+Path(__file__).with_name('impact.vfl').read_text())
    wr.setPosition(inlet.position()+hou.Vector2(0,-1.2))
    wr.setColor(hou.Color((.99,.43,.18)))
    net.node('Display_'+tag).setInput(0,wr)

# Track the centre of the actual O before locking to its optical axis.
def ramp(a,b,x):
    u=np.clip((x-a)/(b-a),0.,1.)
    return u*u*(3.-2.*u)
def unit(x):return x/np.linalg.norm(x)
def pose(f):
    with np.load(root/'lightlines/geo'/f'{f:05d}.npz') as src:
        mat=src['cam'].copy()
        focal=float(src['focal'])
    old=mat[:3,3].copy()
    # Both blows have a short counter-motion, then a longer return.
    z=np.interp(f,[5266,5273,5278,5279,5281,5284,5287,5294,5296,5302,5306,5307,5308,5310,5312,5314,5316,5318,5320,5322,5324,5326,5329,5333,5337],
        [0,-.22,-1.79,-1.1,.93,.20,.35,-.54,-1.16,-1.7,-2.,-1.85,-.08,-.3,-1.,-2.6,-4.7,-6.8,-8.4,-9.52,-10.6,-12.1,-15.3,-20.,-26.])
    def kick(k):
        u=f-k
        return 0 if u<0 else np.cos(u*2.15)*np.exp(-u*.42)
    shake=kick(5279)+.42*kick(5295)+1.4*kick(5308)
    center=np.array([1.22,-2.,.28])
    advance=ramp(5307,5320,f)
    eye=old+np.array([.2*shake,-.31*shake,z])
    eye[:2]+=(center[:2]-eye[:2])*advance
    if f>=5311:
        eye[2]=np.interp(f,[5311,5312,5314,5316,5318,5320,5322,5324,5326,5329,5333,5337],
            [9.57,9.1,7.6,5.7,3.6,1.94,.96,.07,-1.6,-4.6,-9.6,-16.])
    # Stay tangent to the optical axis while the eight plates cross the eye.
    aim=old-mat[:3,2]*(old[2]/mat[2,2])
    aim[1]-=.27*ramp(5274,5281,f)+.48*ramp(5292,5307,f)
    aim+=(center-aim)*ramp(5306,5319,f)
    axis=unit(eye-aim) if f<5320 else np.array([0.,0.,1.])
    roll=np.interp(f,[5266,5278,5281,5289,5305,5309,5318,5323,5328,5334,5337],
                   [0.,-.078,.028,.011,-.062,.048,-.04,-.18,-.47,-.74,-.77])
    roll+=.037*shake+np.arctan2(mat[1,0],mat[0,0])*(1.-advance)
    up=np.array([-np.sin(roll),np.cos(roll),0])
    side=unit(np.cross(up,axis))
    look=np.column_stack([side,np.cross(axis,side),axis])
    if f>=5267:
        mat[:3,:3]=look
        mat[:3,3]=eye
        focal*=1.-.085*ramp(5271,5279,f)+.073*ramp(5283,5294,f)-.145*ramp(5308,5321,f)
    return hou.Matrix4(mat.T.tolist()),focal*cam.evalParm('aperture')/1920
keys={k:[] for k in ['tx','ty','tz','rx','ry','rz','focal']}
for f in range(5246,5338):
    m,lens=pose(f)
    for k,v in zip(keys,[*m.extractTranslates(),*m.extractRotates(),lens]):
        key=hou.Keyframe()
        key.setFrame(f)
        key.setValue(float(v))
        key.setExpression('linear()',hou.exprLanguage.Hscript)
        keys[k].append(key)
for k,v in keys.items():
    cam.parm(k).setKeyframes(v)
for f in [5275,5279,5308,5324]:
    hou.setFrame(f)
    dif=np.abs(np.array(cam.worldTransform().asTuple())-np.array(pose(f)[0].asTuple())).max()
    assert dif<1.e-4,(f,dif)
    for tag in ('LETTERPRESS','Conduit','SPECTRUM','ATOMIZATION','REFRACTED_SPRAY'):
        wr=net.node('Strike_'+tag)
        g=wr.geometry()
        assert g is not None and not wr.errors(),(tag,wr.errors())
    print('RIG',f,cam.worldTransform().extractTranslates(),flush=True)
hou.setFrame(5301)
hou.hipFile.save(str(dest))
print('SAVED',dest,flush=True)
