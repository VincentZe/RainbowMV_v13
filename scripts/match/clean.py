"""Mux the three independent Match plates with sample-accurate song excerpts."""
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT/'out/match/w19'
for shot in ('forge','reactor','compute'):
    meta = json.loads((OUT/shot/'settings.json').read_text())
    first, count = int(meta['start']*48000), meta['count']
    target = OUT/f"{shot}_{meta['start']}_{meta['end']}_clean.mp4"
    temp = target.with_suffix('.partial.mp4')
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','30','-start_number','1',
        '-i',str(OUT/shot/'frame_%04d.png'),'-i',str(ROOT/'assets/audio/rainbow.mp3'),
        '-map','0:v','-map','1:a','-t',str(count/30),
        '-af',f'atrim=start_sample={first}:end_sample={first+count*1600},asetpts=N/SR/TB',
        '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-colorspace','bt709','-color_trc','iec61966-2-1','-color_primaries','bt709',
        '-c:v','libx264','-preset','medium','-threads','8','-crf','14','-c:a','aac','-b:a','256k',
        '-movflags','+faststart',str(temp)],check=True)
    temp.replace(target)
    print(target,flush=True)
