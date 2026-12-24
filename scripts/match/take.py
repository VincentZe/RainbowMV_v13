"""Blender entry point. Read-only inputs in match_render, output in out/match."""
import argparse
import json
import os
import shutil
import sys
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1] / 'match_render'
OUT = HERE.parents[1] / 'out/match'
sys.dont_write_bytecode = True
sys.path[:0] = [str(HERE), str(BASE)]
import build_reactor as br
from optics import fit_lamps, fibre, sleeve

# Exact music seconds. The right boundary of each shot is exclusive.
SHOTS = {'forge': (107,112.2,[107.3,108.36,109.1,109.82,112.02]),
         'reactor': (127,135,[128.45,130.68,132.345,134.12,134.85]),
         'compute': (206,215,[206.56,207.72,209.35,211.2,213.1,214.6])}


def reactor(out, capture):
    # Rebuild the access panels and moving machinery from the same take as
    # the camera. The old lookdev file had its exit on another radial axis.
    from machinery import camera, build_mesh
    original = br.DIRECTORY, br.camera
    try:
        br.DIRECTORY = out
        br.camera = lambda scene, folder, frames: camera(scene, folder, capture)
        br.main()
    finally:
        br.DIRECTORY, br.camera = original
    scene = bpy.context.scene
    # The bank's wire loom is a single merged surface. Keep the captured
    # vertex tints so copper, jackets and steel can receive distinct finishes.
    cable_library = br.SurfaceLibrary(capture,None)
    for obj in scene.objects:
        row = capture['objects'].get(str(obj.get('Three.js id')))
        if not row or obj.type!='MESH' or 'instances' in row:
            continue
        geo = capture['geometry'][str(row['geometry'])]
        mat = capture['materials'][str(row['materials'][0])]
        if geo.get('color') and mat.get('vertexColors') and mat['type']=='MeshPhongMaterial' and not mat.get('map'):
            obj.data = build_mesh(row,obj.name,cable_library,{})
    fit_lamps(capture, {obj.get('Three.js id'):obj for obj in scene.objects})
    # Separate keys above/below the deck. Keep the timed strike in the well.
    powers = {'Bay | cold well':1.15, 'Pit | rake':1.05, 'Bay | skylight slot':.18,
              'Bay | furnace rim':.135, 'Bay | aperture':.27, 'Pit | edge':.14,
              'Pit | sidelight':.12, 'Pit | reverse':.065, 'Bay | dispatch':.32}
    for obj in scene.objects:
        if obj.type != 'LIGHT':
            continue
        light = obj.data
        if obj.name == 'Heart | arc strike':
            light.animation_data_clear()
            br.keys(light,'energy',((f['frame'],100+1550*br.math.exp(-((f['time']-132.345)*7)**2)) for f in capture['frames']))
        else:
            light.energy *= powers.get(obj.name,.018 if 'Bank' in obj.name else .05)
        obj['Key'] = powers.get(obj.name,0) >= 1
    scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value = .17
    # The glass tubes and running pulses have their own animated materials.
    spot = bpy.data.lights.new('Bay | crane flag', 'AREA')
    obj = bpy.data.objects.new(spot.name,spot)
    scene.collection.objects.link(obj)
    obj.location = (-4,-10,18)
    obj.rotation_euler = (br.Vector((0,0,13))-obj.location).to_track_quat('-Z','Y').to_euler()
    spot.shape,spot.size,spot.size_y = 'RECTANGLE',7,1.4
    spot.color = (.84,.93,1.)
    br.keys(spot,'energy',[(1,430),(55,430),(82,0)])
    # The current exit runs past the drum in profile. A short service light
    # on the outer rail rakes the drum only while that panel is open.
    slot = bpy.data.lights.new('Pit | exit grate', 'AREA')
    rail = bpy.data.objects.new(slot.name,slot)
    scene.collection.objects.link(rail)
    rail.location = (-13.1,-9.65,4.66)
    rail.rotation_euler = (br.Vector((-8.3,-4.67,2.5))-rail.location).to_track_quat('-Z','Y').to_euler()
    slot.shape,slot.size,slot.size_y = 'RECTANGLE',2.8,.66
    slot.color = (.69,.88,1.)
    br.keys(slot,'energy',[(1,0),(191,0),(202,156),(209,245),(215,132),(222,0)])
    atlas = {}
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.users or not mat.name.startswith('Emitter'):
            continue
        key = mat.name.split(' | ')[-1].split('.')[0]
        src = capture['materials'].get(key)
        if not src:
            continue
        u = src['track'][0]['value'].get('uniforms',{})
        if 'dye' in u:
            mat.node_tree.animation_data_clear()
            socket = sleeve(mat,fibre(u['dye'],atlas),u['dye'])
            if u['riser']:
                socket.default_value = .85
            else:
                br.keys(socket,'default_value', ((x['start'],1.15+1.7*x['value']['uniforms']['pulse']) for x in src['track']))
    return scene


def settings(scene, shot, samples):
    br.configure(scene,samples,8)
    scene.render.resolution_x, scene.render.resolution_y = 1920,1080
    scene.render.filepath = f'//frames/{shot}/frame_'
    scene.render.image_settings.color_depth = '16'


def build(shot, path, evmat=False):
    from finishes import refinish
    br.enable_match()
    out = path.parent
    source = 'reactor_capture.json' if shot=='reactor' else shot+'.json'
    if evmat:
        # Freeze the same source take here so the cameras can be checked
        # independently even after the next web capture.
        shutil.copyfile(OUT/'surface'/source,out/source)
    capture = json.loads((out/source).read_text(encoding='utf8'))
    if shot=='reactor':
        scene = reactor(out,capture)
    else:
        from machinery import assemble
        scene = assemble(capture,out)
    refinish(scene,capture)
    if evmat:
        from evmat import apply_pack
        apply_pack(scene,capture,BASE/'5eVMat.zip')
    start,end,times = SHOTS[shot]
    assert scene.frame_end == round((end-start)*30)
    settings(scene,shot,96)
    for node in scene.compositing_node_group.nodes:
        if node.type=='GLARE':
            glow = node.inputs['Type'].default_value=='Fog Glow'
            node.inputs['Strength'].default_value = .47 if glow else .048
            node.inputs['Threshold'].default_value = 1.6 if glow else 14.
            if glow:
                node.inputs['Size'].default_value = .63
    br.polish_animation()
    scene.frame_set(round((times[2]-start)*30)+1)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective = 'CAMERA'
                area.spaces.active.overlay.show_overlays = False
                area.spaces.active.shading.color_type = 'MATERIAL'
    print('BUILT',shot,len(scene.objects),'objects',scene.frame_end,'frames',flush=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('shot',choices=SHOTS)
    parser.add_argument('job',choices=['proof','stills','build','frames'])
    parser.add_argument('--samples',type=int,default=0)
    parser.add_argument('--times')
    parser.add_argument('--first',type=int,default=1)
    parser.add_argument('--last',type=int,default=0)
    parser.add_argument('--resume',action='store_true')
    parser.add_argument('--key-only',action='store_true')
    edition = parser.add_mutually_exclusive_group()
    edition.add_argument('--surface',action='store_true')
    edition.add_argument('--evmat',action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    shot = args.shot
    start,end,times = SHOTS[shot]
    out = OUT/'5evmat' if args.evmat else OUT/'surface' if args.surface else OUT
    out.mkdir(parents=True,exist_ok=True)
    path = out/f'{shot}_{start}_{end}.blend'
    if args.job=='build':
        build(shot,path,args.evmat)
        return
    # W19 split kernels produced intermittent dark type and streaks on the
    # press badge at full resolution. Keep Wavefront on in this process.
    if (args.surface or args.evmat) and shot=='forge':
        for key in ('SPLIT_V1','SPLIT_SHADE_V1','SPLIT_SHADOW_V1','TRIM_MEGAKERNEL_V1'):
            os.environ['MATCH_PT_WAVEFRONT_'+key]='0'
    from render_match_720p import render
    from lookdev_oidn import install
    bpy.ops.wm.open_mainfile(filepath=str(path))
    scene = bpy.context.scene
    assert scene.frame_end==round((end-start)*30) and scene.camera
    for im in bpy.data.images:
        if im.users and im.source=='FILE' and not im.packed_file:
            raise ValueError('External texture: '+im.name)
    proof = args.job=='proof'
    settings(scene,shot,args.samples or (16 if proof else 96))
    if proof:
        scene.render.resolution_x, scene.render.resolution_y = 960,540
    if args.key_only:
        for obj in scene.objects:
            if obj.type=='LIGHT' and not obj.get('Key'):
                obj.hide_render=True
    dest = out/(args.job+('_key' if args.key_only else ''))/shot
    dest.mkdir(parents=True,exist_ok=True)
    if args.job=='frames':
        jobs = [(n,dest/f'frame_{n:04d}.png') for n in range(args.first,(args.last or scene.frame_end)+1)]
    else:
        if args.times:
            times = list(map(float,args.times.split(',')))
        jobs = [(round(1+(t-start)*30,6), dest/f'{shot}_{t:g}.png') for t in times]
    close = install(scene)
    try:
        for frame,file in jobs:
            if not (1<=frame<=scene.frame_end):
                raise ValueError(frame)
            if not (args.resume and file.is_file()):
                render(scene,frame,file)
    finally:
        close()


if __name__=='__main__':
    main()
