"""Validate the saved cameras against Three.js, including subframe samples."""
import json
import math
import sys
from pathlib import Path
import bpy
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
from take import SHOTS, OUT, br


def check(folder, shot):
    start, end, _ = SHOTS[shot]
    path = folder / f'{shot}_{start}_{end}.blend'
    data = json.loads((folder/('reactor_capture.json' if shot=='reactor' else shot+'.json')).read_text('utf8'))
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    scene = bpy.context.scene
    cam = scene.camera
    assert scene.render.fps == data['fps'] == 30
    assert (scene.render.resolution_x,scene.render.resolution_y) == (1920,1080)
    assert cam.data.sensor_fit=='VERTICAL' and cam.data.shift_x==cam.data.shift_y==0
    assert [f['frame'] for f in data['frames'] if float(f['frame']).is_integer()] == list(range(1,scene.frame_end+1))
    errors = []
    for pose in data['frames']:
        frame = pose['frame']
        assert abs(frame-1-(pose['time']-start)*30)<1e-5
        scene.frame_set(int(frame),subframe=frame-int(frame))
        rotation = np.asarray(br.quaternion(pose['quaternion']).to_matrix())
        axis = np.eye(3) if shot=='compute' else br.AXIS_MATRIX
        actual = np.asarray(cam.matrix_world)
        errors.append([np.linalg.norm(actual[:3,3]-axis@pose['position']),
                       np.max(np.abs(actual[:3,:3]-axis@rotation)),
                       abs(math.degrees(cam.data.angle_y)-pose['fov']),
                       np.max(np.abs(np.array([cam.data.clip_start,cam.data.clip_end])-pose['clip']))])
    maximum = np.max(errors,axis=0)
    report = dict(frames=scene.frame_end, samples=len(errors), max_position=maximum[0],
                  max_rotation_matrix=maximum[1], max_fov_degrees=maximum[2], max_clip=maximum[3])
    print('CHECK CAMERA', shot, report, flush=True)
    assert (maximum < [1e-4,1e-5,1e-4,1e-5]).all(), (shot,maximum)
    return report


folder = OUT/'5evmat' if '--evmat' in sys.argv else OUT/'surface' if '--surface' in sys.argv else OUT
results = {shot:check(folder,shot) for shot in SHOTS}
(folder/'camera_check.json').write_text(json.dumps(results,indent=2))
