"""Cache the two synchronized solves in the same grid for the Cycles edit."""
import sys
import time
import hou
from under_ring import OUT, NET, checked

hou.hipFile.load(str(OUT/'sets/RF_Axiom_Even.hip'),suppress_save_prompt=True)
net=hou.node(NET)
net.node('Axiom_cache').parm('file').set('$HIP/../vdb/axiom_master/white_$F5.vdb')
net.node('Inward_Pyro').parm('file').set('$HIP/../vdb/master_core/under_$F5.vdb')
net.node('Cached_threads').parm('input').set(0)
mix=net.node('Include_draw')
mix.parm('input').set(1)
dest=OUT/'vdb/master_mix'
dest.mkdir(exist_ok=True)
clock=time.monotonic()
for f in range(4065,4248):
    target=dest/f'smoke_{f:05d}.vdb'
    if target.is_file():continue
    for fn in (f'axiom_master/white_{f:05d}.vdb',f'master_core/under_{f:05d}.vdb'):
        for _ in range(600):
            if (OUT/'vdb'/fn).exists():break
            time.sleep(1)
        else:sys.exit(f'Waiting on {fn}')
    hou.setFrame(f)
    g=checked(mix)
    assert len(g.prims())==1 and g.prim(0).attribValue('name')=='density'
    tmp=target.with_suffix('.part.vdb')
    g.saveToFile(str(tmp))
    tmp.replace(target)
    print(f,round(time.monotonic()-clock,1),g.prim(0).activeVoxelCount(),target.stat().st_size,flush=True)
hou.playbar.setPlaybackRange(4065,4247)
hou.setFrame(4138)
for note in net.parent().stickyNotes():
    note.setText('4065 - 4247  |  CAM_REACTOR  |  White smoke\nInclude_draw: 0 = Axiom, 1 = Axiom with inward flow')
hou.hipFile.save(str(OUT/'sets/RF_Axiom_Master.hip'))
