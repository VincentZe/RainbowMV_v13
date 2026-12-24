"""Map a dark physical carrier + segmented optics onto the original lamp parts."""
import numpy as np
import bpy
import build_reactor as br
from reactor_materials import generated_image


def optics(rgb):
    # Lower half: a round lens with a retaining ring. Upper: a microprismatic
    # diffuser, gaps for splice plates, and an offset row of service LEDs.
    y, x = np.mgrid[0:256, 0:1024].astype(np.float32)
    x, y = (x+.5)/1024, (y+.5)/128
    r = np.hypot(x-.5, y-.5)
    lens = .74*np.exp(-(r/.217)**6) + .16*np.exp(-((r-.31)/.024)**2)
    v = y-1.5
    rail = .78*np.exp(-((v+.064)/.108)**6) + .16*np.exp(-((v-.115)/.019)**2)
    cell = x*48 % 1
    prism = .76+.24*np.cos(np.pi*(cell-.5))**2
    led = np.exp(-((x*16%1-.5)/.21)**6-((v-.292)/.057)**4)
    gap = (np.abs((x*4)%1-.5)<.465) & (x>.025) & (x<.975)
    stripe = prism*rail*gap + .64*led*(x>.08)*(x<.92)
    strength = np.where(y<1,lens,stripe)
    rgba = np.ones((*x.shape,4), np.float32)
    rgba[:,:,:3] = strength[:,:,None]*np.asarray(rgb)
    code = ''.join(f'{round(255*c):02X}' for c in rgb)
    return generated_image('Optic | '+code, rgba)


def map_optics(mesh, geo, instance):
    # A single batch may contain vertical/horizontal bars plus buttons, with
    # arbitrary object rotations. Project UVs in each part's original axes.
    vertices, _, uv, normal = br.geometry(geo)
    transforms = br.instance_matrices(instance)[:,:3,:3]
    scales = np.linalg.norm(transforms,axis=1)
    assert len(mesh.vertices) == len(vertices)*len(transforms)
    coords = np.zeros((len(transforms),len(vertices),2),np.float32)
    if geo['type'] == 'BoxGeometry':
        size = np.ptp(vertices, axis=0)
        pos = (vertices - vertices.min(axis=0)) / size
        scales *= size
        # Each side has its own vertices, including the 3x3 rolled edges.
        for face in range(6):
            sl = slice(face*len(pos)//6,(face+1)*len(pos)//6)
            a,b = [k for k in range(3) if k != face//2]
            flip = (scales[:,a] < scales[:,b])[:,None]
            aspect = np.maximum(scales[:,a],scales[:,b])/np.maximum(1e-8,np.minimum(scales[:,a],scales[:,b]))
            long = aspect > 2.1
            repeat = np.clip(np.round(aspect/22),1,48)
            coords[:,sl,0] = np.where(flip,pos[sl,b],pos[sl,a])*repeat[:,None]
            coords[:,sl,1] = (np.where(flip,pos[sl,a],pos[sl,b])+long[:,None])*.5
            cap = scales[:,face//2] > 2*np.maximum(scales[:,a],scales[:,b])
            coords[cap,sl] = 0
    else:
        coords[:] = uv
        # The cylinder cap UVs already describe a round lens. Sidewalls get
        # a continuous narrow hoop, or axial fibres on long pipes.
        axis = np.argmin(np.ptp(vertices,axis=0))
        shell = abs(normal[:,axis]) < .5
        radius = scales[:,(axis+1)%3]
        height = scales[:,axis]
        for i,(r,h) in enumerate(zip(radius,height)):
            if h>r*3:
                coords[i,shell,0] = uv[shell,1]*np.clip(round(h/(r*12)),1,32)
                coords[i,shell,1] = uv[shell,0]*4 + 1
            else:
                coords[i,shell,0] *= np.clip(round(2*np.pi*r/(h*20)),1,48)
                coords[i,shell,1] += 1
        coords[:,:,1] *= .5
    indices = np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get('vertex_index', indices)
    layer = mesh.uv_layers.active or mesh.uv_layers.new(name='UVMap')
    layer.uv.foreach_set('vector', coords.reshape(-1,2)[indices].ravel())
    mesh.update()


def fit_lamps(capture, objects):
    cache, atlas, done = {}, {}, set()
    count = 0
    for key,row in capture['objects'].items():
        if 'instances' not in row or len(row['instances']['track'])!=1:
            continue
        mat = capture['materials'][str(row['materials'][0])]
        geo = capture['geometry'][str(row['geometry'])]
        if mat['type']!='MeshBasicMaterial' or mat.get('map') or geo['type'] not in ('BoxGeometry','CylinderGeometry'):
            continue
        obj = objects.get(int(key))
        if obj is None or not obj.data or obj.data in done:
            continue
        mesh = obj.data
        done.add(mesh)
        map_optics(mesh, geo, row['instances']['track'][0]['value'])
        count += row['instances']['count']
        for slot, old in enumerate(mesh.materials):
            if not old.name.startswith('Emitter'):
                continue
            if old not in cache:
                rgb = tuple(np.clip(old.diffuse_color[:3],0.,1.))
                if rgb not in atlas:
                    atlas[rgb] = optics(rgb)
                panel = bpy.data.materials.new('Recess | '+old.name[10:])
                panel.use_nodes = True
                p = panel.node_tree.nodes.get('Principled BSDF')
                p.inputs['Base Color'].default_value = (.038,.054,.073,1.)
                p.inputs['Roughness'].default_value = .285
                p.inputs['Metallic'].default_value = .74
                im = panel.node_tree.nodes.new('ShaderNodeTexImage')
                im.location = (-625,-115)
                im.image = atlas[rgb]
                panel.node_tree.links.new(im.outputs['Color'],p.inputs['Emission Color'])
                p.inputs['Emission Strength'].default_value = 3.4
                panel.diffuse_color = (*rgb,1.)
                cache[old] = panel
            mesh.materials[slot] = cache[old]
    print('OPTICS', count, 'components,', len(atlas), 'packed finishes',flush=True)


def fibre(rgb, cache):
    key = tuple(rgb)
    if key not in cache:
        y,x = np.mgrid[:128,:1024].astype(np.float32)
        u = (x+.5)/1024
        v = ((y+.5)/128*5+.035*np.sin(12*np.pi*u))%1
        glow = .065+.63*np.exp(-((v-.45)/.156)**4)+.25*np.exp(-((v-.74)/.036)**2)
        glow *= (.84+.16*np.cos(144*np.pi*u)**2)*np.where(u*12%1<.034,.12,1.)
        rgba = np.ones((*x.shape,4),np.float32)
        rgba[:,:,:3] = glow[:,:,None]*np.array(rgb)
        cache[key] = generated_image('Fibre | etched sleeve',rgba)
    return cache[key]


def sleeve(mat, image, rgb):
    nodes = mat.node_tree.nodes
    nodes.clear()
    out = nodes.new('ShaderNodeOutputMaterial')
    out.location = (365,60)
    p = nodes.new('ShaderNodeBsdfPrincipled')
    p.inputs['Base Color'].default_value = (*(.023+.14*np.asarray(rgb)),1.)
    p.inputs['Metallic'].default_value = .45
    p.inputs['Roughness'].default_value = .21
    p.inputs['Coat Weight'].default_value = .36
    tex = nodes.new('ShaderNodeTexImage')
    tex.location = (-350,30)
    tex.image = image
    mat.node_tree.links.new(tex.outputs['Color'],p.inputs['Emission Color'])
    mat.node_tree.links.new(p.outputs[0],out.inputs['Surface'])
    return p.inputs['Emission Strength']
