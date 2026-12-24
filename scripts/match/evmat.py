"""Bake selected 5eVMat layers into the existing Match-compatible PBR graphs."""
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import bpy
import bmesh
import numpy as np

import build_reactor as br
from finishes import packed, unit, grain


# Original texture paths in 5eVMat selected.blend. Read only these images.
MAPS = {
    'scuff': 'e03f5818d84f3e0b7beab195.jpg',   # 0036 scratch_04
    'score': 'a4e656a5874a3e4583230064.jpg',   # 0036 scratch_08
    'chip': 'd6796fb64cc16dce7bf0b547.png',    # 0082 JS-2 seamless
    'sheet': '770fa76d01f9e2bc82803596.jpg',   # 0110 BlackSheet
    'spin': '218086b6e7ab45a0d0d03561.jpg',    # 0150 metal_rot reflection
    'copper': 'dd08c6dfd0d095d48290781d.jpg',  # 0151 Old Copper
    'patina': 'a4d3f89d9bbea2be8dc70fe1.jpg',
    'pearl': '14b81ce9e560e2401bca2795.png',   # 0247 grain-normal
    'grip': '07a4bfe07dee2fd8bdd5fd58.jpg',    # 0314 diamond rubber
}


def relief(height):
    dx,dy = [np.roll(height,1,i)-np.roll(height,-1,i) for i in (1,0)]
    vec = np.dstack((dx,dy,np.full_like(dx,4)))
    return .5+.5*vec/np.linalg.norm(vec,axis=2,keepdims=True)


def turned(metal):
    # Remove the photographed four-lobe highlight. Average along each
    # concentric track, then separate cutter marks from the lighting ramp.
    n = len(metal)
    y,x = np.mgrid[:n,:n]-(n-1)*.5
    radius = np.rint(np.hypot(x,y)).astype(int)
    profile = np.bincount(radius.ravel(),metal.ravel())/np.maximum(1,np.bincount(radius.ravel()))
    smooth = np.convolve(np.pad(profile,8,mode='reflect'),np.ones(17)/17,'valid')
    return np.clip(unit((profile-smooth)[radius]),-2.4,2.4)


def maps(archive,folder,shot):
    def read(name,n=512,rgb=False):
        path = Path(folder)/MAPS[name]
        path.write_bytes(archive.read('Textures/'+path.name))
        im = bpy.data.images.load(str(path),check_existing=False)
        try:
            im.colorspace_settings.name = 'Non-Color'
            if not all(im.size):
                raise ValueError(path.name)
            im.scale(n,n)
            buf = np.empty(n*n*4,np.float32)
            im.pixels.foreach_get(buf)
            data = buf.reshape(n,n,4)[:,:,:3]
            return data if rgb else np.clip(unit(data.mean(axis=2)),-2.7,2.7)
        finally:
            bpy.data.images.remove(im)

    scuff,score,sheet = read('scuff'),read('score'),read('sheet')
    fine = grain(False)[0]
    # Concentrate wear in roughness, so fine scratches catch the moving key.
    yield 'cast','0036',.373+.029*fine+.034*scuff+.017*score,relief(.58*fine-.39*score),.112
    yield 'silver','0036',.292+.017*fine+.028*score+.018*scuff,relief(-score),.079
    yield 'graphite','0110',.384-.052*sheet+.021*scuff,relief(.32*fine-.24*score),.086
    yield 'sleeve','0110',.416-.044*sheet+.013*fine,relief(.35*fine-.15*scuff),.072
    if shot!='compute':
        yield 'ceramic','0247',.313+.015*fine,read('pearl',256,True),.076
    spin = turned(read('spin',1024))
    yield 'end','0150',.284+.046*spin,relief(spin),.133
    yield 'grip','0314',.508+.012*fine,read('grip',512,True),.51
    if shot=='compute':
        copper,patina = read('copper',1024),read('patina',1024)
        yield 'cooler','0151',.287+.043*patina-.027*copper,relief(copper-.34*patina),.105
        chip = read('chip',1024)
        yield 'board','0082',.307+.075*chip,relief(chip),.265


def adapt(mat,kind,images):
    sample,rough,normal,strength = images[kind]
    mat['5eVMat'] = sample
    mat['RF finish'] = kind
    tree = mat.node_tree
    p = next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED').inputs
    def plug(socket,img,x,y):
        node = socket.links[0].from_node if socket.is_linked else tree.nodes.new('ShaderNodeTexImage')
        assert node.type=='TEX_IMAGE'
        node.image = img
        node.location = x,y
        if not socket.is_linked:
            tree.links.new(node.outputs['Color'],socket)
    plug(p['Roughness'],rough,-615,110)
    if p['Normal'].is_linked:
        bump = p['Normal'].links[0].from_node
    else:
        bump = tree.nodes.new('ShaderNodeNormalMap')
        bump.location = -235,-195
        tree.links.new(bump.outputs['Normal'],p['Normal'])
    plug(bump.inputs['Color'],normal,-615,-235)
    bump.inputs['Strength'].default_value = strength
    if kind=='board':
        p['Metallic'].default_value = .42
        p['Coat Weight'].default_value = .28
        # The printed traces already occupy the first image slot.
        p['Base Color'].links[0].from_node.location = -615,465
    if kind=='grip':
        p['Metallic'].default_value = .045
        p['Coat Weight'].default_value = .035
    if kind=='cooler':
        # Keep the differences between the machined lands, fins and base.
        # Vary colour slightly across the same patina used for roughness.
        color = np.array(p['Base Color'].default_value[:3])
        values = np.empty(rough.size[0]*rough.size[1]*4,np.float32)
        rough.pixels.foreach_get(values)
        oxide = np.clip((values.reshape(rough.size[1],rough.size[0],4)[:,:,:1]-.287)/.1,-1,1)
        rgb = color*([1.15,1.21,1.26]-oxide*[.19,.13,.085])
        tint = packed('5eVMat | 0151 | '+mat.name,np.clip(rgb,0,1))
        plug(p['Base Color'],tint,-615,465)


def cylinders(mesh,geo,row,variants):
    # The source cylinders have independent cap vertices. Use a single
    # centred texture per circular end, while retaining the barrel UVs.
    pos,_,tex,normal = br.geometry(geo)
    axis = np.argmin(np.ptp(pos,axis=0))
    caps = np.abs(normal[:,axis])>.99
    if len(pos)<90:  # exclude the six-sided fasteners
        return
    if 'instances' in row:
        matrices = br.instance_matrices(row['instances']['track'][0]['value'])
        scales = np.linalg.norm(matrices[:,:3,:3],axis=1)
    else:
        scales = np.abs([row['transform'][0]['value'][7:]])
    extent = scales*np.ptp(pos,axis=0)
    diameter = np.delete(extent,axis,axis=1).mean(axis=1)
    collar = (diameter>.085)&(diameter<1.1)&(extent[:,axis]>.49*diameter)
    slots = np.empty(len(mesh.polygons),np.int32)
    mesh.polygons.foreach_get('material_index',slots)
    indices = np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get('vertex_index',indices)
    grip_faces = collar[indices[::3]//len(pos)]
    indices %= len(pos)
    on_cap = caps[indices.reshape(-1,3)].all(axis=1)
    turned_cap = np.zeros_like(on_cap)
    changed = False
    for slot in np.unique(slots):
        mat = mesh.materials[slot]
        kind = mat.get('RF finish')
        if kind in ('satin','brushed'):
            target = 'end'
            flip = (slots==slot)&on_cap
            turned_cap |= flip
        elif kind=='sleeve':
            target = 'grip'
            flip = (slots==slot)&grip_faces&~on_cap
        else:
            continue
        if not flip.any():
            continue
        if mat not in variants:
            variant = mat.copy()
            variant.name = f'MAT_{target}_'+mat.name.split('_')[-1]
            variant['RF finish'] = target
            variants[mat] = variant
        changed = True
        slots[flip] = len(mesh.materials)
        mesh.materials.append(variants[mat])
    if not changed:
        return
    mesh.polygons.foreach_set('material_index',slots)
    uv = np.empty((len(indices),2),np.float32)
    layer = mesh.uv_layers.active.uv
    layer.foreach_get('vector',uv.ravel())
    mask = np.repeat(turned_cap,3)
    uv[mask] = .5+.985*(tex[indices[mask]]-.5)
    layer.foreach_set('vector',uv.ravel())
    # Match emits an instance range per consecutive run. Re-group cap and
    # barrel triangles after insertion, retaining per-loop UVs and normals.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.sort(key=lambda f:f.material_index)
    bm.faces.index_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def apply_pack(scene,capture,archive):
    shot = capture.get('shot','reactor')
    images = {}
    with TemporaryDirectory(prefix='evmat_') as tmp, ZipFile(archive) as source:
        for kind,sample,rough,normal,strength in maps(source,tmp,shot):
            label = f'5eVMat | {sample} | {kind}'
            images[kind] = (sample,packed(label+' R',rough[:,:,None]),packed(label+' N',normal),strength)

    done,variants,selection = set(),{},{}
    for obj in scene.objects:
        if obj.type!='MESH' or obj.data in done:
            continue
        row = capture['objects'].get(str(obj.get('Three.js id')))
        if not row or 'geometry' not in row:
            continue
        mesh = obj.data
        done.add(mesh)
        geo = capture['geometry'][str(row['geometry'])]
        shape = geo['type']
        if shape=='CylinderGeometry' and any(m.get('RF finish') in ('brushed','satin','sleeve') for m in mesh.materials):
            cylinders(mesh,geo,row,variants)
        for mat in mesh.materials:
            kind = mat.get('RF finish')
            if kind=='copper' and mat.name.split('_')[-1].split('.')[0] in ('c17b51','cb7b4c','a76750','df9161'):
                kind = 'cooler'
            elif row['source'].startswith('compute/package.ts') and mat.name.startswith('Print | '):
                kind = 'board'
            if kind in images:
                selection[mat] = kind
    for mat,kind in selection.items():
        adapt(mat,kind,images)
    used = Counter(selection.values())
    for kind,(_,r,n,_) in images.items():
        if not used[kind]:
            bpy.data.images.remove(r)
            bpy.data.images.remove(n)
    scene['5eVMat'] = ', '.join(f'{images[k][0]} {k}' for k in sorted(used))
    print('RF 5eVMat',shot,used,flush=True)
