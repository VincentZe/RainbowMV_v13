"""Wave 19 plate queue. Run via the project's isolated .cmd, never the system add-on."""
from pathlib import Path
import hashlib
import json
import sys
import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from take import SHOTS, BASE, OUT, settings
import blender_match
from blender_match.addon import render_engine_final_render as engine
from lookdev_oidn import install
from render_match_720p import render

root = BASE / 'Match-W19-3d262793c'
assert Path(blender_match.__file__).resolve().is_relative_to(root)
assert Path(bpy.app.binary_path).resolve().is_relative_to(root)
revision = json.loads((root/'release.json').read_text(encoding='utf-8-sig'))['match_revision']
assert revision.startswith('3d262793c')
print('ISOLATED',revision,blender_match.__file__,bpy.app.binary_path,flush=True)

shot, first, last = sys.argv[sys.argv.index('--')+1:]
start,end,_ = SHOTS[shot]
file = OUT/f'{shot}_{start}_{end}.blend'
dest = OUT/'w19'/shot
dest.mkdir(parents=True,exist_ok=True)
samples=96
scene_hash=hashlib.sha256(file.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(file))
scene=bpy.context.scene
settings(scene,shot,samples)
scene.view_layers[0].use_pass_z=True
assert scene.frame_end==round((end-start)*30)
meta = dict(revision=revision,blend=scene_hash,start=start,end=end,fps=30,count=scene.frame_end,samples=samples)
manifest=dest/'settings.json'
if manifest.exists():
    assert json.loads(manifest.read_text())==meta,'Output settings differ. Save the previous take separately.'
else:
    manifest.write_text(json.dumps(meta,indent=2))
close=install(scene)
original=engine._write_render_pass_rect
def capture(target,frame,check):
    global depth
    if target.name=='Depth':
        values=engine._build_render_pass_flat_rect(frame,check,1)
        depth=np.asarray(values,dtype=np.float32).reshape(1080,1920)[::-1].copy()
    return original(target,frame,check)
engine._write_render_pass_rect=capture
try:
    for n in range(int(first),int(last)+1):
        assert 1<=n<=scene.frame_end
        png=dest/f'frame_{n:04}.png'
        info=dest/f'cam_{n:04}.json'
        z=dest/f'z_{n:04}.npy'
        if png.exists() and info.exists() and z.exists(): continue
        depth=None
        render(scene,n,png)
        if depth is None or not np.ptp(depth)>0:
            raise RuntimeError('Missing depth pass')
        print('DEPTH',n,np.percentile(depth,[0,10,50,90,100]),flush=True)
        np.save(z,depth)
        cam=scene.camera
        info.write_text(json.dumps(dict(frame=n,world=[list(row) for row in cam.matrix_world],fov=cam.data.angle_y,
                            clip=[cam.data.clip_start,cam.data.clip_end])))
finally:
    engine._write_render_pass_rect=original
    close()
