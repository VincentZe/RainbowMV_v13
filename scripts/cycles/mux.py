"""Join x264 reels at their global frame numbers. Music stays on its 48 kHz clock."""
from pathlib import Path
from subprocess import run,check_output
import argparse,json
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'out/cycles'
MUSIC=ROOT/'assets/audio/rainbow.mp3'
REELS=OUT/'reels'
FPS=30
SECTIONS={
    'intro':[(0,464)], 'title':[(465,533)], 'flight':[(534,1390)],
    'tower':[(1391,1931)], 'city':[(1932,2585)], 'hall':[(2586,2834)], 'forge':[(2835,3367)],
    'press':[(3368,3462),(3463,3485),(3486,3663)],
    'reactor':[(3664,3686),(3687,4034),(4035,4477)], 'strings':[(4478,4537)],
    'arena':[(4538,5265)],'beam':[(5266,5593)],'optics':[(5594,6171)],
    'compute':[(6172,6640)], 'outro':[(6641,6997)]
}
ALL=[k for v in SECTIONS.values() for k in v]
assert [i for a,b in ALL for i in range(a,b+1)]==list(range(6998))

def probe(path,count=False):
    items=json.loads(check_output(['ffprobe','-v','error','-show_streams','-of','json',*(['-count_frames'] if count else []),str(path)]))['streams']
    return {item['codec_type']:item for item in items}

def join(cuts,name):
    clips=[]
    f0=cuts[0][0]
    remain=f0
    for f,l in cuts:
        assert f==remain
        src=REELS/f'{f:05d}-{l:05d}.mp4'
        video=probe(src)['video']
        assert (video['width'],video['height'],video['r_frame_rate'],int(video['nb_frames']))==(1920,1080,'30/1',l-f+1),(src,video['nb_frames'])
        clips.extend([f"file '{src.name}'",'duration %.12f'%((l+1-f)/FPS)])
        remain=l+1
    n=remain-f0
    recipe=REELS/(name+'.ffconcat')
    recipe.write_text('ffconcat version 1.0\n'+'\n'.join(clips)+'\n')
    dest=OUT/(name+'.mp4')
    tmp=OUT/(name+'.part.mp4')
    filt=f'aresample=48000,apad,atrim=start_sample={f0*1600}:end_sample={remain*1600},asetpts=PTS-STARTPTS'
    run(['ffmpeg','-nostdin','-hide_banner','-loglevel','warning','-y','-f','concat','-safe','1','-i',str(recipe),
        '-i',str(MUSIC),'-map','0:v:0','-map','1:a:0','-c:v','copy','-af',filt,'-c:a','aac','-b:a','320k',
        '-ar','48000','-movflags','+faststart','-metadata','title=Rainbow Factory | Cycles',str(tmp)],check=True)
    streams=probe(tmp)
    v,a=streams['video'],streams['audio']
    assert int(v['nb_frames'])==n and abs(float(v['duration'])-n/FPS)<.0001
    assert abs(float(a['duration'])-n/FPS)<.003 and float(a['start_time'])==0
    tmp.replace(dest)
    print('MASTER',dest,n,v['duration'],a['duration'],dest.stat().st_size,flush=True)
    return dest

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('sections',nargs='*')
    parser.add_argument('--name')
    parser.add_argument('--ranges',action='store_true',help='Print the inclusive --list for composite.mjs')
    opts=parser.parse_args()
    if opts.sections:
        cuts=[k for x in opts.sections for k in SECTIONS[x]]
        name=opts.name or '-'.join(opts.sections)
    else: cuts,name=ALL,opts.name or 'Rainbow_Factory_Cycles_1080p30'
    if opts.ranges:print(','.join(f'{first}-{last}' for first,last in cuts))
    else:join(cuts,name)
