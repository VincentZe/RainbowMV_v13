"""Build a self-contained Blender scene from the headless Edge capture."""
import base64
import json
import math
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

DIRECTORY = Path(__file__).resolve().parent
sys.path.insert(0, str(DIRECTORY))
from match_settings import configure, enable_match
from reactor_materials import Nodes, SurfaceLibrary, WHITE, keys

AXIS = Quaternion((1, 0, 0), math.pi / 2)
AXIS_INV = AXIS.inverted()
AXIS_MATRIX = np.array(((1., 0., 0.), (0., 0., -1.), (0., 1., 0.)), dtype=np.float32)

COLLECTIONS = {
    'return/reels.ts': 'Return | feed line',
    'reactor/works.ts': 'Structure | service lines',
    'reactor/deck.ts': 'Loading deck | gantry',
    'reactor/hall.ts': 'Upper hall | control room',
    'reactor/bank.ts': 'Bank | tank and clamp assemblies',
    'reactor/hatch.ts': 'Hatch | sectors and locking ring',
    'reactor/gates.ts': 'Pressure gates | titles',
    'reactor/rim.ts': 'Loading rim | decals',
    'reactor/light.ts': 'Optical effects',
    'reactor/core.ts': 'Core | ink and particles',
}


def floats(encoded, components):
    return np.frombuffer(base64.b64decode(encoded), '<f4').reshape(-1, components)


def samples(track):
    return [(entry['start'], entry['value']) for entry in track]


def geometry(row):
    indices = (np.frombuffer(base64.b64decode(row['index']), '<u4').astype(np.int32)
               if row.get('index') else None)
    vert = floats(row['positions'][0]['value'], 3)
    if indices is None:
        indices = np.arange(len(vert), dtype=np.int32)
    uv = floats(row['uv'], 2) if row.get('uv') else None
    normal = floats(row['normal'], 3) if row.get('normal') else None
    return vert, indices, uv, normal


def mesh_data(name, vert, triangles, uv, normals, materials, slots=None):
    mesh = bpy.data.meshes.new(name)
    if slots is not None:
        # Match uploads one instance range per consecutive material run. Keep
        # the original triangles and minimize those ranges within each mesh.
        order = np.argsort(slots, kind='stable')
        triangles = triangles.reshape(-1, 3)[order].ravel()
        slots = slots[order]
    loops = len(triangles)
    faces = loops // 3
    mesh.vertices.add(len(vert))
    mesh.vertices.foreach_set('co', (vert @ AXIS_MATRIX.T).ravel())
    mesh.loops.add(loops)
    mesh.loops.foreach_set('vertex_index', triangles.ravel())
    mesh.polygons.add(faces)
    mesh.polygons.foreach_set('loop_start', np.arange(0, loops, 3, dtype=np.int32))
    mesh.polygons.foreach_set('use_smooth', np.ones(faces, dtype=bool))
    for mat in materials:
        mesh.materials.append(mat)
    if slots is not None:
        mesh.polygons.foreach_set('material_index', slots)
    mesh.update(calc_edges=True)
    if uv is not None:
        mesh.uv_layers.new(name='UVMap').uv.foreach_set('vector', uv[triangles].ravel())
    if normals is not None:
        mesh.normals_split_custom_set_from_vertices((normals @ AXIS_MATRIX.T).tolist())
    return mesh


def single_mesh(name, row, mats):
    vert, index, uv, normals = geometry(row)
    slots = None
    if len(mats) > 1:
        slots = np.zeros(len(index)//3, dtype=np.int32)
        for group in row['groups']:
            slots[group['start']//3:(group['start']+group['count'])//3] = group['materialIndex']
    return mesh_data(name, vert, index, uv, normals, mats, slots)


def instance_matrices(state):
    return floats(state['matrices'], 16).reshape(-1, 4, 4).transpose(0, 2, 1)


def rolled_edges(vert, normal, triangles, transforms):
    # Keep the 24 face vertices. Inset each face in physical units and join
    # the 12 edges / 8 corners. Existing face normals round the specular roll.
    size = np.linalg.norm(transforms,axis=1)
    bevel = np.minimum(.052,.17*size.min(axis=1))
    positions = vert - np.sign(vert)*(1-np.abs(normal)) * (bevel[:,None]/size)[:,None,:]
    ref = vert - np.sign(vert)*(1-np.abs(normal))*.12
    faces = list(triangles.reshape(-1,3))
    def triangle(i,j,k):
        n = np.cross(ref[j]-ref[i],ref[k]-ref[i])
        faces.append((i,j,k) if n@ref[i]>0 else (i,k,j))
    for corner in np.unique(vert,axis=0):
        ids = np.flatnonzero((vert==corner).all(axis=1))
        triangle(*ids)
        for axis in np.flatnonzero(corner<0):
            opposite = corner.copy()
            opposite[axis]*=-1
            i,j = [v for v in ids if normal[v,axis]==0]
            other = np.flatnonzero((vert==opposite).all(axis=1))
            k,l = [next(v for v in other if normal[v]@normal[h]>.9) for h in (i,j)]
            triangle(i,j,k)
            triangle(j,k,l)
    coords = np.abs(np.roll(normal,1,axis=1))
    local = positions*size[:,None,:]
    uv = np.stack([(local*axis).sum(axis=-1) for axis in (coords,np.roll(coords,1,axis=1))],axis=2)
    return positions, np.asarray(faces,np.int32).ravel(), (uv/2.4).reshape(-1,2)


def combined_instances(name, geo, state, material_id, library):
    vert, index, uv, normal = geometry(geo)
    matrices = instance_matrices(state)
    transforms = matrices[:, :3, :3]
    origins = matrices[:, None, :3, 3]
    uvs = None
    if len(vert)==24 and library.capture['materials'][str(material_id)]['type']=='MeshPhongMaterial':
        vert, index, uvs = rolled_edges(vert,normal,index,transforms)
    elif uv is not None:
        uvs = np.tile(uv,(len(matrices),1))
    stride = vert.shape[-2]
    verts = vert @ transforms.transpose(0, 2, 1) + origins
    normals = None
    if normal is not None:
        normals = normal @ np.linalg.inv(transforms)
        normals /= np.maximum(np.linalg.norm(normals, axis=2, keepdims=True), 1e-8)
        normals = normals.reshape(-1, 3)
    index = (np.arange(len(matrices), dtype=np.int32)[:, None] * stride + index).ravel()
    colors = floats(state['colors'], 3) if state.get('colors') else np.ones((len(verts), 3))
    unique, inverse = np.unique(colors, axis=0, return_inverse=True)
    mats = [library.surface(material_id, color) for color in unique]
    slots = np.repeat(inverse.ravel(), len(index)//len(matrices)//3).astype(np.int32)
    return mesh_data(name, verts.reshape(-1, 3), index, uvs, normals, mats, slots)


def quaternion(xyzw):
    x, y, z, w = xyzw
    return Quaternion((w, x, y, z))


def transform(obj, track):
    obj.rotation_mode = 'QUATERNION'
    positions, rotations, scales = [], [], []
    for frame, value in track:
        positions.append((frame, AXIS @ Vector(value[:3])))
        rotation = AXIS @ quaternion(value[3:7]) @ AXIS_INV
        if rotations and rotations[-1][1].dot(rotation) < 0:
            rotation.negate()
        rotations.append((frame, rotation))
        scales.append((frame, (value[7], value[9], value[8])))
    for path, sequence in zip(('location', 'rotation_quaternion', 'scale'), (positions, rotations, scales)):
        if all((sequence[0][1] == value) for _, value in sequence[1:]):
            sequence = sequence[:1]
        keys(obj, path, sequence, 'Three.js Transform')


def visibility(obj, track):
    pairs = samples(track)
    if pairs[0][0] > 1:
        pairs.insert(0, (1, False))
    for path in ('hide_viewport', 'hide_render'):
        keys(obj, path, ((frame, not visible) for frame, visible in pairs), 'Three.js Visibility')


def key_morphs(obj, poses):
    basis = obj.shape_key_add(name='Basis', from_mix=False)
    for i, (frame, positions) in enumerate(poses):
        key = obj.shape_key_add(name=f'Sample {frame:g}', from_mix=False)
        key.data.foreach_set('co', (positions @ AXIS_MATRIX.T).ravel())
        previous = poses[i-1][0] if i else frame-1
        following = poses[i+1][0] if i < len(poses)-1 else frame+1
        keys(key, 'value', [(previous, 0.), (frame, 1.), (following, 0.)])
    return basis


def funnel_shape(uv, u):
    x, t = uv.T
    angle = x * 6.2831853
    clock, beat, bore, dip = (u[key] for key in ('clock', 'beat', 'bore', 'dip'))
    q = np.clip((t - .51) / (.9 - .51), 0, 1)
    amp = np.sin(3.14159*t) * (1-.79*bore) * (1-dip*q*q*(3-2*q))
    low, high = .46+5.59*bore, 6.22-.39*dip
    radius = low + (high-low)*t + amp*.105*np.sin(angle*6-clock*3+t*11)
    lower = -2.92+(4.8+2.92)*bore
    height = lower + (5.71-lower)*t**.42
    height += amp*(.19*np.sin(6*angle+clock*4-t*12)+.157*np.sin(19*t-clock*8)+beat*.31)
    return np.stack((np.sin(angle)*radius, height, np.cos(angle)*radius), axis=-1)


def make_motes(name, origin, surface, point_size):
    corners = point_size * .47 * np.array(((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)), np.float32)
    indices = np.array((0,2,4,2,1,4,1,3,4,3,0,4,2,0,5,1,2,5,3,1,5,0,3,5), np.int32)
    return mesh_data(name, (origin[:,None,:]+corners).reshape(-1,3),
                     (indices + np.arange(len(origin),dtype=np.int32)[:,None]*6).ravel(),
                     None, None, [surface])


def riser_pulse(obj, geo, track, collection):
    positions, _, _, normals = geometry(geo)
    rings = positions.reshape(-1,13,3)
    rings = rings + .003 * normals.reshape(rings.shape)
    strips = np.arange(12, dtype=np.int32)
    faces = np.stack((strips, strips+13, strips+1, strips+1, strips+13, strips+14), axis=1).ravel()
    signal = [(f, v['uniforms']['signal']-.055*v['uniforms']['phase']) for f,v in samples(track)]
    dye = track[0]['value']['uniforms']['dye']
    for label, extents, color, energy in (
            ('Leading edge', (-.012,.014), [a*.80+.2 for a in dye], 32.),
            ('Colored wake', (-.34,-.013), dye, 6.8)):
        poses = []
        visibility_track = [{'start': 1, 'value': False}]
        last_visible = False
        for frame, p in signal:
            intervals = np.clip(np.array(extents)+p, 0, 1.)
            visible = intervals[1] - intervals[0] > .0001
            if visible != last_visible:
                visibility_track.append({'start':frame, 'value':visible})
                last_visible = visible
            if not visible:
                continue
            samples_on_tube = np.linspace(*intervals, 2 if label == 'Leading edge' else 12) * (len(rings)-1)
            i = np.minimum(samples_on_tube.astype(int), len(rings)-2)
            w = (samples_on_tube-i)[:,None,None]
            points = rings[i]*(1-w) + rings[i+1]*w
            poses.append((frame, points.reshape(-1,3)))
        if not poses:
            continue
        material = bpy.data.materials.new('Riser ' + label + ' | ' + obj.name)
        material.use_nodes = True
        library = Nodes(material.node_tree)
        material.node_tree.nodes.clear()
        emitter = library.node('Emission')
        emitter.inputs['Color'].default_value = (*color,1.)
        emitter.inputs['Strength'].default_value = energy
        library.plug(emitter.outputs[0], library.node('OutputMaterial').inputs['Surface'])
        name = obj.name + ' | ' + label
        strips = len(poses[0][1])//13 - 1
        index = (faces + 13*np.arange(strips,dtype=np.int32)[:,None]).ravel()
        pulse = bpy.data.objects.new(name, mesh_data(name, poses[0][1], index, None, None, [material]))
        collection.objects.link(pulse)
        pulse.parent = obj
        key_morphs(pulse, poses)
        visibility(pulse, visibility_track)


def roof(collection):
    # Stepped annular liner above the radial trusses. Keep the oculus open.
    lining = bpy.data.materials.new('Roof liner | blued sheet')
    lining.use_nodes = True
    bsdf = lining.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (.115,.172,.238,1.)
    bsdf.inputs['Metallic'].default_value = .75
    bsdf.inputs['Roughness'].default_value = .43
    vertices, faces = [], []
    for r0,r1,z in [(11.22,16.3,31.1),(16.28,22.1,31.45),(22.08,33,31.9),(32.92,33,30.3)]:
        for i in range(96):
            k = len(vertices)
            for r,j in [(r0,i),(r1,i),(r1,i+1),(r0,i+1)]:
                a = j*math.pi/48
                vertices.append((r*math.cos(a),r*math.sin(a),z+.18*(r-r0)))
            faces.append((k+3,k+2,k+1,k))
    mesh = bpy.data.meshes.new('Vault | concentric baffles')
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(lining)
    collection.objects.link(bpy.data.objects.new(mesh.name,mesh))


def lighting(collection,frames):
    # Positions expressed in the source Y-up hall for direct layout comparison.
    def lamp(name,xyz,target,rgb,power,w,h=1):
        data = bpy.data.lights.new(name,'AREA' if target else 'POINT')
        obj = bpy.data.objects.new(name,data)
        collection.objects.link(obj)
        obj.location = AXIS @ Vector(xyz)
        if target:
            data.shape = 'RECTANGLE'
            data.size, data.size_y = w,h
            obj.rotation_euler = (AXIS @ Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
        else:
            data.shadow_soft_size = w
        data.color,data.energy = rgb,power
        return data
    sky = (.56,.785,1.)
    arc = (.19,.64,1.)
    fire = (1.,.208,.044)
    lamp('Bay | cold well',(-5,27,-3),(1,6,2),sky,7250,10,7)
    lamp('Bay | skylight slot',(12,23,11),(-6,11,-6),sky,3900,12,2)
    lamp('Bay | furnace rim',(-16,14,-12),(4,13,4),fire,4750,8,2)
    lamp('Bay | high crane return',(17,12,-8),(0,16,0),arc,1850,7,1.2)
    lamp('Bay | dispatch',(-25,16,6),(-28,12,6),(1.,.57,.26),580,11,.55)
    lamp('Bay | aperture',(0,34,0),(0,26,0),sky,5400,8,8)
    lamp('Pit | rake',(9,-17,9),(0,-5,-3),sky,10400,10,2.2)
    lamp('Pit | sidelight',(-14,-12,2),(0,-4,2),fire,6200,7,1.4)
    lamp('Pit | edge',(-4,-17,-14),(0,-4,0),arc,8000,9,2)
    lamp('Pit | reverse',(-6,2,-4),(6,-13,0),fire,9800,10,4)
    lamp('Bay | upper gallery return',(-11,20,-13),(-3,32,-16),(1.,.344,.105),4700,12,3)
    lamp('Bay | aperture bounce',(12,19,8),(14,30,0),sky,6900,11,4)
    lamp('Bay | gripper edge',(-9,14,7),(0,14,0),sky,1400,5,1)
    lamp('Bay | aisle',(-13,11,-15),(-27,14,-8),arc,2200,8,2)
    pulse = lamp('Heart | arc strike',(0,-16.6,0),None,(.16,.76,1.),1900,1.6)
    keys(pulse,'energy',((f['frame'],550+3900*math.exp(-((f['time']-132.345)*7)**2)) for f in frames))
    lamp('Pit | brushed ports',(-3,-22,1),(1,-4,1),sky,4600,11,9)
    lamp('Bay | vault lift',(3,18,-5),(2,28,1),(.28,.58,1.),3600,7,1)
    pigments = [(1,.018,.045),(1,.14,.012),(1,.64,.027),(.014,1,.49),(.024,.21,1.),(.385,.043,1.)]
    for i,rgb in enumerate(pigments):
        a=math.pi/6+i*math.pi/3
        x,z=math.sin(a),math.cos(a)
        lamp(f'Bank {i+1} | glass return',(20.86*x,-9.6,20.86*z),None,rgb,1830,1.)
        lamp(f'Bank {i+1} | slot',(15.3*x,3,15.3*z),(13*x,-8,13*z),sky if i%2 else fire,3300,5,1.2)


def camera(scene, collection, frames):
    lens = bpy.data.cameras.new('Reactor | captured vertical FOV')
    lens.sensor_fit = 'VERTICAL'
    lens.sensor_height = 24.
    lens.clip_start, lens.clip_end = frames[0]['clip']
    obj = bpy.data.objects.new('CAM_Reactor', lens)
    obj.rotation_mode = 'QUATERNION'
    collection.objects.link(obj)
    scene.camera = obj
    keys(obj, 'location', ((x['frame'], AXIS @ Vector(x['position'])) for x in frames))
    def exit_ramp(x):
        q = max(0.,min(1.,(x['time']-134.42)/.41))
        return q*q*(3-2*q)
    def fov(x):
        return x['fov']+11.5*exit_ramp(x)+6.3*math.exp(-((x['time']-128.45)/.53)**2)
    quaternions = []
    for x in frames:
        rotation = AXIS @ quaternion(x['quaternion'])
        rotation = rotation @ Quaternion((1,0,0),math.radians(4.2*exit_ramp(x)))
        if quaternions and quaternions[-1][1].dot(rotation) < 0:
            rotation.negate()
        quaternions.append((x['frame'], rotation))
    keys(obj, 'rotation_quaternion', quaternions)
    keys(lens, 'lens', ((x['frame'], 12/math.tan(math.radians(fov(x)) / 2)) for x in frames))
    return quaternions


def compositor(scene):
    group = bpy.data.node_groups.new('Reactor | linear finishing', 'CompositorNodeTree')
    group.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    scene.compositing_node_group = group
    g = Nodes(group,'CompositorNode')
    layers = g.node('RLayers')
    clean = g.node('Denoise','HDR denoise')
    bloom = g.node('Glare','Halation')
    bloom.inputs['Type'].default_value = 'Fog Glow'
    bloom.inputs['Threshold'].default_value = 1.35
    bloom.inputs['Strength'].default_value = 1.35
    bloom.inputs['Size'].default_value = .82
    streak = g.node('Glare','Lens | arc line')
    streak.inputs['Type'].default_value = 'Streaks'
    streak.inputs['Threshold'].default_value = 13.
    streak.inputs['Strength'].default_value = .16
    streak.inputs['Streaks'].default_value = 2
    streak.inputs['Fade'].default_value = .91
    sat = g.node('HueSat','Dye saturation')
    sat.inputs['Saturation'].default_value = 1.09
    output = group.nodes.new('NodeGroupOutput')
    chain = [layers,clean,bloom,streak,sat,output]
    for i,(a,b) in enumerate(zip(chain,chain[1:])):
        a.location = (-1300+i*260,100)
        g.plug(a.outputs['Image'],b.inputs['Image'])


def polish_animation():
    pools = (bpy.data.objects, bpy.data.cameras, bpy.data.lights, bpy.data.materials,
             bpy.data.worlds, bpy.data.shape_keys, bpy.data.node_groups)
    owners = [x for pool in pools for x in pool] + [
        x.node_tree for x in [*bpy.data.materials, *bpy.data.worlds] if x.node_tree]
    seen = set()
    for owner in owners:
        ad = owner.animation_data
        if not ad or not ad.action or not ad.action_slot:
            continue
        identifier = (ad.action.as_pointer(), ad.action_slot.handle)
        if identifier in seen:
            continue
        seen.add(identifier)
        for layer in ad.action.layers:
            for strip in layer.strips:
                channel = strip.channelbag(ad.action_slot)
                if channel is None:
                    continue
                for curve in channel.fcurves:
                    mode = 'CONSTANT' if curve.data_path.startswith('hide_') else 'LINEAR'
                    for point in curve.keyframe_points:
                        point.interpolation = mode


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    enable_match()
    capture = json.loads((DIRECTORY / 'reactor_capture.json').read_text(encoding='utf8'))
    scene = bpy.context.scene
    scene.name = 'Rainbow Factory | Reactor 127–135 s'
    scene.frame_start, scene.frame_end = 1, capture['count']
    scene['Timeline mapping'] = 'Song time = 127 + (frame − 1) / 30 seconds'
    scene['Capture samples'] = len(capture['frames'])
    scene['Source fog'] = f"FogExp2 density {capture['fog']['density']}"
    world = bpy.data.worlds.new('Reactor | #07121d')
    world.use_nodes = True
    world.node_tree.nodes.get('Background').inputs['Color'].default_value = (*capture['background'], 1)
    world.color = capture['background']
    scene.world = world
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    keys(scene.view_settings,'exposure',[(1,-.78),(55,-.78),(90,-.42),(116,-.45),(146,.12),(180,.12),(213,-.52),(220,-.63),(235,-1.27),(240,-1.27)])
    scene.render.film_transparent = False
    configure(scene,128,10)
    scene.render.resolution_x,scene.render.resolution_y = 1920,1080
    scene.render.filepath = '//lookdev_frames/frame_'
    scene.render.image_settings.color_depth = '16'
    world.node_tree.nodes.get('Background').inputs['Strength'].default_value = .52
    folders = {}
    for name in [*dict.fromkeys(COLLECTIONS.values()), 'Scene hierarchy', 'Lighting', 'Cameras']:
        folders[name] = bpy.data.collections.new(name)
        scene.collection.children.link(folders[name])
    camera(scene, folders['Cameras'], capture['frames'])

    objects = {}
    mesh_cache = {}
    with TemporaryDirectory(prefix='reactor_pack_', dir=DIRECTORY) as temp:
        library = SurfaceLibrary(capture, Path(temp))
        for identifier, row in capture['objects'].items():
            source = row['source'].rsplit(':', 1)[0]
            folder = COLLECTIONS.get(source, 'Scene hierarchy')
            name = row['name'] or f"{row['source'] or row['type']} | {identifier}"
            if 'light' in row:
                continue
            mesh = None
            dynamic_instances = None
            if 'geometry' in row:
                geo = capture['geometry'][str(row['geometry'])]
                mat_id = row['materials'][0]
                material_row = capture['materials'][str(mat_id)]
                mt = material_row['track']
                uniforms = mt[0]['value'].get('uniforms', {})
                if row['type'] == 'Points':
                    points = floats(geo['positions'][0]['value'], 3)
                    mesh = make_motes(name, points, library.surface(mat_id), material_row['size'])
                elif 'tint' in uniforms:
                    mesh = make_motes(name, np.zeros((1,3),dtype=np.float32),
                                      library.surface(mat_id), uniforms['size']*.038)
                elif 'instances' in row:
                    states = row['instances']['track']
                    if len(states) == 1:
                        mesh = combined_instances(name, geo, states[0]['value'], mat_id, library)
                    else:
                        dynamic_instances = states
                else:
                    mesh_key = (row['geometry'], tuple(row['materials']))
                    if mesh_key not in mesh_cache:
                        mesh_cache[mesh_key] = single_mesh(name, geo, [library.surface(i) for i in row['materials']])
                    mesh = mesh_cache[mesh_key]
            obj = bpy.data.objects.new(name, mesh)
            folders[folder].objects.link(obj)
            objects[int(identifier)] = obj
            obj['Three.js id'] = int(identifier)
            obj['Source'] = row['source']
            transform(obj, samples(row['transform']))
            visibility(obj, row['visible'])
            if mesh is not None and material_row.get('transparent') and material_row['type']=='MeshPhongMaterial':
                obj.modifiers.new('Laminated pane','SOLIDIFY').thickness = .035
            if mesh is not None and len(geo['positions']) > 1:
                key_morphs(obj, [(f, floats(v,3)) for f, v in samples(geo['positions'])])
            if mesh is not None and 'dyes' in uniforms:
                uv = floats(geo['uv'], 2)
                key_morphs(obj, [(f, funnel_shape(uv, v['uniforms'])) for f, v in samples(mt)])
            if mesh is not None and uniforms.get('riser'):
                riser_pulse(obj, geo, mt, folders[folder])
            if dynamic_instances is not None:
                matrices = [(f, instance_matrices(s)) for f,s in samples(dynamic_instances)]
                tints = floats(dynamic_instances[0]['value']['colors'],3)
                for index in range(row['instances']['count']):
                    color = tuple(tints[index])
                    cache = (row['geometry'], mat_id, color)
                    if cache not in mesh_cache:
                        mesh_cache[cache] = single_mesh(name, geo, [library.surface(mat_id, color)])
                    child = bpy.data.objects.new(f'{name} | particle {index:03}', mesh_cache[cache])
                    folders[folder].objects.link(child)
                    child.parent = obj
                    poses = []
                    for f, matrices_at_frame in matrices:
                        loc, rot, scale = Matrix(matrices_at_frame[index].tolist()).decompose()
                        poses.append((f, (*loc, rot.x, rot.y, rot.z, rot.w, *scale)))
                    transform(child, poses)
                    visibility(child, row['visible'])
    for identifier, obj in objects.items():
        parent = capture['objects'][str(identifier)]['parent']
        if parent is not None:
            obj.parent = objects[parent]
    roof(folders['Upper hall | control room'])
    lighting(folders['Lighting'],capture['frames'])
    compositor(scene)
    for time, label in [(127, 'Return'), (128.45, 'Gantry'), (130.019, 'Grating descent'), (130.68, 'Cable galleries'),
                        (132.345, 'Clamp / pulse'), (133.882, 'Blue loss'),
                        (134.12, 'Light well'), (134.43, 'Lock ring'), (134.85, 'Dispatch')]:
        scene.timeline_markers.new(label, frame=round(1 + (time-127)*30))
    polish_animation()
    scene.frame_set(161,subframe=.35)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                area.spaces.active.region_3d.view_perspective = 'CAMERA'
    print(f'Built {len(bpy.data.objects)} objects, {len(bpy.data.meshes)} meshes, '
          f'{len(bpy.data.materials)} materials, {len(bpy.data.images)} images', flush=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(DIRECTORY / 'reactor_127_135_lookdev.blend'), compress=True)


if __name__ == '__main__':
    main()
