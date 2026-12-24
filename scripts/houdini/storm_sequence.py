"""Bake real Axiom + Advected_eddies, without touching the lookdev caches or launching Blender."""
import hashlib
import json
import msvcrt
import shutil
import time
from under_ring import hou, OUT, NET, checked

dest = OUT.parent / 'storm'
folder = dest / 'color'
folder.mkdir(parents=True, exist_ok=True)
hip = OUT / 'sets/RF_Storm_Raw.hip'
lock = (dest/'bake.lock').open('a+b')
msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
first, last = 4058, 4268

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def save_json(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, indent=2))
    tmp.replace(path)

def output(f):
    return folder / f'color_{f:05d}.vdb'

config = dict(hip=digest(hip), hatch=digest(OUT/'setup/hatch.abc'), first=first, last=last)
state = dest / 'bake.json'
data = json.loads(state.read_text()) if state.exists() else dict(config=config, frames={})
if config != data['config']:
    raise RuntimeError('Axiom inputs changed. Keep different solves in separate folders.')
frames = data['frames']
def valid(f):
    p = output(f)
    return str(f) in frames and p.exists() and p.stat().st_size == frames[str(f)]['bytes']

todo = [f for f in range(first, last+1) if not valid(f)]
if todo:
    hou.hipFile.load(str(hip), suppress_save_prompt=True, ignore_load_warnings=True)
    hou.setFrame(first)
    net = hou.node(NET)
    solver = net.node('Carry_emitted_Cd')
    gate = net.node('Live_or_raw')
    wr = net.node('Advected_eddies')
    gate.parm('input').set(0)
    assert gate.inputs()[0] == solver and wr.inputs()[:2] == (gate,gate)
    assert solver.evalParm('startFrame') == first and hou.fps() == 30
    abc = net.node('Shutters_and_vessel')
    assert (OUT/'setup/hatch.abc').samefile(abc.evalParm('fileName'))
    assert len(checked(abc).prims()) > 0
    print('Axiom -> Advected_eddies',hou.fps(),first,max(todo),flush=True)
    t0 = time.monotonic()
    # Axiom is stateful. Always replay the prefix, skipping only disk writes
    # and the downstream wrangle when a cache was already finalized.
    for f in range(first, max(todo)+1):
        if shutil.disk_usage(folder).free < 8*1024**3:
            raise RuntimeError('Insufficient free space on cache drive')
        hou.setFrame(f)
        checked(solver)
        if f not in todo:
            if f % 10 == 0: print('Replay',f,flush=True)
            continue
        g = checked(wr)
        counts = {p.attribValue('name'):p.activeVoxelCount() for p in g.prims()}
        if set(counts) != {'density','Cd','temperature'} or (4074 <= f <= 4248 and not min(counts.values())):
            raise RuntimeError((f,counts,solver.warnings(),wr.warnings()))
        p = output(f)
        tmp = p.with_suffix('.part.vdb')
        g.saveToFile(str(tmp))
        tmp.replace(p)
        frames[str(f)] = dict(voxels=counts, bytes=p.stat().st_size)
        save_json(state, data)
        print('CACHE', f, counts['density'], p.stat().st_size, round(time.monotonic()-t0,1), solver.warnings(), flush=True)
assert all(valid(f) for f in range(first, last+1))
print('Complete', len(frames), 'frames. Cache only.',flush=True)
