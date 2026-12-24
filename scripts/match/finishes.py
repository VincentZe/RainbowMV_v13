"""Packed, object-locked finishes for the Match shots."""
from collections import Counter
from functools import lru_cache
import bpy
import numpy as np
import build_reactor as br


# Metallic, roughness, variation, clearcoat, albedo gain, normal strength, tile size.
# The armour reference's clean metal is around M .83 / R .30. Restrict its
# coarser, mottled texture to castings rather than giving it to every alloy.
FINISHES = {
    'cast':      (.76, .386, .050, .04, 1.07, .115, 1.64),
    'silver':    (.83, .309, .032, .06, 1.01, .055, 1.28),
    'graphite':  (.52, .445, .024, .08,  .73, .052, 1.12),
    'sleeve':    (.16, .422, .018, .12,  .59, .036,  .94),
    'ceramic':   (.12, .289, .016, .23,  .89, .024,  .97),
    'copper':    (.86, .281, .024, .06, 1.03, .043,  .88),
    'brushed':   (.89, .282, .030, .03, 1.04, .078, 1.16),
    'satin':     (.84, .314, .025, .05, 1.06, .056, 1.40),
    'badge':     (.22, .248, .011, .36, 1.00, .000,  .76),
    'wire':      (.12, .357, .000, .15,  .59, .000, 0),
    'conduit':   (.78, .298, .000, .09, 1.05, .000, 0),
}


def family(code):
    if code in ('050713','08131b','171926'):
        return 'sleeve'
    if code in ('111421','282f3d','38435b','32394b','202c40','08152a','343347'):
        return 'graphite'
    if code in ('dee1eb','d7ddd5','fff2d7'):
        return 'ceramic'
    if code in ('daad6c','c17b51','a76750','cb7b4c','df9161','c9956d','fff1c9','d0bfa2','9c662e'):
        return 'copper'
    if code in ('587380','a9b5ce','9ab3bc','aab9bc','ffffff','abb7b9','d4cdc1'):
        return 'silver'
    return 'cast'


def select(mat, geo, source):
    if not mat or not mat.name.startswith('Alloy | '):
        return None
    code = mat.name.split(' | ')[1]
    shape = geo['type']
    kind = family(code)
    if source.startswith('forge/emblem.ts') and shape in ('BufferGeometry','ExtrudeGeometry'):
        return 'badge'
    shader = next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    if not shader.inputs['Roughness'].is_linked and kind not in ('ceramic','copper'):
        return None  # preserve safety paint
    if shape in ('CylinderGeometry','LatheGeometry') and kind in ('cast','silver'):
        return 'brushed' if kind=='silver' else 'satin'
    # Smooth wire jackets and drawn conduit avoid broken reflections on
    # curved runs. Leave the printed legends and coloured light paths alone.
    if shape=='TubeGeometry' or (shape=='BufferGeometry' and geo.get('index') and geo.get('color')):
        if kind in ('sleeve','graphite'):
            return 'wire'
        if kind in ('silver','cast'):
            return 'conduit'
    return kind


def unit(field):
    return (field-field.mean()) / max(field.std(),1e-9)


@lru_cache(None)
def grain(directional):
    # Seamless frequency bands. Grain runs along U. Texture-space relief
    # and roughness share the same microstructure but not the cloud layer.
    n = 512
    rng = np.random.default_rng(4388+int(directional))
    f2 = (np.fft.fftfreq(n)*np.pi)**2
    def band(x,y):
        spectrum = np.fft.fft2(rng.normal(size=(n,n)))
        return unit(np.fft.ifft2(spectrum*np.exp(-2*(x*x*f2+y*y*f2[:,None]))).real)
    if directional:
        height = unit(.8*band(38,1.1)+.41*band(79,2.8)+.22*band(10,.69))
        field = unit(.82*height+.34*band(56,8)+.24*band(26,21))
    else:
        height = unit(.70*band(1.15,1.15)+.45*band(2.8,2.8)+.13*band(.58,.58))
        field = unit(.42*band(20,20)+.48*band(7,7)+.47*height+.26*band(2,2))
        field = unit(field+.11*(field**2-1))
    # OpenGL tangent-space normal in Blender's bottom-up pixel order.
    du,dv = [(np.roll(height,1,k)-np.roll(height,-1,k))*.5 for k in (1,0)]
    scale = .18/np.sqrt(np.mean(du**2+dv**2))
    normal = np.dstack((du*scale,dv*scale,np.ones_like(du)))
    normal /= np.linalg.norm(normal,axis=2,keepdims=True)
    return np.clip(field,-2.1,2.5),normal*.5+.5


def packed(label, values):
    h,w = values.shape[:2]
    image = bpy.data.images.new(label,w,h,alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h,w,4),np.float32)
    rgba[:,:,:3] = values
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image


def finish(mat,kind,tiles):
    code = mat.name.split(' | ')[1]
    metal,mean,sigma,coat,gain,strength,tile = FINISHES[kind]
    mat = mat.copy()
    mat.name = f'MAT_{kind}_{code}'
    mat['RF finish'] = kind
    tree = mat.node_tree
    shader = next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    inputs = shader.inputs
    rough = inputs['Roughness']
    if rough.is_linked:
        tree.nodes.remove(rough.links[0].from_node)
    rough.default_value = mean
    inputs['Metallic'].default_value = metal
    inputs['Coat Weight'].default_value = coat
    inputs['Coat Roughness'].default_value = .16 if kind=='badge' else .28
    rgb = np.minimum(np.asarray(inputs['Base Color'].default_value[:3])*gain,.98)
    inputs['Base Color'].default_value = (*rgb,1)
    mat.diffuse_color = (*rgb,1)
    mat.metallic,mat.roughness = metal,mean
    if not tile:
        return mat
    brush = kind in ('satin','brushed')
    field,normal = grain(brush)
    normal_name = 'mill' if brush else 'micro'
    if kind not in tiles:
        tiles[kind] = packed('RF | '+kind+' | roughness',(mean+sigma*field)[:,:,None])
    def texture(key,location):
        node = tree.nodes.new('ShaderNodeTexImage')
        node.location = location
        node.image = tiles[key]
        return node.outputs['Color']
    tree.links.new(texture(kind,(-410,220)),rough)
    if not strength:
        return mat
    if normal_name not in tiles:
        tiles[normal_name] = packed('RF | '+normal_name+' | normal',normal)
    bump = tree.nodes.new('ShaderNodeNormalMap')
    bump.location = (-240,-135)
    bump.inputs['Strength'].default_value = strength
    tree.links.new(texture(normal_name,(-600,-135)),bump.inputs['Color'])
    tree.links.new(bump.outputs['Normal'],inputs['Normal'])
    return mat


def spindle_uv(geo,row):
    # Mesh batches retain source vertex order even when the faces have
    # been sorted by material. Work on each part before the batch rotation.
    pos,_,tex,normal = br.geometry(geo)
    if 'instances' in row:
        transforms = br.instance_matrices(row['instances']['track'][0]['value'])
        size = np.linalg.norm(transforms[:,:3,:3],axis=1)
    else:
        size = np.array([row['transform'][0]['value'][7:]])
    axis = np.argmin(np.ptp(pos,axis=0))
    across = [i for i in range(3) if i!=axis]
    extent = size*np.ptp(pos,axis=0)
    diameter = extent[:,across].mean(axis=1)
    length = extent[:,axis]
    # Full repeats around the seam. Thin shafts are polished along the
    # stroke, while tanks and collars carry circumferential tool marks.
    pitch = np.clip(diameter*.35+.37,.46,1.58)
    repeats = np.maximum(1,np.round(np.pi*diameter/pitch))
    out = np.empty((len(size),len(pos),2),np.float32)
    out[:,:,0] = repeats[:,None]*tex[:,0]
    if geo['type']=='LatheGeometry':
        # The source V is an index into the cutting profile, not distance.
        profile = pos[tex[:,0]==0]
        steps = np.diff(profile,axis=0)[None,:,:]*size[:,None,:]
        dist = np.cumsum(np.linalg.norm(steps,axis=-1),axis=1)
        v = np.pad(dist,((0,0),(1,0)))
        out[:,:,1] = v[:,np.rint(tex[:,1]*(len(profile)-1)).astype(int)]/pitch[:,None]
    else:
        out[:,:,1] = tex[:,1]*(length/pitch)[:,None]
        axial = length>diameter*3
        out[axial] = out[axial,:,::-1]
        # Planar ends use their own circular UV islands, not the barrel wrap.
        cap = np.abs(normal[:,axis])>.99
        out[:,cap] = (tex[None,cap]-.5)*(diameter*1.9/pitch)[:,None,None]
    # Offset the grain on repeated fittings without breaking the wrap.
    out += (np.arange(len(size))[:,None,None]*np.array([.38197,.731]))%1
    return out.reshape(-1,2)


def surface_uv(mesh,geo,row,pitches):
    if not any(pitches) or not mesh.polygons:
        return
    layer = mesh.uv_layers.active or mesh.uv_layers.new(name='UVMap')
    faces = np.empty(len(mesh.polygons),np.int32)
    mesh.polygons.foreach_get('material_index',faces)
    lengths = np.empty(len(faces),np.int32)
    mesh.polygons.foreach_get('loop_total',lengths)
    tile = np.repeat(np.asarray(pitches,dtype=np.float32)[faces],lengths)
    select = tile>0
    indices = np.empty(len(mesh.loops),np.int32)
    mesh.loops.foreach_get('vertex_index',indices)
    uv = np.empty((len(indices),2),np.float32)
    layer.uv.foreach_get('vector',uv.ravel())
    if geo['type'] in ('CylinderGeometry','LatheGeometry'):
        coords = spindle_uv(geo,row)
        assert len(coords)==len(mesh.vertices)
        uv[select] = coords[indices[select]]
    elif geo['type']!='SphereGeometry':
        verts = np.empty((len(mesh.vertices),3),np.float32)
        mesh.vertices.foreach_get('co',verts.ravel())
        normal = np.empty((len(faces),3),np.float32)
        mesh.polygons.foreach_get('normal',normal.ravel())
        axis = np.repeat(np.argmax(np.abs(normal),axis=1),lengths)
        for i in range(2):
            uv[select,i] = verts[indices[select],(axis[select]+1+i)%3]/tile[select]
    assert np.isfinite(uv).all()
    layer.uv.foreach_set('vector',uv.ravel())
    mesh.update()


def refinish(scene,capture):
    tiles, finishes, done = {}, {}, set()
    stats = Counter()
    for obj in scene.objects:
        if obj.type!='MESH' or obj.data in done:
            continue
        row = capture['objects'].get(str(obj.get('Three.js id')))
        if not row or 'geometry' not in row:
            continue
        mesh = obj.data
        done.add(mesh)
        geo = capture['geometry'][str(row['geometry'])]
        pitches = [0]*len(mesh.materials)
        for slot,mat in enumerate(mesh.materials):
            kind = select(mat,geo,row['source'])
            if not kind:
                continue
            key = (mat,kind)
            if key not in finishes:
                finishes[key] = finish(mat,kind,tiles)
            mesh.materials[slot] = finishes[key]
            pitches[slot] = FINISHES[kind][-1]
            stats[kind] += 1
        surface_uv(mesh,geo,row,pitches)
    # Keep a tangent basis on untextured parts adjoining normal mapped ones.
    for mesh in done:
        if not mesh.uv_layers and mesh.materials:
            surface_uv(mesh,{'type':'BufferGeometry'}, {},[.35]*len(mesh.materials))
    print('RF FINISHES',stats,flush=True)
