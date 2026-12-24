"""Preflight saved animation files or explicitly render selected 16-bit plates."""
import sys
import time
import argparse
import json
import math
import msvcrt
import shutil
import struct
import zlib
from pathlib import Path
import bpy
import numpy as np

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from storm_scene import (ROOT, SOURCE, BLEND, WHITE, DYE, GROUP, GLINT, HERO, FIRST, LAST,
                         FIRST_WHITE, FIRST_DYE, WHITE_DIR, white_frame, fingerprint, digest)
from prepare_revisions import CUTS, SETS, capture
import reservoir_beams
import discharge
import rod_entry
from build import pose,br

TRANSPARENT={'title','inspection'}
# A blank F4210 passed PNG validation at 58 KB. Even the darkest 16-bit
# reactor plates are over 10 MB. Keep the size guard local to this shot.
STORM_MIN_BYTES=512*1024

def storm_plate(path):
    return path.is_file() and path.stat().st_size>=STORM_MIN_BYTES and frame_ok(path,False)

def optix():
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'OPTIX'
    pref.refresh_devices()
    for device in pref.devices:
        device.use = device.type=='OPTIX'
    devices=[d.name for d in pref.devices if d.use]
    if not devices: raise RuntimeError('OptiX device unavailable')
    print('GPU',devices,flush=True)

def frame_ok(path,alpha):
    if not path.is_file(): return False
    with path.open('rb') as src:
        if src.read(8)!=b'\x89PNG\r\n\x1a\n':return False
        first=True
        data=False
        while True:
            header=src.read(8)
            if len(header)!=8: return False
            size,kind=struct.unpack('>I4s',header)
            if size>64*1024**2:return False
            payload=src.read(size)
            if len(payload)!=size or src.read(4)!=struct.pack('>I',zlib.crc32(kind+payload)):return False
            if first and (kind!=b'IHDR' or payload[:10]!=struct.pack('>IIBB',1920,1080,16,6 if alpha else 2)):return False
            first=False
            if kind==b'IDAT' and size:data=True
            if kind==b'IEND':return data and size==0 and not src.read(1)

def check_camera(s,row):
    cam=s.camera
    actual=np.asarray(cam.matrix_world)
    expected=np.asarray(br.quaternion(row['quaternion']).to_matrix())
    errors=[np.linalg.norm(actual[:3,3]-br.AXIS_MATRIX@row['position']),
            np.max(np.abs(actual[:3,:3]-br.AXIS_MATRIX@expected)),
            abs(math.degrees(cam.data.angle_y)-row['fov']),
            np.max(np.abs(1.-np.array([cam.data.clip_start,cam.data.clip_end])/row['clip']))]
    assert np.all(np.array(errors)<[.0005,.00003,.0001,.00001]),(s.name,row['frame'],errors)
    return errors

def cache_status():
    manifest=ROOT/'bake.json'
    baked=json.loads(manifest.read_text())['frames'] if manifest.exists() else {}
    available=set()
    for f in range(FIRST_DYE,LAST+1):
        p=ROOT/'color'/f'color_{f:05d}.vdb'
        if str(f) in baked and p.is_file() and p.stat().st_size==baked[str(f)]['bytes']:
            available.add(f)
    return available

def volume(s,name,f,path,fields):
    dg=bpy.context.evaluated_depsgraph_get()
    obj=s.objects[name].evaluated_get(dg)
    if path is None:
        assert obj.hide_render and obj.hide_viewport,(f,name)
        return
    assert not (obj.hide_render or obj.hide_viewport),(f,name)
    g=obj.data.grids
    g.load()
    assert not g.error_message and fields<=set(g.keys()),(f,name,g.error_message,g.keys())
    assert Path(bpy.path.abspath(g.frame_filepath)).samefile(path),(f,name,g.frame_filepath,path)
    assert g.frame==int(path.stem[-5:]),(f,g.frame,path)

def verify_fx(s,f,ref,available):
    count=ref['meshVertices'][str(f)]
    lines=[o for o in bpy.data.collections[GROUP].objects if not o.hide_render]
    assert len(lines)==int(bool(count)),(f,count,[o.name for o in lines])
    if count:
        line=lines[0]
        assert not line.hide_viewport and line['Song frame']==f and len(line.data.vertices)==count
        assert len(line.data.color_attributes['Spectrum'].data)==count
    w=WHITE_DIR/f'smoke_{white_frame(f):05d}.vdb' if f>=FIRST_WHITE else None
    volume(s,WHITE,f,w,{'density'})
    if f<FIRST_DYE: volume(s,DYE,f,None,set())
    elif f in available or (f==HERO and (ROOT/'color/color_04138.vdb').exists()):
        volume(s,DYE,f,ROOT/'color'/f'color_{f:05d}.vdb',{'Cd','temperature','density'})
    if f==HERO:
        for name in [WHITE,DYE,GLINT]:
            mat=(lines[0] if name==GLINT else s.objects[name]).active_material
            assert fingerprint(mat)==ref['materials'][name],(name,'Material differs from source')
    if f==LAST:
        for name in [WHITE,DYE]:
            p=s.objects[name].active_material.node_tree.nodes['Principled Volume']
            for socket in ['Density','Emission Strength']:
                gain=p.inputs[socket].links[0].from_node
                assert any(i.enabled and not i.is_linked and i.default_value==0 for i in gain.inputs)

def open_job(key):
    is_storm=key=='storm'
    if key=='discharge':
        path,start,end=discharge.BLEND,discharge.FIRST,discharge.LAST
    elif is_storm:
        path,start,end=BLEND,FIRST,LAST
    else:
        path=SETS/(key+'.blend')
        start,end=CUTS[key]
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    optix()
    r=s.render
    assert r.engine=='CYCLES' and s.cycles.device=='GPU'
    assert (r.fps,r.fps_base,r.resolution_x,r.resolution_y,r.resolution_percentage)==(30,1,1920,1080,100)
    assert r.image_settings.file_format=='PNG' and r.image_settings.color_depth=='16'
    assert r.image_settings.color_mode==('RGBA' if key in TRANSPARENT else 'RGB')
    offset=s['Global first']-1
    assert not s.use_preview_range and (s.frame_start,s.frame_end,s.frame_step)==(start-offset,end-offset,1)
    assert not r.use_border and s.camera and s['Shot']==('reactor' if key in ('storm','discharge') else key)
    if key=='discharge':
        discharge.check_setup(s)
        assert s['Source SHA256']==json.loads((ROOT/'frames/reactor/job.json').read_text())['sha256']
    if is_storm:
        assert s.get('Hatch synced') and sum(o.name.startswith('Port |') for o in s.objects)==5
        assert not any(o.active_material and o.active_material.name.startswith('Reactor | silk vortex') for o in s.objects)
        assert not s.cycles.use_denoising and all(n.mute for n in s.compositing_node_group.nodes if n.type=='DENOISE')
        # Clip=0 bypasses deactivation of low-valued voxels during NanoVDB
        # conversion. With advected vector Cd this can lose whole smoke plumes.
        # Apply at queue time to keep the .blend hash and artist's look intact.
        s.objects[DYE].data.render.clipping=0.
        s.cycles.use_adaptive_sampling=True
        s.cycles.samples=192
        s.cycles.adaptive_min_samples=80
        s.cycles.adaptive_threshold=.035
        print('STORM PROFILE samples 80-192, noise 0.035, dye clipping 0',flush=True)
    return s,path,offset,start,end

def checked_storm_job(sha):
    # Only a completed, full render preflight writes job.json. Reuse its
    # camera audit when the project and the inputs it checked are unchanged.
    meta=ROOT/'frames/storm/job.json'
    if not meta.is_file(): return None
    old=json.loads(meta.read_text())
    if (old.get('sha256')!=sha or old.get('missingColor')!=[] or
        (old.get('first'),old.get('last'),old.get('frames'))!=(FIRST,LAST,LAST-FIRST+1)
        or len(old.get('maxCameraError',[]))!=4): return None
    inputs=[ROOT/'capture/reactor.json.gz',ROOT/'scene.json',ROOT/'bake.json']
    inputs.extend(ROOT/'color'/f'color_{f:05d}.vdb' for f in range(FIRST_DYE,LAST+1))
    inputs.extend(WHITE_DIR/f'smoke_{white_frame(f):05d}.vdb' for f in range(FIRST_WHITE,LAST+1))
    checked=old.get('checkedAtNs',meta.stat().st_mtime_ns)
    if any(not p.is_file() or p.stat().st_mtime_ns>checked for p in inputs): return None
    return old['maxCameraError'],checked

def run(key,args):
    pickup=key=='ignition'
    if pickup:key='storm'
    s,path,offset,start,end=open_job(key)
    if pickup:
        start,end=rod_entry.FIRST,rod_entry.LAST
        rod_entry.install(s)
    ref=available=None
    if key=='storm':
        ref=json.loads((ROOT/'scene.json').read_text())
        assert s['Source SHA256']==ref['source']==digest(ROOT/'source_04138.blend')
        available=cache_status()
        missing=sorted(set(range(FIRST_DYE,LAST+1))-available)
        if missing and not args.partial:
            raise RuntimeError(f'Waiting for {len(missing)} color files. First missing frame {missing[0]}. Run Check or Bake first.')
    data=capture(s['Shot'])
    pose(data)
    rows=data['frames']
    del data
    errors=np.zeros(4)
    print('CHECK',key,start,end,flush=True)
    sha=digest(path)
    previous=checked_storm_job(sha) if key=='storm' and args.render else None
    order=list(range(start,end+1))
    if pickup:
        result_key='ignition'
        sha+=':'+digest(Path(rod_entry.__file__))
    else:result_key=key
    if previous:
        errors=np.asarray(previous[0])
        order=[]
        print('RESUME storm: full preflight retained, validating pending frames on demand',flush=True)
    if key=='storm' and args.partial and not pickup:
        # A not-yet-baked adjacent path can leave a stale RNA error string.
        # Check the saved look before advancing into the unbaked region.
        order.remove(HERO)
        order.insert(0,HERO)
    for index,f in enumerate(order,1):
        if key=='storm' and (index==1 or index%10==0 or index==len(order)):
            print(f'CHECK VDB {index}/{len(order)}   song frame {f}   preflight only',flush=True)
        s.frame_set(f-offset)
        row=rows[f-offset-1]
        assert abs(row['time']*30-f)<1.e-5
        errors=np.maximum(errors,check_camera(s,row))
        if s['Shot']=='reactor':reservoir_beams.check(s,f)
        if key=='discharge':discharge.check_frame(s,f)
        if key=='storm':verify_fx(s,f,ref,available)
    result=dict(first=start,last=end,frames=end-start+1,sha256=sha,samples=s.cycles.samples,
                maxCameraError=errors.tolist(),missingColor=missing if key=='storm' else [])
    if key=='storm':
        result['checkedAtNs']=previous[1] if previous else time.time_ns()
        result.update(dyeClipping=s.objects[DYE].data.render.clipping,
                      adaptiveMinSamples=s.cycles.adaptive_min_samples,
                      adaptiveThreshold=s.cycles.adaptive_threshold)
    print('CHECKED',key,result['frames'],'frames, missing color',len(result['missingColor']),flush=True)
    if args.render:
        dst=ROOT/'frames'/result_key
        dst.mkdir(parents=True,exist_ok=True)
        meta=dst/'job.json'
        if meta.exists() and json.loads(meta.read_text())['sha256']!=result['sha256']:
            raise RuntimeError('Project changed since the last output. Move the old frames folder before starting a different take.')
        if key=='storm' and meta.exists() and not pickup:
            old=json.loads(meta.read_text())
            retained=old.get('retained768',[])
            if old['samples']==768:
                retained=list(range(start,end+1))
            result['retained768']=[f for f in retained if storm_plate(dst/f'{f:05d}.png')]
        meta.write_text(json.dumps(result,indent=2))
        if pickup:
            (ROOT/'logs/ignition-check.json').write_text(json.dumps(result,indent=2))
        for f in range(start,end+1):
            dest=dst/f'{f:05d}.png'
            if (storm_plate(dest) if key=='storm' else frame_ok(dest,key in TRANSPARENT)): continue
            if shutil.disk_usage(dst).free<5*1024**3:raise RuntimeError('Low disk space')
            tmp=dest.with_suffix('.part.png')
            s.frame_set(f-offset)
            if previous:
                row=rows[f-offset-1]
                assert abs(row['time']*30-f)<1.e-5
                check_camera(s,row)
                reservoir_beams.check(s,f)
                verify_fx(s,f,ref,available)
            s.render.filepath=str(tmp)
            s.render.use_overwrite=True
            t=time.monotonic()
            print('START',result_key,f,flush=True)
            for attempt in range(2 if key=='storm' else 1):
                if 'FINISHED' not in bpy.ops.render.render(write_still=True) or not frame_ok(tmp,key in TRANSPARENT):
                    raise RuntimeError(f'Invalid plate {tmp}')
                if key!='storm' or tmp.stat().st_size>=STORM_MIN_BYTES: break
                print('RETRY storm',f,'unexpectedly small plate',tmp.stat().st_size,flush=True)
            else:
                raise RuntimeError(f'Possible blank storm plate {tmp}')
            for attempt in range(10):
                try:tmp.replace(dest);break
                except PermissionError:
                    if attempt==9:raise
                    time.sleep(.15*(attempt+1))
            print('DONE',result_key,f,round(time.monotonic()-t,1),flush=True)
    return result

def main():
    p=argparse.ArgumentParser()
    mode=p.add_mutually_exclusive_group(required=True)
    mode.add_argument('--render',action='store_true')
    mode.add_argument('--check',action='store_true')
    p.add_argument('--partial',action='store_true',help='Allow validation while color caches are still being baked')
    p.add_argument('job',choices=['all','revisions','storm','discharge','ignition',*CUTS])
    args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    if args.partial and not args.check: p.error('Partial checks cannot render')
    if args.render:
        lock=(ROOT/'render.lock').open('a+b')
        msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
    revisions=list(CUTS)
    if discharge.BLEND.exists():revisions.insert(revisions.index('reactor')+1,'discharge')
    keys=[*revisions,'storm'] if args.job=='all' else revisions if args.job=='revisions' else [args.job]
    print('QUEUE', ' -> '.join(keys), flush=True)
    report={}
    for key in keys:
        report[key]=run(key,args)
        (ROOT/'logs'/f'{key}-check.json').write_text(json.dumps(report[key],indent=2))
    print('FINISHED',args.job, sum(info['frames'] for info in report.values()),'frames',
          'rendered or resumed' if args.render else 'checked without rendering',flush=True)

if __name__=='__main__':main()
