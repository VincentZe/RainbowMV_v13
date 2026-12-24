"""Build a separate shot from RF_CAPTURE_DIR=out/cycles/motion/capture for review."""
import sys,gzip,json,bpy
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import OUT,assemble,film
dst=OUT/'motion'
shot,*frames=sys.argv[sys.argv.index('--')+1:]
with gzip.open(dst/'capture'/(shot+'.json.gz')) as f:
    s=assemble(json.load(f))
if len(frames)==1 and '-' in frames[0]:
    start,end=map(int,frames[0].split('-'))
    frames=range(start,end+1)
    dst=dst/shot
    dst.mkdir(exist_ok=True)
    film.setup(s,24,50)
else:
    film.setup(s,48,62)
for frame in frames:
    s.frame_set(int(frame)-s['Global first']+1)
    s.render.filepath=str(dst/f'{shot}_{frame}.png')
    bpy.ops.render.render(write_still=True)
