"""Check every 16-bit frame and survey the final movie, including edit boundaries."""
from pathlib import Path
import csv,hashlib,json,argparse
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from mux import OUT,probe,ALL,MUSIC,REELS
from subprocess import run,check_output
QC=OUT/'qc'
cv2.setNumThreads(1)
def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def read(path):
    data=path.read_bytes()
    assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[24]==16,(path,'wrong PNG depth')
    img=cv2.imdecode(np.frombuffer(data,np.uint8),cv2.IMREAD_UNCHANGED)
    assert img is not None and img.shape[:2]==(1080,1920) and img.dtype==np.uint16,path
    alpha=img.shape[2]==4
    x=cv2.resize(img,(160,90),interpolation=cv2.INTER_AREA).astype(np.float32)/65535.
    frame=x[:,:,:3]
    if alpha:frame=frame*x[:,:,3:]
    return dict(file=path.name,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),alpha=alpha,
        coverage=round(float(x[:,:,3].mean()),6) if alpha else 1.,
        average=round(float(frame.mean()),6),peak=round(float(frame.max()),6))

def plates(shot):
    info=json.loads((QC/(shot+'-source.json')).read_text())
    path=OUT/'plates'/shot
    settings=json.loads((path/'settings.json').read_text())
    assert settings['sha256']==digest(OUT/'sets'/(shot+'.blend')),shot
    f0,n=info['globalFirst'],info['frames']
    assert settings['first']==f0 and settings['frames']==n and settings['scale']==100
    files=[path/f'{i:05d}.png' for i in range(f0,f0+n)]
    assert set(path.glob('*.png'))==set(files),(shot,'missing/extra frames',list(set(files)-set(path.glob('*.png')))[:4])
    with ThreadPoolExecutor(max_workers=3) as pool:rows=list(pool.map(read,files))
    alpha=shot in ('title','inspection')
    assert all(x['alpha']==alpha for x in rows)
    blank=[x['file'] for x in rows if x['peak']<.005]
    assert not blank or alpha,(shot,blank)
    # Last few alpha frames can be empty when the camera is in the opening.
    stats=dict(first=f0,last=f0+n-1,count=n,bytes=sum(r['bytes'] for r in rows),
        samples=settings['samples'],setSHA256=settings['sha256'],
        separateImages=len(set(r['sha256'] for r in rows)),fullyTransparent=[r['file'] for r in rows if r['coverage']==0],
        dark=blank,minBrightness=min(r['average'] for r in rows),maxBrightness=max(r['average'] for r in rows))
    print('QC',shot,json.dumps(stats),flush=True)
    (QC/(shot+'-plates.json')).write_text(json.dumps(stats,indent=2))
    # Some review movies have the same name as their base layer. Never let
    # motion measurements overwrite the per-frame plate checksums.
    with (QC/(shot+'-plates.csv')).open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)

def soundtrack(path,n):
    """Compare decoded AAC against the song near every reel boundary."""
    recipe=REELS/(path.stem+'.ffconcat')
    if not recipe.exists():return None
    files=[line.split("'")[1] for line in recipe.read_text().splitlines() if line.startswith('file ')]
    start=int(files[0].split('-')[0])
    def pcm(file):
        raw=check_output(['ffmpeg','-v','error','-xerror','-nostdin','-i',str(file),
            '-map','0:a:0','-ac','1','-ar','48000','-f','f32le','pipe:1'])
        return np.frombuffer(raw,dtype='<f4')
    source=pcm(MUSIC)[start*1600:(start+n)*1600]
    result=pcm(path)
    assert len(result)>=n*1600-48
    # Search a little over three frames on each side. Include the first and
    # last audible seconds so an accumulated clock error cannot hide at EOF.
    radius=5200
    length=min(len(source),len(result))
    if length<48000:return None
    window=32000
    points={radius,length-window-radius}
    points.update((f-start)*1600-window//2 for f,l in ALL if start<f<start+n)
    checks=[]
    for i in sorted(points):
        if not radius<=i<=length-window-radius:continue
        original=source[i:i+window]
        if np.linalg.norm(original)<.05:continue
        signal=result[i-radius:i+window+radius]
        correlation=cv2.matchTemplate(signal[None,:],original[None,:],cv2.TM_CCORR_NORMED)[0]
        peak=int(np.argmax(correlation))
        checks.append(dict(second=round(start/30+(i+window*.5)/48000,4),
            lagSamples=peak-radius,correlation=round(float(correlation[peak]),6)))
    assert checks and max(abs(c['lagSamples']) for c in checks)<=1 and min(c['correlation'] for c in checks)>.96,checks
    print('SYNC',len(checks),'worst offset',max(abs(c['lagSamples']) for c in checks),
          'samples, minimum correlation',min(c['correlation'] for c in checks),flush=True)
    return checks

def video_report(path):
    v=probe(path)
    video=v['video']
    n=int(video['nb_frames'])
    assert video['codec_name']=='h264' and video['width']==1920 and video['height']==1080
    assert video['avg_frame_rate']=='30/1' and video['pix_fmt']=='yuv420p',video['avg_frame_rate']
    assert all(video[k]=='bt709' for k in ('color_space','color_transfer','color_primaries'))
    assert v['audio']['codec_name']=='aac' and v['audio']['sample_rate']=='48000'
    assert abs(float(v['audio']['duration'])-n/30)<.002
    # Ensure 30 fps sampling survives remuxing. The decoder will also reject
    # bad slices, not just a short file with a correct header.
    pts=check_output(['ffprobe','-v','error','-select_streams','v','-show_entries','packet=pts_time','-of','csv=p=0',str(path)]).decode().splitlines()
    times=np.array(sorted(float(r.split(',')[0]) for r in pts))
    max_drift=float(abs(times-np.arange(n)/30).max())
    assert len(times)==n and max_drift<.0001,max_drift
    checks=soundtrack(path,n)
    if checks is None:
        run(['ffmpeg','-v','error','-xerror','-nostdin','-i',str(path),'-map','0:a','-f','null','-'],check=True)
    cap=cv2.VideoCapture(str(path))
    metrics=[]
    prev=None
    for i in range(n):
        ok,im=cap.read()
        assert ok and im.shape==(1080,1920,3),i
        thumb=cv2.resize(im,(192,108),interpolation=cv2.INTER_AREA)
        luma=cv2.cvtColor(thumb,cv2.COLOR_BGR2GRAY)
        diff=0. if prev is None else float(np.mean(cv2.absdiff(thumb,prev)))
        metrics.append((i,round(i/30,5),round(float(luma.mean()),3),int(luma.max()),round(diff,3)))
        prev=thumb
    assert not cap.read()[0]
    cap.release()
    with (QC/(path.stem+'.csv')).open('w',newline='') as file:
        w=csv.writer(file)
        w.writerow(['frame','seconds','mean_Y','peak_Y','frame_MAD'])
        w.writerows(metrics)
    stats=dict(frames=n,maxClockError=max_drift,videoSeconds=float(video['duration']),audioSeconds=float(v['audio']['duration']),sync=checks,
        video=dict(codec=video['codec_name'],width=video['width'],height=video['height'],rate=video['avg_frame_rate'],color=video['color_space']),
        audio=dict(codec=v['audio']['codec_name'],sampleRate=int(v['audio']['sample_rate']),channels=v['audio']['channels']),
        dark=[x[0] for x in metrics if x[3]<5],still=[x[0] for x in metrics[1:] if x[-1]<.01],sha256=digest(path))
    (QC/(path.stem+'.json')).write_text(json.dumps(stats,indent=2))
    print('VIDEO',path.name,n,'drift',max_drift,'black',len(stats['dark']),'held',len(stats['still']),flush=True)
    return stats

def totals():
    data=json.loads((QC/'validation.json').read_text())
    shots={v['shot']:v for v in data if v['shot']!='city'}
    summary={k:json.loads((QC/(k+'-plates.json')).read_text()) for k in shots}
    total=sum(s['count'] for s in summary.values())
    unique=len({i for s in summary.values() for i in range(s['first'],s['last']+1)})
    assert total==4277 and unique==4254
    v=video_report(OUT/'Rainbow_Factory_Cycles_1080p30.mp4')
    assert v['frames']==6998
    report=dict(plates=total,unique=unique,overlap=total-unique,frameRate=30,seconds=unique/30,
        bytes=sum(s['bytes'] for s in summary.values()),movie=v,sets=summary)
    (QC/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print('DELIVERY',report['unique'],report['seconds'],report['bytes'],flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('shots',nargs='*')
    parser.add_argument('--movie')
    parser.add_argument('--final',action='store_true')
    a=parser.parse_args()
    for shot in a.shots:plates(shot)
    if a.movie:video_report(OUT/a.movie)
    if a.final:totals()
