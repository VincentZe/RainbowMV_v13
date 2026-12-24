"""Capture evaluated reactor hardware and camera for the Houdini discharge rig."""
import json
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
from storm_scene import ROOT
from reservoir_beams import HUB,NAMES,tank_pulse


def export():
    dst=ROOT.parent/'houdini/setup'
    dst.mkdir(exist_ok=True,parents=True)
    s=bpy.context.scene
    offset=s['Global first']-1
    frames=[]
    # Blender is Z up, the original scene and Houdini are Y up.
    axis=np.array([[1,0,0],[0,0,1],[0,-1,0]],'f')
    transforms={}
    for f in range(3937,4050):
        s.frame_set(f-offset)
        for obj in s.objects:
            if obj.type=='MESH' and obj.name.startswith(('reactor/bank |','reactor/works |')):
                transforms.setdefault(obj.name,[]).append(np.array(obj.matrix_world))
        c=s.camera
        m=np.array(c.matrix_world)
        m[:3]=axis@m[:3]
        frames.append(dict(f=f,near=c.data.clip_start,far=c.data.clip_end,
            fov=np.degrees(c.data.angle_y),camera=m.T.ravel().tolist(),
            signal=[tank_pulse(i,f/30) for i in range(6)]))
    s.frame_set(3976-offset)
    meta=dict(frames=frames,hub=(axis@HUB).tolist(),
              roots=[(axis@s.objects[n].location).tolist() for n in NAMES[:6]])
    pts,faces,part_ids=[],[],[]
    motion=[]
    count=0
    for inst in bpy.context.evaluated_depsgraph_get().object_instances:
        ob=inst.object
        if not ob.name.startswith(('reactor/works |','reactor/bank |')) or ob.type!='MESH':continue
        if ob.hide_render or not ob.visible_camera:continue
        mesh=ob.data
        mat=np.array(inst.matrix_world)
        bb=np.array(ob.bound_box)@mat[:3,:3].T+mat[:3,3]
        if bb[:,2].min()>-3 or bb[:,2].max()<-19:continue
        v=np.empty((len(mesh.vertices),3),'f')
        mesh.vertices.foreach_get('co',v.ravel())
        v=(v@mat[:3,:3].T+mat[:3,3])@axis.T
        # Include the recessed contacts (r=26.68) and the wall behind them.
        ok=(v[:,1]>-19)&(v[:,1]<-3)&(v[:,0]**2+v[:,2]**2<29**2)
        if not ok.any():continue
        tri=np.empty((len(mesh.loop_triangles),3),'i')
        mesh.loop_triangles.foreach_get('vertices',tri.ravel())
        tri=tri[ok[tri].any(axis=1)]
        if not len(tri):continue
        ids,remap=np.unique(tri,return_inverse=True)
        track=np.stack(transforms[ob.name])
        # Houdini's collider is in world space at frame 3976. Express
        # translation and rotation relative to that sample in Y-up space.
        delta=track@np.linalg.inv(mat)
        travel=np.empty((len(track),4,3))
        travel[:,0]=delta[:,:3,3]@axis.T
        travel[:,1:]=(axis@delta[:,:3,:3]@axis.T-np.eye(3)).transpose(0,2,1)
        assert np.max(np.abs(travel[3976-3937]))<1e-5,ob.name
        channel=-1
        if np.max(np.abs(travel))>1e-5:
            channel=len(motion)
            motion.append(travel)
        part_ids.append(np.full(len(ids),channel,'i'))
        pts.append(v[ids])
        faces.append(remap.reshape(-1,3)[:,::-1]+count)
        count+=len(ids)
    meta['motion']=np.stack(motion,axis=1).tolist()
    (dst/'arc_rig.json').write_text(json.dumps(meta))
    print('COLLIDERS',len(pts),count,sum(map(len,faces)),'moving pieces',len(motion),flush=True)
    np.savez_compressed(dst/'arc_metal.npz',p=np.vstack(pts).astype('f'),tri=np.vstack(faces).astype('i'),
                        channel=np.concatenate(part_ids))

if __name__=='__main__':export()
