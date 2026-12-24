"""Validate cold opens, point caches, animation and operator switches under hython."""
import sys
sys.dont_write_bytecode=True
from build import hou, OUT, LAYERS, SHOTS, ensure, check_cam, np, json
import hashlib
def signature(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def verify(shot, meta):
    file=OUT/'sets'/('RF_'+shot+'.hip')
    hou.hipFile.load(str(file),suppress_save_prompt=True,ignore_load_warnings=False)
    net=hou.node('/obj/FX_'+shot.upper())
    camera=hou.node('/obj/CAM_'+shot.upper())
    first,last=meta['first'],meta['last']
    assert abs(hou.fps()-30)<1e-6 and tuple(hou.playbar.frameRange())==(first,last)
    assert tuple(hou.playbar.playbackRange())==(first,last)
    assert net.displayNode()==net.node('VIEW') and net.renderNode()==net.node('OUT')
    check_cam(camera,[json.loads((OUT/'refs'/shot/f'{f:05d}.json').read_text()) for f in range(first,last+1)])
    handle=net.node('CTRL')
    cache=OUT/'cache'/shot
    def points(g):
        return np.concatenate([np.frombuffer(g.pointFloatAttribValuesAsString(k),np.float32)
            .reshape(g.intrinsicValue('pointcount'),-1) for k in ['P','Cd','width','Alpha','arc','stream']],axis=1)
    counts=[]
    for f in (first,meta['hero'],last):
        hou.setFrame(f)
        g=ensure(net.node('OUT'))
        pts=points(g)
        saved=hou.Geometry()
        saved.loadFromFile(str(cache/f'{f:05d}.bgeo.sc'))
        assert saved.intrinsicValue('primitivecount')==g.intrinsicValue('primitivecount')
        ref=np.load(cache/f'{f:05d}.npy')
        delta=np.max(np.abs(pts-ref),axis=0)
        raw=np.max(np.abs(points(saved)-ref),axis=0)
        if np.any(delta) or np.any(raw):print('MAX',f,delta,raw)
        assert raw.max()==0 and delta.max()<1e-5
        counts.append(len(pts))
        assert (OUT/'refs'/shot/f'{f:05d}-original.png').samefile(camera.evalParm('vm_background'))
    hou.setFrame(meta['hero'])
    original=points(ensure(net.node('OUT')))
    active=int(ensure(net.node('VIEW')).intrinsicValue('pointcount'))
    assert 0<active<=len(original)
    for i,(name,_,_) in enumerate(LAYERS[shot]):
        # Exercise each switch at its peak. Late streams can be off in the hero frame.
        frame=4251 if shot=='vortex' and i==4 else 5645 if shot=='lens' and i>=2 else meta['hero']
        hou.setFrame(frame)
        parm=handle.parm('pass%d'%i)
        assert parm.eval()
        before=points(ensure(net.node(name)))
        assert before[:,7].max()>.0001,(name,frame)
        parm.set(0)
        assert points(ensure(net.node(name)))[:,7].max()==0.,name
        parm.set(1)
    hou.setFrame(meta['hero'])
    assert np.array_equal(points(ensure(net.node('OUT'))),original)
    ctrl=handle.parm('brightness')
    ctrl.set(0.)
    assert points(ensure(net.node('OUT')))[:,7].max()==0.
    print('VERIFIED',file.name,len(LAYERS[shot]),counts,'visible',active,flush=True)
    return dict(points=counts,hero=meta['hero'],visible=active,sha256=signature(file),streams=len(LAYERS[shot]))
if __name__=='__main__':
    (OUT/'setup'/'hips.json').write_text(json.dumps({s:verify(s,m) for s,m in SHOTS.items()},indent=2))
