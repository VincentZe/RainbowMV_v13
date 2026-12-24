"""Render resumable plates on the edit's zero-based frame clock."""
from pathlib import Path
import argparse,bpy,sys,time,json,hashlib,shutil,math
import numpy as np
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from build import OUT,load,film,br,pose

def check(s,data):
    cam=s.camera
    assert s.render.fps==data['fps']==30 and s.render.fps_base==1
    assert (s.render.resolution_x,s.render.resolution_y)==(1920,1080)
    assert cam.data.sensor_fit=='VERTICAL' and cam.data.shift_x==cam.data.shift_y==0
    assert len(data['frames'])==data['count']==s.frame_end
    errors=[]
    for index,row in enumerate(data['frames']):
        assert row['frame']==index+1
        assert abs((s['Global first']+index)-row['time']*30)<1.e-5
        s.frame_set(index+1)
        rot=np.asarray(br.quaternion(row['quaternion']).to_matrix())
        actual=np.asarray(cam.matrix_world)
        errors.append([np.linalg.norm(actual[:3,3]-br.AXIS_MATRIX@row['position']),
                       np.max(np.abs(actual[:3,:3]-br.AXIS_MATRIX@rot)),
                       abs(math.degrees(cam.data.angle_y)-row['fov']),
                       np.max(np.abs(1.-np.array([cam.data.clip_start,cam.data.clip_end])/row['clip']))])
    maxima=np.max(errors,axis=0)
    print('CAMERA',data['shot'],len(errors),maxima,flush=True)
    assert np.all(maxima<[.0005,.00003,.0001,.00001]),maxima
    return dict(zip(['location','rotation','verticalFov','clipRelative'],maxima.tolist()))

def run(shot,args):
    path=OUT/'sets'/(shot+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    assert s['Shot']==shot
    f0=s['Global first']
    proof=args.job=='proof'
    if args.job in ('check','plates'):
        data=load(shot)
        pose(data)
        maxima=check(s,data)
        del data
        reports=OUT/'qc'
        reports.mkdir(exist_ok=True)
        (reports/(shot+'-camera.json')).write_text(json.dumps({'shot':shot,'first':f0,'count':s.frame_end,'maxError':maxima},indent=2))
        if args.job=='check':return
    n=args.samples or (12 if proof else 144)
    percent=args.scale or (30 if proof else 100)
    film.setup(s,n,percent)
    if args.cpu:
        s.cycles.device='CPU'
        s.cycles.denoising_use_gpu=False
        s.render.threads_mode='FIXED'
        s.render.threads=8
    if args.times:
        frames=[round(30*float(t)) for t in args.times.split(',')]
    elif proof:
        frames=sorted(set(min(f0+s.frame_end-1,max(f0,round(30*t))) for t in film.picks[shot]))
    else:
        frames=list(range(f0,f0+s.frame_end))
    out=OUT/(args.folder or args.job)/shot
    out.mkdir(exist_ok=True,parents=True)
    if not proof:
        inf=out/'settings.json'
        with path.open('rb') as src:
            meta=dict(first=f0,frames=s.frame_end,samples=n,scale=percent,sha256=hashlib.file_digest(src,'sha256').hexdigest())
        if inf.exists() and json.loads(inf.read_text())!=meta:
            if not args.replace or args.first is not None or args.last is not None or args.times:
                raise RuntimeError('New set or sampling settings. Rerender this whole shot with --replace or choose another --folder')
        inf.write_text(json.dumps(meta,indent=2))
    for gf in frames:
        if args.first is not None and gf<args.first or args.last is not None and gf>args.last: continue
        assert f0<=gf<f0+s.frame_end,(gf,shot)
        dst=out/f'{gf:05d}.png'
        if not proof and not args.replace and dst.is_file() and dst.stat().st_size>200:continue
        if shutil.disk_usage(OUT).free<4*1024**3:raise RuntimeError('check free space')
        start=time.monotonic()
        s.frame_set(gf-f0+1)
        tmp=dst.with_suffix('.part.png')
        s.render.filepath=str(tmp)
        assert 'FINISHED' in bpy.ops.render.render(write_still=True)
        # A file watcher can hold the Windows output briefly after write_still.
        for attempt in range(10):
            try:
                tmp.replace(dst)
                break
            except PermissionError:
                if attempt==9: raise
                time.sleep(.07*(attempt+1))
        print('PLATE',shot,gf,'%.3f'%(gf/30),'%.2fs'%(time.monotonic()-start),dst.stat().st_size,flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('job',choices=['plates','proof','check'])
    p.add_argument('shots',nargs='+')
    p.add_argument('--scale',type=int)
    p.add_argument('--samples',type=int)
    p.add_argument('--times')
    p.add_argument('--first',type=int)
    p.add_argument('--last',type=int)
    p.add_argument('--folder')
    p.add_argument('--replace',action='store_true')
    p.add_argument('--cpu',action='store_true',help='Permit small proofs during a production GPU job')
    a=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    for shot in a.shots:run(shot,a)
