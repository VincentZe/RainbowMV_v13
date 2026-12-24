"""Review the native reactor passes on the song clock, without a web overlay."""
from pathlib import Path
import json
import subprocess
import sys
from PIL import Image, ImageDraw

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'out/cycles'
RENDER=OUT/'revised/reactor_siphon'
STOCK=OUT/'plates/reactor'
REVIEW=OUT/'houdini/test'
VIDEO=REVIEW/'RF_Reactor_Siphon.mp4'
FIRST,STOP=3942,4248


def path(f):
    if 4065<=f<STOP:return OUT/'revised/reactor_even'/f'{f:05d}.png'
    base=RENDER if 3946<=f<=4004 or 4065<=f<STOP else STOCK
    return base/f'{f:05d}.png'


def audit():
    vdb=OUT/'houdini/vdb/even_mix'
    for f in range(4065,STOP):
        assert (vdb/f'smoke_{f:05d}.vdb').stat().st_size>1000,f
        assert (OUT/'houdini/cache/vortex'/f'{f:05d}.npy').is_file(),f
    for f in range(FIRST,STOP):
        plate=path(f)
        with plate.open('rb') as src:
            assert src.read(26)[24:]==bytes((16,2)),plate
        with Image.open(plate) as im:
            assert im.size==(1920,1080)
            im.verify()
    print('Verified 183 VDBs and 306 plates',flush=True)


def stills():
    sheet=Image.new('RGB',(1440,4*298),'#0b1019')
    text=ImageDraw.Draw(sheet)
    for i,f in enumerate((3963,3970,3976,3993,4080,4099,4116,4138,4152,4175,4197,4221)):
        x,y=i%3*480,i//3*298
        with Image.open(path(f)) as im:
            sheet.paste(im.resize((480,270),Image.Resampling.LANCZOS),(x,y))
        text.text((x+12,y+277),f'{f/30:.3f} s      {f:05d}',fill='#f3f4f6')
    sheet.save(REVIEW/'RF_Reactor_Siphon.jpg',quality=95)


def movie():
    tmp=VIDEO.with_suffix('.part.mp4')
    cmd=['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','png','-i','pipe:0',
         '-ss',str(FIRST/30),'-i',str(ROOT/'assets/audio/rainbow.mp3'),'-t',str((STOP-FIRST)/30),
         '-map','0:v:0','-map','1:a:0','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd,format=yuv420p',
         '-c:v','libx264','-threads','8','-preset','fast','-crf','14','-colorspace','bt709',
         '-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-ar','48000','-b:a','256k',
         '-movflags','+faststart',str(tmp)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
        for f in range(FIRST,STOP):
            encoder.stdin.write(path(f).read_bytes())
        encoder.stdin.close()
        if encoder.wait():sys.exit('Unable to encode review')
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_streams',str(tmp)]))['streams']
    assert int(streams[0]['nb_frames'])==STOP-FIRST and streams[1]['codec_type']=='audio'
    assert abs(float(streams[1]['duration'])-float(streams[0]['duration']))<.034
    tmp.replace(VIDEO)
    print(VIDEO)


if __name__=='__main__':
    audit()
    stills()
    movie()
