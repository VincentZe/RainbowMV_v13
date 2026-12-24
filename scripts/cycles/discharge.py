"""Build a self-contained Cycles pickup from the cached Houdini discharges."""
from pathlib import Path
import json
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from storm_scene import ROOT, digest
import beam_optics
import reservoir_beams

SOURCE = ROOT/'sets/reactor.blend'
BLEND = ROOT/'sets/reactor_arcs.blend'
FIRST, LAST = 3938, 4049
IGNITION = 3941


def check_setup(s):
    assert s.get('Beam camera optics') and s['Shot']=='reactor'
    archived=bpy.data.collections['FX | old particle feeds (off)']
    assert archived.hide_render and archived.hide_viewport and len(archived.objects)==14
    assert not any(o.type=='CURVE' for o in bpy.data.collections['FX | six feeds'].objects)
    assert all(not s.objects[name].visible_camera for name in reservoir_beams.NAMES[:6])
    image=bpy.data.images['RF | travelling filaments']
    assert image.packed_file and tuple(image.size)==(320,768)
    for name in reservoir_beams.NAMES[6:]:
        o=s.objects[name]
        assert 'Flow section' in o.data.attributes
        assert any(n.type=='TEX_IMAGE' and n.image==image for n in o.active_material.node_tree.nodes)
    group=bpy.data.collections['FX | Houdini discharges']
    assert not group.hide_render and not group.hide_viewport
    assert sum(o.type=='MESH' for o in group.objects)==LAST-IGNITION+1
    assert sum(o.type=='LIGHT' for o in group.objects)==12


def check_frame(s,f):
    group=bpy.data.collections['FX | Houdini discharges']
    active=[o for o in group.objects if o.type=='MESH' and not (o.hide_render and o.hide_viewport)]
    assert len(active)==int(IGNITION<=f<=LAST), (f,[o.name for o in active])
    if active:
        obj=active[0]
        assert obj.name==f'Arc | {f:05d}' and not obj.hide_render and not obj.hide_viewport
        assert len(obj.data.attributes['Radiance'].data)==len(obj.data.vertices)>0
    for o in bpy.data.collections['Cyclone | machined diffuser'].objects:
        assert o.visible_camera==(not 4005<=f<4030), (o.name,f)
    if f>=3970:
        assert any(o.type=='LIGHT' and o.data.energy>0 for o in group.objects), f


def prepare():
    if BLEND.exists(): raise FileExistsError(BLEND)
    source_hash=digest(SOURCE)
    assert source_hash==json.loads((ROOT/'frames/reactor/job.json').read_text())['sha256']
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    offset=s['Global first']-1
    assert offset==3663 and s.frame_end==LAST-offset
    beam_optics.install(s,range(IGNITION,LAST+1))
    check_setup(s)
    s['Source SHA256']=source_hash
    s['Song range']=f'{FIRST:05d}-{LAST:05d}'
    s.frame_start=FIRST-offset
    s.frame_set(3976-offset)
    check_frame(s,3976)
    s.render.filepath=str(ROOT/'local/discharge/local_#####')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True,relative_remap=True)
    print('Saved',BLEND,BLEND.stat().st_size,flush=True)


if __name__=='__main__':
    prepare()
