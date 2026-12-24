"""Cycles camera renders from the live SOP bake. Run via Blender -b -P ... -- [frames]."""
import sys, argparse, time, json
from pathlib import Path
import numpy as np
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT/'out/cycles/lightlines'
sys.path.insert(0,str(Path(__file__).parent))
from lightlines_join import match
rail=json.loads((DEST/'rail.json').read_text())
args = argparse.ArgumentParser()
args.add_argument('--proof', action='store_true')
args.add_argument('--prism', action='store_true')
args.add_argument('--impact', action='store_true')
args.add_argument('--isolate-light',action='store_true')
args.add_argument('--snapshot', type=int)
args.add_argument('--samples', type=int, default=64)
args.add_argument('--force', action='store_true')
args.add_argument('frames', type=int, nargs='*')
opts = args.parse_args(sys.argv[sys.argv.index('--')+1:])
if opts.impact:
    opts.prism=True
    import lightlines_impact as impact
version=DEST/'impact' if opts.impact else DEST/'prism' if opts.prism else DEST
geo=(version if opts.impact else DEST)/'geo'
if opts.isolate_light and (not opts.prism or opts.proof or opts.snapshot):
    args.error('--isolate-light requires --prism at delivery resolution without a snapshot')
output = version/('beam' if opts.isolate_light else 'proof' if opts.proof else 'linear')
output.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
pref = bpy.context.preferences.addons['cycles'].preferences
pref.compute_device_type = 'OPTIX'
pref.refresh_devices()
for dev in pref.devices:
    dev.use = dev.type == 'OPTIX'
assert any(d.use for d in pref.devices)
cy = sc.cycles
cy.device = 'GPU'
cy.samples = 8 if opts.proof else opts.samples
cy.use_denoising = False
cy.max_bounces = 3
cy.diffuse_bounces = 1
cy.glossy_bounces = 2
cy.transparent_max_bounces = 16
cy.sample_clamp_indirect = 3.5
cy.use_adaptive_sampling = not opts.proof
cy.adaptive_threshold = .016
cy.adaptive_min_samples = 16
cy.seed = 18
render = sc.render
render.fps = 30
render.resolution_x = 1920
render.resolution_y = 1080
render.resolution_percentage = 50 if opts.proof else 100
render.filter_size = 1.22
render.image_settings.file_format = 'OPEN_EXR'
render.image_settings.color_depth = '16'
render.image_settings.color_mode = 'RGBA'
render.image_settings.exr_codec = 'ZIP'
sc.frame_start,sc.frame_end = 5246,5337
sc.world = bpy.data.worlds.new('Deep sapphire')
sc.world.color = (.002,.003,.012)
sc.world.use_nodes=True
sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.002,.003,.012,1.)
sc.view_settings.view_transform = 'Standard'
def link(name,data):
    o=bpy.data.objects.new(name,data)
    sc.collection.objects.link(o)
    return o
camera = sc.camera = link('CAM',bpy.data.cameras.new('CAM'))
camera.data.sensor_fit = 'HORIZONTAL'
camera.data.sensor_width = 36
camera.data.clip_start = .014 if opts.impact else .04
camera.data.clip_end = 300

def strip(name,xyz,aim,rgb,power,length):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.shape='RECTANGLE'
    lamp.size=length
    lamp.size_y=.48
    lamp.energy=power
    lamp.color=rgb
    ob=link(name,lamp)
    ob.location=xyz
    ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
strip('Top softbox',(0,8,5),(0,0,-2),(.63,.79,1),320,10)
strip('Stage left',(-8,2,3),(0,0,0),(1,.34,.18),128,5)
strip('Stage right',(8,0,1),(0,0,0),(.26,.42,1),200,7)

def surface(name,strength,metal=0,rough=.34,fade=False):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    mat.cycles.emission_sampling='NONE'
    nt=mat.node_tree
    nt.nodes.clear()
    node=nt.nodes.new
    wire=nt.links.new
    attr=node('ShaderNodeVertexColor')
    attr.layer_name='Light'
    attr.location=(-600,0)
    if metal:
        bs=node('ShaderNodeBsdfPrincipled')
        bs.inputs['Metallic'].default_value=metal
        bs.inputs['Roughness'].default_value=rough
        wire(attr.outputs['Color'],bs.inputs['Base Color'])
        wire(attr.outputs['Color'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=strength
    else:
        bs=node('ShaderNodeEmission')
        wire(attr.outputs['Color'],bs.inputs['Color'])
        bs.inputs['Strength'].default_value=strength
    bs.location=(-300,100)
    value=bs.outputs[0]
    if fade:
        trans=node('ShaderNodeBsdfTransparent')
        trans.location=(-300,-200)
        mix=node('ShaderNodeMixShader')
        wire(attr.outputs['Alpha'],mix.inputs[0])
        wire(trans.outputs[0],mix.inputs[1])
        wire(value,mix.inputs[2])
        value=mix.outputs[0]
    out=node('ShaderNodeOutputMaterial')
    out.location=(310,0)
    wire(value,out.inputs['Surface'])
    return mat

mats={
    'Conduit':[surface('Cold rolled tunnel',.27,.68,.21),surface('Ceramic indicators',.96)],
    'LETTERPRESS':[surface('Anodised ink',.59,.72,.23),surface('Ivory enamel',.91,.25,.34),
                   surface('Pin lights',2.25),surface('Lightlines',1.16),surface('Cut edge',1.31)],
    'SPECTRUM':[surface('Six colour emission',1.24),surface('Ribbon caustics',1.56)],
    'ATOMIZATION':[surface('Spindrift',2.18)],
    'REFRACTED_SPRAY':[surface('Edge jets',1.32,fade=True)]
}

if opts.prism:
    import lightlines_prism as prism
    beats={m['f']:m['kick'] for m in json.loads((DEST.parent/'houdini/test/line/motion.json').read_text())}
    nt=mats['SPECTRUM'][0].node_tree
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.location=(-580,240)
    tex.extension='EXTEND'
    coords=nt.nodes.new('ShaderNodeAttribute')
    coords.attribute_name='Ribbon UV'
    coords.location=(-850,240)
    nt.links.new(coords.outputs['Vector'],tex.inputs['Vector'])
    # Preserve coloured reflections while keeping the tunnel below the beam.
    path=nt.nodes.new('ShaderNodeLightPath')
    path.location=(-575,-75)
    gain=nt.nodes.new('ShaderNodeMath')
    gain.operation='MULTIPLY_ADD'
    gain.location=(-330,-145)
    gain.inputs[1].default_value=.99
    gain.inputs[2].default_value=.22
    nt.links.new(path.outputs['Is Camera Ray'],gain.inputs[0])
    emitter=next(n for n in nt.nodes if n.type=='EMISSION')
    nt.links.new(tex.outputs[0],emitter.inputs['Color'])
    nt.links.new(gain.outputs[0],emitter.inputs['Strength'])

def make(d,key,f):
    get=lambda k:d[key+'_'+k]
    pos,faces,cd=get('P'),get('poly'),get('Cd')
    alpha=np.ones(len(pos),np.float32)
    if key=='LETTERPRESS':
        part,word,rank=get('part'),get('word'),get('tier')
        ids=np.select([(part==2)&(word!=3),part==3,part==4,(part==0)&(word==3)&(rank==0)],[1,2,3,4],0)
    elif key=='Conduit':
        part=get('part')
        ids=((part==5)|((part>=3)&(cd.max(1)>.3))).astype(np.int32)
    elif key=='SPECTRUM':
        ids=(get('kind')!=0).astype(np.int32)
    else:
        ids=None
        if key=='REFRACTED_SPRAY':
            alpha=1-get('headfade')
    mesh=bpy.data.meshes.new(key)
    mesh.vertices.add(len(pos))
    mesh.vertices.foreach_set('co',np.ascontiguousarray(pos,np.float32).ravel())
    if opts.prism and key=='SPECTRUM':
        uv=mesh.attributes.new('Ribbon UV','FLOAT_VECTOR','POINT')
        uv.data.foreach_set('vector',np.ascontiguousarray(d['SPECTRUM_uv'],np.float32).ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set('vertex_index',faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,faces.shape[1],dtype=np.int32))
    for mat in mats[key]:
        mesh.materials.append(mat)
    if ids is not None:
        mesh.polygons.foreach_set('material_index',np.asarray(ids[faces[:,0]],np.int32))
    rgba=np.column_stack((cd,alpha))
    colour=mesh.color_attributes.new('Light','FLOAT_COLOR','POINT')
    colour.data.foreach_set('color',np.ascontiguousarray(rgba,np.float32).ravel())
    mesh.update()
    ob=link(key,mesh)
    if key in ('REFRACTED_SPRAY','ATOMIZATION'):
        ob.visible_glossy=False
        ob.visible_diffuse=False
    return ob

def write(file):
    render.filepath=str(file.with_suffix('.tmp.exr'))
    bpy.ops.render.render(write_still=True)
    Path(render.filepath).replace(file)

def shutter(f,ob,d):
    # The press changes topology as each word launches. Its vertices are
    # stable within one word, so sample the SOP motion word by word.
    ob.shape_key_add(name='Basis')
    p=d['LETTERPRESS_P']
    word=d['LETTERPRESS_word']
    for delta in (-1,1):
        with np.load(geo/f'{f+delta:05d}.npz') as adj:
            if 'LETTERPRESS_P' not in adj:continue
            src,which=adj['LETTERPRESS_P'],adj['LETTERPRESS_word']
        pt=p.copy()
        for w in np.intersect1d(word,which):
            pt[word==w]=src[which==w]
        key=ob.shape_key_add(name='Open' if delta<0 else 'Close',from_mix=False)
        key.data.foreach_set('co',pt.ravel())
        for step in (-1,0,1):
            key.value=float(step==delta)
            key.keyframe_insert(data_path='value',frame=f+step)
    ob.cycles.use_deform_motion=True
    sc.frame_set(f)

def frame(f):
    dest=output/f'{f:05d}.exr'
    if dest.exists() and not opts.force and not opts.proof and opts.snapshot!=f:
        return
    start=time.monotonic()
    sc.frame_set(f)
    with np.load(geo/f'{f:05d}.npz') as src:
        d=dict(src)
    if opts.prism:
        prism.prepare(d,f)
        img=bpy.data.images.new('Spectral fibres',prism.W,prism.H,float_buffer=True)
        img.colorspace_settings.name='Non-Color'
        img.pixels.foreach_set(prism.texture(d,f,beats[f]).ravel())
        img.update()
        tex.image=img
    if opts.impact and f>=5310:
        impact.through(d,f,rail.get(str(f)))
    elif str(f) in rail:
        match(d,f,rail[str(f)])
    camera.matrix_world=Matrix(d['cam'].tolist())
    camera.data.lens=float(d['focal'])*36/1920
    objects={key:make(d,key,f) for key in mats if key+'_P' in d}
    render.use_motion_blur=(5250<=f<=5265 or 5279<=f<=5284 or 5331<=f<=5335)
    if opts.impact:render.use_motion_blur=5274<=f<=5282
    if render.use_motion_blur:
        render.motion_blur_shutter=.39 if f>=5331 else .30
        cy.samples=8 if opts.proof else max(128,opts.samples)
        shutter(f,objects['LETTERPRESS'],d)
    else:
        cy.samples=8 if opts.proof else opts.samples
    render.film_transparent=False
    if opts.isolate_light:
        # Use the same subpixel coverage, depth, shutter, transparent jets
        # and camera response as the beauty render. Archive linear RGBA.
        render.film_transparent=True
        for key,ob in objects.items():
            ob.is_holdout=key in ('Conduit','LETTERPRESS')
    if f==opts.snapshot:
        if opts.prism:img.pack()
        bpy.ops.wm.save_as_mainfile(filepath=str(version/f'Lightlines_{f}.blend'),compress=True,copy=True)
    write(dest)
    # Preserve occlusion within the live type, as well as its illumination
    # and reflections, on the handles overlapping the neighbouring footage.
    if not opts.isolate_light and not opts.impact and (5250<=f<=5263 or 5328<=f<=5335) and 'LETTERPRESS' in objects:
        render.film_transparent=True
        for key,ob in objects.items():
            ob.visible_camera=key=='LETTERPRESS'
        write(output/f'{f:05d}_type.exr')
    for ob in objects.values():
        mesh=ob.data
        bpy.data.objects.remove(ob,do_unlink=True)
        bpy.data.meshes.remove(mesh)
    if opts.prism:
        bpy.data.images.remove(img)
    print('CYCLES LIGHTLINES',f,'seconds',round(time.monotonic()-start,2),flush=True)

for f in opts.frames or (range(5267,5335) if opts.impact else range(5246,5338)):
    frame(f)
