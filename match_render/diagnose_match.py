"""Local diagnostic for isolating the Wave 7 first-frame crash."""
import os
import sys
from pathlib import Path
import bpy

directory = Path(__file__).resolve().parent
sys.path.insert(0, str(directory))
from match_settings import enable_match, configure
from render_match_720p import render

mode = sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=str(directory / 'reactor_127_135.blend'))
s = bpy.context.scene
configure(s, 1)
s.render.use_compositing = False
s.render.use_persistent_data = False
s.render.use_sequencer = False
if mode == 'flat':
    m = bpy.data.materials.new('Probe')
    m.diffuse_color = (.25,.30,.38,1)
    s.view_layers[0].material_override = m
elif mode == 'untextured':
    for material in bpy.data.materials:
        if material.node_tree:
            for node in list(material.node_tree.nodes):
                if node.type == 'TEX_IMAGE':
                    material.node_tree.nodes.remove(node)
elif mode == 'no_fx':
    for obj in s.objects:
        if obj.type == 'MESH' and any(mat and (mat.name.startswith('ShaderMaterial') or
             any(node.type == 'TEX_IMAGE' for node in mat.node_tree.nodes)) for mat in obj.data.materials):
            bpy.data.objects.remove(obj, do_unlink=True)
elif mode == 'simplest':
    for obj in list(s.objects):
        if obj.type == 'MESH':
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.ops.mesh.primitive_cube_add(location=s.camera.location)
render(s, 44.5, directory / ('diag_' + mode + '.png'))
