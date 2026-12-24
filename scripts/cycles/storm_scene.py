"""Prepare the artist's Storm still as a native Blender animation. No render calls."""
import math
import sys
import hashlib
import json
from pathlib import Path
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
OUT = HERE.parents[1] / 'out/cycles'
ROOT = OUT / 'storm'
SOURCE = OUT / 'motion/RF_Storm_04138.blend'
BLEND = ROOT / 'RF_Storm_04050-04268.blend'
FIRST, LAST, HERO = 4050, 4268, 4138
DYE, WHITE = 'Dye | under lip', 'Inward smoke | 04065-04247'
GLINT = 'Vortex | Houdini filaments'
GROUP = 'FX | Vortex frames'
WHITE_DIR = OUT / 'houdini/vdb/master_mix'
SOURCE_COLOR = OUT / 'houdini/vdb/storm_detail'
FIRST_DYE, FIRST_WHITE = 4066, 4065

def digest(file):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def white_frame(f):
    return f - round(max(0, f-4108)*.22)

def fingerprint(m):
    # Includes manually edited ramp stops, unconnected sockets, and socket indices.
    def val(s):
        if not hasattr(s, 'default_value'): return None
        v = s.default_value
        if isinstance(v,(str, float, int)): return v
        return list(v)
    tr = m.node_tree
    nodes = {}
    for n in tr.nodes:
        nd = {key:getattr(n,key) for key in ('type','label','operation','attribute_name',
                                            'mute','interpolation_type','use_clamp') if hasattr(n,key)}
        if hasattr(n,'color_ramp'):
            cr = n.color_ramp
            nd['ramp'] = [cr.interpolation,cr.color_mode,[(e.position,list(e.color)) for e in cr.elements]]
        nd['inputs'] = [(i.identifier,val(i)) for i in n.inputs if i.enabled and not i.is_linked]
        if n.type == 'VALUE': nd['value'] = val(n.outputs[0])
        nodes[n.name] = nd
    links = sorted((l.from_node.name,l.from_socket.identifier,l.to_node.name,l.to_socket.identifier)
                   for l in tr.links)
    return hashlib.sha256(json.dumps([nodes,links],sort_keys=True).encode()).hexdigest()

def looks(s):
    return {name:fingerprint(s.objects[name].active_material) for name in (DYE,WHITE,GLINT)}

def volume(s, obj, first, file, offset):
    v = obj.data
    v.filepath = str(file)
    v.is_sequence = True
    v.sequence_mode = 'CLIP'
    v.frame_start = first-offset
    v.frame_duration = LAST-first+1
    v.frame_offset = first-1
    if first == FIRST_WHITE:
        for f in range(first,LAST+1):
            v.frame_offset = first-1 + white_frame(f)-f
            v.keyframe_insert(data_path='frame_offset',frame=f-offset)
    for f,hide in [(first-1,True),(first,False)]:
        for key in ('hide_render','hide_viewport'):
            setattr(obj,key,hide)
            obj.keyframe_insert(data_path=key,frame=f-offset)
    # Leave the artist's node layout and all links intact. Animate only the
    # final gain on each terminal branch for the handoff to the falling blocks.
    tree = obj.active_material.node_tree
    shader = tree.nodes['Principled Volume']
    for key in ('Density','Emission Strength'):
        n = shader.inputs[key].links[0].from_node
        assert n.operation == 'MULTIPLY'
        gain, = [p for p in n.inputs if p.enabled and not p.is_linked]
        ref = gain.default_value
        for f in range(4240, LAST+1):
            x = (LAST-f)/(LAST-4240)
            gain.default_value = ref*x*x*(3-2*x)
            gain.keyframe_insert(data_path='default_value',frame=f-offset)
    if first == FIRST_DYE:
        feed = next(n for n in tree.nodes if n.label=='Dye feed').outputs[0]
        ref = feed.default_value
        for f in range(4100,4169):
            beat = sum(math.exp(-((f/30-t)*10)**2) for t in (137.15,138.497))
            feed.default_value = ref*(1+.32*beat)
            feed.keyframe_insert(data_path='default_value',frame=f-offset)

def filaments(s,offset):
    import ring_white
    # The vertex count and topology change every frame. Bake camera-facing
    # quads and their HDR point colors, so the project needs no Python handler.
    group = bpy.data.collections.new(GROUP)
    s.collection.children.link(group)
    still = bpy.data.objects[GLINT]
    material = still.active_material
    assert material.name=='Vortex | cold glints'
    still.name = 'F04138 | glints'
    hist = {}
    for f in range(FIRST,LAST+1):
        s.frame_set(f-offset)
        if f == HERO:
            obj = still
        else:
            ring_white.lines(s,f)
            obj = bpy.data.objects.get(GLINT)
        if obj is None:
            hist[f]=0
            continue
        assert obj.active_material == material
        obj.name = f'F{f:05d} | glints'
        obj['Song frame'] = f
        group.objects.link(obj)
        for col in list(obj.users_collection):
            if col!=group: col.objects.unlink(obj)
        hist[f]=len(obj.data.vertices)
        assert len(obj.data.color_attributes['Spectrum'].data)==hist[f]
        for i in (-1,0,1):
            for key in ('hide_render','hide_viewport'):
                setattr(obj,key,i!=0)
                obj.keyframe_insert(data_path=key,frame=f-offset+i)
        if f%20==0: print('MESH',f,hist[f],flush=True)
    return hist

def prepare():
    import shutil
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT/'local').mkdir(exist_ok=True)
    (ROOT/'color').mkdir(exist_ok=True)
    (ROOT/'frames').mkdir(exist_ok=True)
    (ROOT/'logs').mkdir(exist_ok=True)
    copy = ROOT/'source_04138.blend'
    if not copy.exists(): shutil.copyfile(SOURCE,copy)
    assert digest(copy)==digest(SOURCE), 'Source changed since the snapshot'
    if BLEND.exists():
        raise FileExistsError('Keep existing animation edits. Move the prior prepared copy before rebuilding.')
    # Snapshot preview is only for opening the scene while the solver runs.
    # Only Axiom writes bake.json, which is mandatory at render time.
    hero = ROOT/'color/color_04138.vdb'
    if not hero.exists(): shutil.copyfile(SOURCE_COLOR/hero.name,hero)
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE),load_ui=False,use_scripts=False)
    s = bpy.context.scene
    offset = s['Global first']-1
    assert offset == 3663 and s['Shot']=='reactor'
    saved = looks(s)
    s.use_preview_range = False
    s.frame_start, s.frame_end, s.frame_step = FIRST-offset,LAST-offset,1
    s.render.resolution_percentage = 100
    s.render.image_settings.color_depth = '16'
    s.render.image_settings.color_mode = 'RGB'
    s.render.filepath = str(ROOT/'local'/'local_#####')
    s.render.use_overwrite = False
    s.render.use_placeholder = False
    s.render.use_file_extension = True
    s['Source SHA256'] = digest(SOURCE)
    s['Song range'] = '04050-04268'
    s['Song offset'] = offset
    volume(s,s.objects[WHITE],FIRST_WHITE,WHITE_DIR/'smoke_04065.vdb',offset)
    volume(s,s.objects[DYE],FIRST_DYE,hero,offset)
    import reservoir_beams
    reservoir_beams.install(s)
    counts = filaments(s,offset)
    for name,f in [('IN',FIRST),('Mist',FIRST_WHITE),('Axiom Cd',FIRST_DYE),('Look | F04138',HERO),
                   ('Smoke release',4240),('OUT',LAST)]:
        s.timeline_markers.new(name,frame=f-offset)
    s.frame_set(HERO-offset)
    assert fingerprint(s.objects[DYE].active_material)==saved[DYE]
    assert fingerprint(s.objects[WHITE].active_material)==saved[WHITE]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    print('SAVING',BLEND,flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),relative_remap=True,compress=True,copy=True)
    assert digest(SOURCE)==s['Source SHA256']
    (ROOT/'scene.json').write_text(json.dumps(dict(source=s['Source SHA256'],materials=saved,
          meshVertices=counts,first=FIRST,last=LAST,offset=offset),indent=2))
    print('Prepared',BLEND,BLEND.stat().st_size,flush=True)

if __name__=='__main__':
    prepare()
