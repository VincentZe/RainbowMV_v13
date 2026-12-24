"""Assemble updated Cycles plates from the current edit into an isolated folder."""
import gzip
import json
import sys
from pathlib import Path
import bpy

sys.path.insert(0,str(Path(__file__).resolve().parent))
from storm_scene import ROOT
from build import assemble
import vent_liner

# Zero-based song frames. Storm owns the following 219 frames separately.
CUTS = dict(title=(465,533), tower=(1391,1931), forge=(3239,3257), inspection=(3486,3686),
            reactor=(3664,4049), arena=(5060,5079), optics=(5925,6171),
            compute=(6172,6640))
SETS = ROOT/'sets'

def capture(shot):
    with gzip.open(ROOT/'capture'/(shot+'.json.gz')) as src:
        return json.load(src)

def prep(shot):
    SETS.mkdir(parents=True,exist_ok=True)
    dst = SETS/(shot+'.blend')
    if dst.exists(): raise FileExistsError(dst)
    data = capture(shot)
    print('Building',shot,flush=True)
    s = assemble(data)
    if shot=='reactor':
        vent_liner.build(s)
        import reservoir_beams
        reservoir_beams.install(s)
    first, last = CUTS[shot]
    s.use_preview_range = False
    offset = s['Global first']-1
    assert 1<=first-offset<=last-offset<=s.frame_end
    s.frame_start,s.frame_end = first-offset,last-offset
    s.frame_set(min(max(s.frame_current,s.frame_start),s.frame_end))
    s.render.filepath = str(ROOT/'local'/shot/'local_#####')
    s.render.use_overwrite = False
    s.render.use_placeholder = False
    s['Song range'] = f'{first:05d}-{last:05d}'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True,relative_remap=True)
    print('Saved',dst, len(s.objects),first,last,flush=True)

if __name__=='__main__':
    for key in sys.argv[sys.argv.index('--')+1:] or CUTS:
        prep(key)
