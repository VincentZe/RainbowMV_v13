"""Build a portable RF six-way arc rig and cache its SOP curves for Cycles."""
from pathlib import Path
import json
import sys
import hou
import numpy as np

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from build import camera,check_cam,stash,ensure,OUT

rig=json.loads((OUT/'setup/arc_rig.json').read_text())
items=rig['frames']
cue=json.loads((HERE.parents[1]/'src/reactor/launch.json').read_text())
dest=OUT/'sets/RF_Reservoir_Arcs.hip'
cache=OUT/'cache/discharge'
cache.mkdir(parents=True,exist_ok=True)


def build():
    hou.hipFile.clear(suppress_save_prompt=True)
    hou.setFps(30)
    hou.playbar.setFrameRange(3937,4049)
    hou.playbar.setPlaybackRange(3937,4026)
    hou.setFrame(3976)
    obj=hou.node('/obj')
    cam=camera(obj,'discharge',items)
    cam.parm('vm_background').set('')
    check_cam(cam,items)
    model=obj.createNode('geo','TANKS_CASING_AND_CLAMPS')
    src=np.load(OUT/'setup/arc_metal.npz')
    g=hou.Geometry()
    g.createPoints(src['p'].tolist())
    g.createPolygons(src['tri'].tolist(),True)
    g.addAttrib(hou.attribType.Point,'Cd',(.125,.16,.23))
    g.addAttrib(hou.attribType.Point,'channel',-1)
    g.setPointIntAttribValues('channel',src['channel'].tolist())
    rest=model.createNode('stash','Metal_at_3976')
    rest.parm('stash').set(g)
    transforms=stash(model,'Hardware_motion',dict(P=np.asarray(rig['motion']).reshape(-1,3)))
    metal=model.createNode('attribwrangle','Cycles_metal')
    metal.setInput(0,rest)
    metal.setInput(1,transforms)
    metal.parm('snippet').set("""
        if (i@channel < 0) return;
        int stride = npoints(1) / 113;
        int base = clamp(int(@Frame)-3937,0,112)*stride+4*i@channel;
        vector t=point(1,"P",base);
        vector a=point(1,"P",base+1);
        vector b=point(1,"P",base+2);
        vector c=point(1,"P",base+3);
        @P+=t+@P.x*a+@P.y*b+@P.z*c;
    """)
    metal.setDisplayFlag(True)
    metal.setRenderFlag(True)
    print('HARDWARE',len(g.prims()),flush=True)
    net=obj.createNode('geo','SIX_DISCHARGES')
    control=net.createNode('null','CTRL')
    group=control.parmTemplateGroup()
    for key,label,val in [('width','Channel width',1.),('deflection','Channel deflection',1.),
                          ('redraw','Leader changes per second',6.),
                          ('lift','Stand-off from shell',1.),
                          ('braid','Rejoining channels',1.),
                          ('wall','Wall strikes',1.),
                          ('corona','Terminal fan density',1.),
                          ('forks','Branch density',1.),
                          ('surface','Metal attraction',.83),('strike','Peak frame',30*cue['strike'])]:
        group.append(hou.FloatParmTemplate(key,label,1,default_value=(val,),min=0,max={'redraw':30,'strike':4050}.get(key,2)))
    control.setParmTemplateGroup(group)
    control.setColor(hou.Color((.85,.49,.13)))
    collider=net.createNode('object_merge','CONTACT_SURFACES')
    collider.parm('objpath1').set(metal.path())
    roots=stash(net,'Electrodes',dict(P=rig['roots']+[rig['hub']],
          Cd=[(1,.006,.017),(1,.13,.004),(1,.68,.007),(.002,.82,.3),(.006,.17,1),(.39,.018,1),(1,1,1)]))
    signal=stash(net,'Recorded_guitar_and_drum_cues',dict(P=[p for row in items for p in row['signal']]))
    timed=net.createNode('attribwrangle','Ignition_sequence')
    timed.setInput(0,roots)
    timed.setInput(1,signal)
    onsets=','.join(str(30*x) for x in cue['pairs'])
    timed.parm('snippet').set(f"float onsets[]=array({onsets});\n"
                              "f@onset=onsets[@ptnum%3];\n"
                              'v@signal=point(1,"P",(int(@Frame)-3937)*6+@ptnum);')
    arcs=net.createNode('attribwrangle','Breakdown_and_surface_tracking')
    arcs.setInput(0,control)
    arcs.setInput(1,collider)
    arcs.setInput(2,timed)
    arcs.parm('class').set('detail')
    arcs.parm('snippet').set((HERE/'reservoir_arcs.vfl').read_text())
    out=net.createNode('null','OUT_ARCS')
    out.setInput(0,arcs)
    out.setRenderFlag(True)
    out.setDisplayFlag(True)
    for node in [model,net,obj]:node.layoutChildren()
    control.setCurrent(True,True)
    try:
        ensure(out)
    except hou.OperationFailed:
        print(arcs.errors(),flush=True)
        raise
    hou.hipFile.save(str(dest))
    return out


def bake(out):
    distances=[]
    for row in items:
        f=row['f']
        if f<3941:continue
        hou.setFrame(f)
        g=out.geometry()
        if not g or not g.intrinsicValue('pointcount'):
            assert f<=3942,(f,out.errors())
            continue
        values={k:np.array(g.pointFloatAttribValues(k),'f').reshape(-1,n)
                for k,n in [('P',3),('width',1),('Cd',3),('power',1)]}
        ids=np.array(g.pointIntAttribValues('path'),'i')
        assert np.all(np.diff(ids)>=0) and np.isfinite(values['P']).all()
        hit=np.array(g.pointIntAttribValues('contact'),bool)
        if f>=3970:
            assert hit.any()
            assert sum(k==0 for k in g.primIntAttribValues('kind'))==6
        if f in [3958,3965,3971,3976,3991,4001,4016]:
            print('CACHE',f,len(ids),'points',hit.sum(),'attached',flush=True)
            collider=hou.node('/obj/TANKS_CASING_AND_CLAMPS/Cycles_metal').geometry()
            rest=hou.node('/obj/TANKS_CASING_AND_CLAMPS/Metal_at_3976').geometry()
            channels=np.array(rest.pointIntAttribValues('channel'))
            moving=channels>=0
            orig=np.array(rest.pointFloatAttribValues('P')).reshape(-1,3)[moving]
            displacements=np.asarray(rig['motion'][f-3937])[channels[moving]]
            expected=orig+displacements[:,0]+np.einsum('ni,nij->nj',orig,displacements[:,1:])
            actual=np.array(collider.pointFloatAttribValues('P')).reshape(-1,3)[moving]
            assert np.max(np.abs(actual-expected))<.0001
            for p in values['P'][hit][::11]:
                nearest=collider.nearestPrim(tuple(map(float,p)))
                distances.append(float(nearest[3]))
        np.savez(cache/f'{f:05d}.npz',line=ids,contact=hit,
                 kind=np.array(g.primIntAttribValues('kind'),'i')[ids],
                 camera=np.array(row['camera']).reshape(4,4),fov=row['fov'],
                 source=np.array(g.primIntAttribValues('source'),'i')[ids],**values)
    print('CONTACT',len(distances),max(distances),flush=True)
    assert max(distances)<.02


if __name__=='__main__':
    if '--cache' in sys.argv:
        hou.hipFile.load(str(dest),suppress_save_prompt=True,ignore_load_warnings=True)
        output=hou.node('/obj/SIX_DISCHARGES/OUT_ARCS')
    else:output=build()
    bake(output)
