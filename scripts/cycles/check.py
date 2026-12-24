"""Verify saved optics and indexed geometry against the captured Three.js passes."""
import sys,bpy,json,numpy as np
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import OUT,load,pose,br,film
from render import check

def instance_error(s,data):
    maxerr=0.
    tested=0
    stamps=0
    for obj in s.objects:
        if not obj.get('Active instances'):continue
        row=data['objects'][str(obj['Three.js id'])]
        if not row.get('instances'):continue
        g=data['geometry'][str(row['geometry'])]
        count=obj['Active instances']
        states=br.samples(row['instances']['track'])
        v=br.floats(g['positions'][0]['value'],3)
        for index in sorted(set([0,1,len(states)//2,len(states)-1])):
            f,state=states[index]
            s.frame_set(f)
            deps=bpy.context.evaluated_depsgraph_get()
            actual=obj.evaluated_get(deps).data
            coords=np.empty((len(actual.vertices),3),np.float32)
            actual.vertices.foreach_get('co',coords.ravel())
            assert len(coords)==len(v)*count
            mat=br.instance_matrices(state)
            sample=(v @ mat[:,:3,:3].transpose(0,2,1)+mat[:,None,:3,3]) @ br.AXIS_MATRIX.T
            error=float(np.max(abs(coords.reshape(count,len(v),3)[:len(mat)]-sample)))
            assert error<.0001,(s['Shot'],f,obj.name,error)
            maxerr=max(error,maxerr)
            tested+=len(mat)
            stamps+=1
    return dict(checkedInstances=tested,poses=stamps,maxVertexError=maxerr)

def morph_error(s,data):
    """Check each animated mesh through its visible holds, not just at keys."""
    jobs={}
    meshes=0
    for obj in s.objects:
        key=obj.get('Three.js id')
        if key is None or obj.type!='MESH' or not obj.data.shape_keys:continue
        row=data['objects'][str(key)]
        geom=data['geometry'][str(row['geometry'])]
        material=data['materials'][str(row['materials'][0])]
        if 'dyes' in material['track'][0]['value'].get('uniforms',{}):
            uv=br.floats(geom['uv'],2)
            poses={f:br.funnel_shape(uv,v['uniforms']) for f,v in br.samples(material['track'])}
        elif geom['type']=='TubeGeometry' and len(geom['ranges'])>1:
            tube=br.floats(geom['positions'][0]['value'],3).reshape(-1,11,3)
            poses={}
            for f,(_,count) in br.samples(geom['ranges']):
                v=tube.copy()
                v[count//60+1:]=tube[count//60]
                poses[f]=v.reshape(-1,3)
        elif len(geom['positions'])>1:
            poses={f:br.floats(x,3) for f,x in br.samples(geom['positions'])}
        else:continue
        meshes+=1
        visible=dict(br.samples(row['visible']))
        shown=False
        source=None
        for f in range(1,s.frame_end+1):
            shown=visible.get(f,shown)
            if f in poses:source=poses[f] @ br.AXIS_MATRIX.T
            if shown:
                assert source is not None
                jobs.setdefault(f,[]).append((obj,source))
    worst=0.
    total=0
    for f,entries in sorted(jobs.items()):
        s.frame_set(f)
        deps=bpy.context.evaluated_depsgraph_get()
        for obj,expected in entries:
            mesh=obj.evaluated_get(deps).data
            actual=np.empty((len(mesh.vertices),3),np.float32)
            mesh.vertices.foreach_get('co',actual.ravel())
            error=float(np.max(abs(actual-expected)))
            assert error<.0001,(s['Shot'],s['Global first']+f-1,obj.name,error)
            worst=max(worst,error)
            total+=1
    return dict(deformingMeshes=meshes,checkedPoses=total,maxMorphError=worst)

def main(shot):
    pack=OUT/'sets'/(shot+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(pack),use_scripts=False,load_ui=False)
    s=bpy.context.scene
    data=load(shot)
    pose(data)
    stats=dict(shot=shot,globalFirst=s['Global first'],frames=s.frame_end)
    assert s['Shot']==shot and s.render.engine=='CYCLES'
    files=[im for im in bpy.data.images if im.type=='IMAGE' and im.users and im.source=='FILE']
    missing=[im.name for im in files if not im.packed_file]
    assert not missing,missing
    assert not len(bpy.data.libraries)
    stats.update(images=len(files),size=pack.stat().st_size)
    stats['camera']=check(s,data)
    stats.update(instance_error(s,data))
    stats.update(morph_error(s,data))
    print('SET',json.dumps(stats),flush=True)
    return stats

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    dest=OUT/'qc'
    dest.mkdir(exist_ok=True)
    shots=args or list(film.picks.keys())
    results=[]
    for shot in shots:
        results.append(main(shot))
        (dest/(shot+'-source.json')).write_text(json.dumps(results[-1],indent=2))
    if not args:
        (dest/'validation.json').write_text(json.dumps(results,indent=2))
