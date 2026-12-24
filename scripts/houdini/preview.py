"""Rebuild just the short review loops from FX frames. No reel or timeline writes."""
from pathlib import Path
from subprocess import run,check_output
import argparse,json
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]/'out/cycles/houdini'
SHOTS=json.loads((HERE/'shots.json').read_text())
ORIGINAL=ROOT.parent/'Rainbow_Factory_Cycles_1080p30.mp4'
def check_video(path,count,width):
    data=json.loads(check_output(['ffprobe','-v','error','-count_frames','-show_streams','-of','json',str(path)]))
    streams={d['codec_type']:d for d in data['streams']}
    v=streams['video']
    assert (int(v['nb_read_frames']),v['width'],v['height'],v['avg_frame_rate'])==(count,width,1080,'30/1'),v
    assert abs(float(streams['audio']['duration'])-count/30)<.003
def export(shot,root):
    meta=SHOTS[shot]
    lo,hi=meta['preview']
    first,last=meta['first'],meta['last']
    n=hi-lo+1
    assert lo<=first<=last<=hi and n<=300
    for f in range(first,last+1):
        p=ROOT/'frames'/f'{f:05d}.png'
        if not p.is_file():raise FileNotFoundError(p)
    pair=root/(shot+'.mp4')
    single=root/(shot+'-preview.mp4')
    a,b=(d.with_suffix('.part.mp4') for d in (pair,single))
    # Both sides see identical lead-in and lead-out frames. No changes outside the shot.
    graph=('[0:v]setpts=PTS-STARTPTS,split[before][plate];'
        f'[1:v]trim=end_frame={last-first+1},scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,'
        f'format=yuv420p,setpts=PTS-STARTPTS+{first-lo}/30/TB[fx];'
        f"[plate][fx]overlay=eof_action=pass:repeatlast=0:enable='between(n,{first-lo},{last-lo})',split[right][single];"
        '[before][right]hstack=inputs=2:shortest=1[ab]')
    args=['ffmpeg','-nostdin','-loglevel','error','-xerror','-y','-ss',f'{lo/30:.10f}','-t',f'{n/30:.10f}',
      '-i',str(ORIGINAL),'-framerate','30','-start_number',str(first),'-i',str(ROOT/'frames'/'%05d.png'),
      '-filter_complex_threads','4','-filter_complex',graph]
    for out,label,crf in [(a,'[ab]',12),(b,'[single]',14)]:
        args+=['-map',label,'-map','0:a:0','-c:v','libx264','-preset','veryfast','-crf',str(crf),'-threads','6',
          '-pix_fmt','yuv420p','-x264-params','keyint=15:min-keyint=5:scenecut=20','-colorspace','bt709',
          '-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:a','aac','-ar','48000',
          '-b:a','256k','-movflags','+faststart',str(out)]
    run(args,check=True)
    check_video(a,n,3840)
    check_video(b,n,1920)
    a.replace(pair)
    b.replace(single)
    print('LOOP',shot,lo,hi,pair,flush=True)
    return dict(lo=lo,hi=hi,hero=meta['hero'],first=first,last=last,v=pair.stat().st_mtime_ns//1000000)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('shots',nargs='+',choices=list(SHOTS))
    p.add_argument('--test',action='store_true')
    args=p.parse_args()
    target=ROOT/('test/loops' if args.test else 'review')
    target.mkdir(parents=True,exist_ok=True)
    index=target/'clips.json'
    records=json.loads(index.read_text(encoding='utf-8-sig')) if index.exists() else {'shots':{}}
    for name in args.shots:
        records['shots'][name]=export(name,target)
        tmp=index.with_suffix('.part')
        tmp.write_text(json.dumps(records,indent=2))
        tmp.replace(index)
