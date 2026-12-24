"""Build an editable 16:9 key art scene from the isolated production assets."""
from pathlib import Path
import math, sys, random
import bpy
from math import sin,cos,pi,radians as rad
from mathutils import Matrix as M,Vector as V
OUT=Path(__file__).resolve().parents[2]/'out/cover'
STORM=OUT.parent/'cycles/storm'
args=sys.argv[sys.argv.index('--')+1:]
name=args[0]
width=int(args[1])
samples=int(args[2])
near='--close' in args
hero=width>=3000
destination=OUT/'delivery' if hero else OUT
destination.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.name='Rainbow Factory | Singularity'
def collection(name):
    col=bpy.data.collections.new(name)
    s.collection.children.link(col)
    return col
def obj(col,name,data=None):
    o=bpy.data.objects.new(name,data)
    col.objects.link(o)
    return o
def asset(file,tag):
    with bpy.data.libraries.load(str(OUT/(file+'.blend'))) as (src,dst):
        dst.collections=[file]
    c=dst.collections[0]
    s.collection.children.link(c)
    c.name=tag
    root=obj(c,tag+' | Pose')
    for o in c.objects:
        if o!=root:o.parent=root
    return c,root
lights=collection('00 • Light rig')
art=collection('01 • Composition')
field,ring=asset('Field','02 • Stellarator')
clouds,storm=asset('Vortex','03 • Downward vortex')
if not near:typecase,die=asset('Die','04 • FACTORY | stamp dies')
def rot(a,axis='Z'):return M.Rotation(rad(a),4,axis)
def move(x,y,z):return M.Translation((x,y,z))
def size(a):return M.Scale(a,4)
cam=obj(art,'CAM | Cyclone',bpy.data.cameras.new('Key art'))
s.camera=cam
# Compose the lens off-axis. Camera space X and Y are in fractions of screen width.
cam.data.lens=36
cam.data.sensor_width=36
cx,cy=(.747,.502) if near else (.752,.488)
cam.data.shift_x=.5-cx
cam.data.shift_y=(cy-.5)*9/16
cam.data.clip_end=200
cam.data.passepartout_alpha=1
tilt=rot(32 if near else 26,'X')@rot(-37)
view=tilt@move(0,0,32.5 if near else 38)
cam.matrix_world=view
def screen(x,y,d):
    return view@move((x-cx)*d,(cy-y)*d*9/16,-d)
ring.matrix_world=rot(36 if near else 18)
storm.matrix_world=rot(102 if near else 112)@size(.79 if near else .838)@move(0,0,-4.35)
for o in clouds.objects:
    if o.type!='VOLUME': continue
    tree=o.active_material.node_tree
    if near:
        if 'Dye' in o.name:
            tree.nodes['Hue/Saturation/Value'].inputs['Saturation'].default_value=1.5
            tree.nodes['Math.009'].inputs[1].default_value=29
        else:
            tree.nodes['Math'].inputs[1].default_value=1.5
            tree.nodes['Math.002'].inputs[1].default_value=1.35
        continue
    if 'Dye' in o.name:
        o.data.filepath=str(STORM/'color/color_04181.vdb')
        tree.nodes['Math.006'].inputs[1].default_value=1.83
        tree.links.new(tree.nodes['Math.005'].outputs[0],tree.nodes['Math.009'].inputs[0])
        tree.nodes['Hue/Saturation/Value'].inputs['Saturation'].default_value=1.8
        tree.nodes['Math.009'].inputs[1].default_value=1.68
    else:
        tree.nodes['Math.001'].inputs[1].default_value=.34
        tree.nodes['Math.004'].inputs[1].default_value=.004
def light(name,p,t,rgb,w,extent,reach=0):
    l=bpy.data.lights.new(name,'AREA')
    ob=obj(lights,name,l)
    ob.location=p
    ob.rotation_euler=(V(t)-V(p)).to_track_quat('-Z','Y').to_euler()
    l.energy=w
    l.shape='RECTANGLE'
    l.size,l.size_y=extent
    l.color=rgb
    if reach:
        l.use_custom_distance=True
        l.cutoff_distance=reach
    return ob
light('01 | Silver',(-6,-8,17),(0,0,0),(.65,.83,1),1750,(11,5))
light('02 | Torch',(12,7,6),(0,0,0),(1,.19,.055),1100,(9,2))
light('03 | Rim',(-12,6,6),(0,0,0),(.24,.58,1),1050,(7,2))
light('04 | Kiss',(6,-3,5),(0,0,0),(1,.75,.63),200,(4,1))
light('05 | Copper',(2,10,-5),(0,0,0),(1,.36,.14),1150,(7,2))
if near:
    for l,watts in zip(lights.objects,[3200,1900,2400,470,2600]):l.data.energy=watts
s.world=bpy.data.worlds.new('Night shift')
s.world.color=(.017,.022,.041)
def texture(label,im,mat,power):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata([(-.5,-.5,0),(.5,-.5,0),(.5,.5,0),(-.5,.5,0)],[],[(0,1,2,3)])
    uv=mesh.uv_layers.new()
    for item,v in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):item.uv=v
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    nt=m.node_tree
    nt.nodes.clear()
    def node(kind,x,y=0):
        n=nt.nodes.new('ShaderNode'+kind)
        n.location=(x,y)
        return n
    img=node('TexImage',-730)
    img.image=bpy.data.images.load(str(OUT/im))
    img.image.pack()
    em=node('Emission',-375)
    em.inputs[1].default_value=power
    trans=node('BsdfTransparent',-375,-150)
    mix=node('MixShader',-120)
    if 'Overture' in label:
        sat=node('HueSaturation',-455,210)
        sat.inputs['Saturation'].default_value=1.42
        nt.links.new(img.outputs[0],sat.inputs['Color'])
        nt.links.new(sat.outputs[0],em.inputs[0])
    else:nt.links.new(img.outputs[0],em.inputs[0])
    nt.links.new(img.outputs[1],mix.inputs[0])
    nt.links.new(trans.outputs[0],mix.inputs[1])
    nt.links.new(em.outputs[0],mix.inputs[2])
    nt.links.new(mix.outputs[0],node('OutputMaterial',110).inputs[0])
    mesh.materials.append(m)
    plane=obj(art,label,mesh)
    plane.matrix_world=mat
    for key in ('shadow','diffuse','glossy','transmission','volume_scatter'):setattr(plane,'visible_'+key,False)
    return plane
def card(x,y,d,w,h,angle):
    return screen(x,y,d)@rot(angle)@M.Diagonal((w*d,h*d,1,1))
if not near:
    angle=6
    texture('Overture • RAINBOW','Overture.png',card(.310,.365,5,.60,.60*600/1920,angle),2.21)
    forge=screen(.314,.611,7.6)@rot(angle)@rot(16,'Y')@rot(-4,'X')
    die.matrix_world=forge@size(.877)@rot(-90,'X')
    def strip(name,pos,col,w,siz):
        light('Stamp | '+name,forge@V(pos),forge.translation,col,w,siz,6)
    strip('Top',(-1,2,1.9),(1,.86,.73),165,(4,1))
    strip('Line',(1.5,-1,1.2),(.5,.7,1),65,(3,.4))
    strip('Halo',(1,1,-.4),(1,.34,.07),95,(3,.5))
    strip('Fill',(-2,0,2),(.85,.93,1),55,(2,2))
    # Feather the rig behind the words. This transparent flag only affects primary rays.
    def flag():
        o=texture('Scrim • midnight','Overture.png',card(.5,.5,24,1.002,.564,0),1)
        nt=o.active_material.node_tree
        nodes=nt.nodes
        tex=next(n for n in nodes if n.type=='TEX_IMAGE')
        nodes.remove(tex)
        em=next(n for n in nodes if n.type=='EMISSION')
        em.inputs[0].default_value=(.0035,.005,.020,1)
        mix=next(n for n in nodes if n.type=='MIX_SHADER')
        uv=nodes.new('ShaderNodeTexCoord')
        uv.location=(-1470,225)
        def mathnode(op,x,y,a,b):
            n=nodes.new('ShaderNodeMath')
            n.operation=op
            n.location=x,y
            for i,v in enumerate([a,b]):
                if isinstance(v,(int,float)):n.inputs[i].default_value=v
                else:nt.links.new(v,n.inputs[i])
            return n.outputs[0]
        sep=nodes.new('ShaderNodeSeparateXYZ')
        sep.location=(-1270,215)
        nt.links.new(uv.outputs['UV'],sep.inputs[0])
        mapping=nodes.new('ShaderNodeMapRange')
        mapping.location=(-510,310)
        mapping.interpolation_type='SMOOTHERSTEP'
        for i,v in enumerate([.483,.694,.993,0]):mapping.inputs[i+1].default_value=v
        x=mathnode('ADD',-741,239,sep.outputs[0],mathnode('MULTIPLY',-960,0,sep.outputs[1],.013))
        chroma=nodes.new('ShaderNodeValToRGB')
        chroma.location=(-710,-150)
        ramp=chroma.color_ramp
        ramp.interpolation='EASE'
        ramp.elements[0].color=(.002,.004,.011,1)
        ramp.elements[1].color=(.006,.012,.056,1)
        ramp.elements.new(.28).color=(.004,.006,.025,1)
        ramp.elements.new(.66).color=(.025,.011,.061,1)
        nt.links.new(sep.outputs[1],chroma.inputs[0])
        nt.links.new(chroma.outputs[0],em.inputs[0])
        nt.links.new(x,mapping.inputs[0])
        nt.links.new(mapping.outputs[0],mix.inputs[0])
    flag()
# Re-use the forked star from starFlight as the tip of a winding in three dimensions.
sys.path.insert(0,str(Path(__file__).parent))
sys.dont_write_bytecode=True
import flight
orbit=collection('05 • Six strands')
flight.build(orbit,view,cx,cy)
if near:
    orbit.hide_render=True
    orbit.hide_viewport=True
    s['Title']='Overture + pressure, display-referred after AgX. See scripts/cover/pair.py'
# FINISH
r=s.render
r.engine='CYCLES'
pref=bpy.context.preferences.addons['cycles'].preferences
pref.compute_device_type='OPTIX'
pref.refresh_devices()
for device in pref.devices:device.use=device.type=='OPTIX'
assert any(d.use for d in pref.devices)
c=s.cycles
c.device='GPU'
c.samples=samples
c.use_denoising=True
c.denoiser='OPENIMAGEDENOISE'
c.denoising_use_gpu=True
c.max_bounces=6
c.diffuse_bounces=2
c.glossy_bounces=3
c.volume_bounces=0
c.sample_clamp_indirect=6
c.use_adaptive_sampling=hero
c.adaptive_min_samples=24
c.adaptive_threshold=.016
if hasattr(c,'volume_step_rate'):c.volume_step_rate=1. if hero else 3.
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=0
g=bpy.data.node_groups.new('Light spill • art print','CompositorNodeTree')
s.compositing_node_group=g
g.interface.new_socket(name='Image', in_out='OUTPUT',socket_type='NodeSocketColor')
plate=g.nodes.new('CompositorNodeRLayers')
plate.location=(-600,200)
def glow(im,threshold,strength,spread,x):
    node=g.nodes.new('CompositorNodeGlare')
    node.location=(x,200)
    node.inputs['Type'].default_value='Fog Glow'
    node.inputs['Strength'].default_value=strength
    node.inputs['Threshold'].default_value=threshold
    node.inputs['Size'].default_value=spread
    g.links.new(im,node.inputs['Image'])
    return node.outputs[0]
bloom=glow(plate.outputs[0],1.75,.39,.54,-300)
bloom=glow(bloom,3.5,.33,.78,-30)
out=g.nodes.new('NodeGroupOutput')
out.location=(260,200)
g.links.new(bloom,out.inputs[0])
r.resolution_x=width
r.resolution_y=width*9//16
r.resolution_percentage=100
r.image_settings.file_format='PNG'
r.image_settings.color_mode='RGB'
r.image_settings.color_depth='16' if hero else '8'
r.filepath=str(destination/(name+'.png'))
for screen_ui in bpy.data.screens:
    for area in screen_ui.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=13
            v.clip_end=300
if hero or '--save' in args:
    bpy.context.view_layer.update()
    if hero:
        import shutil
        for o in clouds.objects:
            if o.type!='VOLUME':continue
            src=Path(o.data.filepath)
            dest=destination/'volume'/src.name
            dest.parent.mkdir(exist_ok=True)
            if not dest.is_file():shutil.copyfile(src,dest)
            assert src.stat().st_size==dest.stat().st_size
            o.data.filepath='//volume/'+src.name
        for image in bpy.data.images:
            if image.source=='FILE' and image.users and not image.packed_file:image.pack()
        r.filepath='//'+name+'.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(destination/(name+'.blend')),compress=True,relative_remap=False)
    if hero:
        bpy.ops.wm.open_mainfile(filepath=str(destination/(name+'.blend')),load_ui=False,use_scripts=False)
        for v in bpy.data.volumes:
            assert Path(bpy.path.abspath(v.filepath)).is_file()
            print('Verified volume',v.filepath,flush=True)
        print('External assets',sorted(set(bpy.utils.blend_paths(absolute=True,packed=False))),flush=True)
bpy.ops.render.render(write_still=True)
if near:
    # A transparent, separable foreground. The same base plate is used in both editions.
    s=bpy.context.scene
    for col in s.collection.children:
        col.hide_viewport=col.hide_render=not col.name.startswith(('01','05'))
    s.render.film_transparent=True
    s.render.use_compositing=False
    s.render.image_settings.color_mode='RGBA'
    s.render.filepath=str(destination/(name+'_Orbit.png'))
    s.cycles.use_denoising=False
    s.cycles.samples=36 if hero else 9
    s.cycles.use_adaptive_sampling=False
    bpy.ops.render.render(write_still=True)
