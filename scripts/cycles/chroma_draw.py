"""Dual VDB lighting lookdev. Preview only, never writes to delivery or the master."""
import sys, math
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
import ring_white as ring
from build import OUT,film

def add_dye(s,white):
    for obj in list(s.objects):
        if obj.active_material and obj.active_material.name.startswith('Reactor | silk vortex'):
            bpy.data.objects.remove(obj,do_unlink=True)
    vol=bpy.data.volumes.new('Chromatic inflow')
    obj=bpy.data.objects.new('Dye | under lip',vol)
    s.collection.objects.link(obj)
    obj.matrix_world=white.matrix_world.copy()
    m=bpy.data.materials.new('Six feeds | scattered light')
    vol.materials.append(m)
    m.cycles.emission_sampling='NONE'
    tr=m.node_tree
    tr.nodes.clear()
    def node(kind,x,y):
        n=tr.nodes.new('ShaderNode'+kind)
        n.location=x,y
        return n
    def put(v,sock):
        if isinstance(v,(int,float)):sock.default_value=v
        else:tr.links.new(v,sock)
    def calc(op,a,b,x,y):
        n=node('Math',x,y)
        n.operation=op
        put(a,n.inputs[0]);put(b,n.inputs[1])
        return n.outputs[0]
    attr=node('Attribute',-1180,420)
    attr.attribute_name='density'
    gain=node('Value',-1180,540)
    gain.label='Dye feed'
    d=calc('MULTIPLY',attr.outputs['Fac'],gain.outputs[0],-940,500)
    # Axiom advects a vector grid. No position, gradient, hue clock or noise in the material.
    pigment=node('Attribute',-990,-90)
    pigment.attribute_name='Cd'
    pigment.label='Emitter RGB / advected'
    boost=node('HueSaturation',-665,-75)
    boost.inputs['Saturation'].default_value=.935
    normal=node('VectorMath',-810,-80)
    normal.operation='NORMALIZE'
    put(pigment.outputs['Vector'],normal.inputs[0])
    put(normal.outputs[0],boost.inputs['Color'])
    p=node('VolumePrincipled',-41,480)
    p.inputs['Density Attribute'].default_value=''
    p.inputs['Anisotropy'].default_value=-.25
    mask=calc('SUBTRACT',d,.014,-755,470)
    cutoff=calc('MAXIMUM',mask,0,-557,486)
    # Optical density rolls off in the packed core. Heat is a separate
    # simulation scalar, not a colour or a blackbody temperature in Kelvin.
    limit=calc('MULTIPLY',cutoff,.39,-575,758)
    denom=calc('ADD',limit,1.,-368,758)
    scattering=calc('DIVIDE',cutoff,denom,-378,480)
    put(calc('MULTIPLY',scattering,4.14,-172,541),p.inputs['Density'])
    heat=node('Attribute',-1200,15)
    heat.attribute_name='temperature'
    heat.label='Axiom temperature'
    knee=node('MapRange',-945,156)
    knee.interpolation_type='SMOOTHERSTEP'
    knee.inputs['From Min'].default_value=.08
    knee.inputs['From Max'].default_value=2.6
    knee.inputs['To Min'].default_value=.18
    knee.inputs['To Max'].default_value=.93
    put(heat.outputs['Fac'],knee.inputs[0])
    hot=calc('MULTIPLY',scattering,knee.outputs[0],-395,238)
    put(calc('MULTIPLY',hot,.43,-173,266),p.inputs['Emission Strength'])
    put(boost.outputs[0],p.inputs['Color'])
    put(boost.outputs[0],p.inputs['Emission Color'])
    put(p.outputs[0],node('OutputMaterial',285,476).inputs['Volume'])
    return vol,gain.outputs[0]

def prepare(s):
    smoke=next(o for o in s.objects if o.type=='VOLUME' and 'Inward smoke' in o.name)
    import vent_liner
    vent_liner.build(s)
    ring.setup(s,smoke.data,neutral=True)
    tree=smoke.active_material.node_tree
    density=tree.nodes['Principled Volume'].inputs['Density']
    scale=tree.nodes.new('ShaderNodeMath')
    scale.operation='MULTIPLY'
    scale.location=(-355,110)
    scale.inputs[1].default_value=.31
    if density.is_linked:tree.links.new(density.links[0].from_socket,scale.inputs[0])
    else:scale.inputs[0].default_value=density.default_value
    tree.links.new(scale.outputs[0],density)
    dye,gain=add_dye(s,smoke)
    def frame(f):
        s.frame_set(f-s['Global first']+1)
        ring.lines(s,f)
        lines=bpy.data.objects.get('Vortex | Houdini filaments')
        if lines:
            # Keep the glints while exposing the smoke between them.
            glow=next(n for n in lines.active_material.node_tree.nodes if n.type=='EMISSION')
            glow.inputs['Strength'].default_value=.42
        # Keep the camera clock independent of the longer white plume.
        source=f-round(max(0,f-4108)*.22)
        smoke.hide_render=source<4065
        if not smoke.hide_render:
            smoke.data.is_sequence=False
            smoke.data.filepath=str(ring.fx/'vdb/master_mix'/f'smoke_{source:05d}.vdb')
        dye.filepath=str(ring.fx/'vdb/storm_detail'/f'color_{f:05d}.vdb')
        for v in [dye]+([] if smoke.hide_render else [smoke.data]):
            v.grids.load()
            assert 'density' in v.grids and not v.grids.error_message,(v.filepath,v.grids.error_message)
        gain.default_value=1+.32*sum(math.exp(-((f/30-t)*10)**2) for t in (137.15,138.497))
        assert 'Cd' in dye.grids and 'temperature' in dye.grids
    return frame

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    dst=OUT/'motion'
    dst.mkdir(exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=str(ring.fx/'test/aniso_04138.blend'),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    draft="draft" in args
    if draft:args.remove("draft")
    film.setup(s,256,45 if draft else 75)
    frame=prepare(s)
    s.cycles.samples=64 if draft else 768
    s.cycles.adaptive_min_samples=32 if draft else 384
    save='save' in args
    if save:args.remove('save')
    # Soft raking key for the upper lobes, keep the inner drop in shadow.
    s.cycles.volume_step_rate=.52
    s.cycles.volume_max_steps=2048
    s.cycles.volume_bounces=2
    for light in s.objects:
        if light.type=='LIGHT':
            light.data.volume_factor=.86 if light.name.startswith('Smoke grazing light') else .46
    vent='vent' in args
    if vent:
        args.remove('vent')
        from mathutils import Vector
        probe=bpy.data.objects.new('Detail | port',bpy.data.cameras.new('Outlet'))
        s.collection.objects.link(probe)
        probe.data.lens=37.
        probe.location=(1.8,-3.4,1.38)
        probe.rotation_euler=(Vector((0,-9.95,3.85))-probe.location).to_track_quat('-Z','Y').to_euler()
        s.camera=probe
        key=bpy.data.lights.new('Inspection light','AREA')
        key.energy=390
        key.shape='DISK'
        key.size=2.5
        lamp=bpy.data.objects.new('Slot check | work light',key)
        s.collection.objects.link(lamp)
        lamp.location=(-1.8,-6.71,1.3)
        lamp.rotation_euler=(Vector((0,-9.95,3.7))-lamp.location).to_track_quat('-Z','Y').to_euler()
    solo='solo' in args
    if solo:
        args.remove('solo')
        # No mesh / light tree sampling of the isolated self-luminous VDB.
        bpy.data.objects['Dye | under lip'].active_material.cycles.emission_sampling='NONE'
        s.cycles.samples=1280
        s.cycles.adaptive_min_samples=768
        s.render.use_motion_blur=False
        s.render.use_persistent_data=False
    if draft:
        s.cycles.samples=96
        s.cycles.adaptive_min_samples=48
    if 'section' in args:
        args.remove('section')
        from mathutils import Vector
        for obj in list(s.objects):
            if obj.type not in ('VOLUME','CAMERA','LIGHT'):
                obj.hide_render=True
                for r in ('camera','shadow','diffuse','glossy','transmission','volume_scatter'):
                    setattr(obj,'visible_'+r,False)
        cam=bpy.data.objects.new('Section | dye',bpy.data.cameras.new('Orthographic'))
        s.collection.objects.link(cam)
        cam.data.type='ORTHO'
        cam.data.ortho_scale=40.
        cam.location=(0,-44,-2.4)
        cam.rotation_euler=Vector((0,1,0)).to_track_quat('-Z','Y').to_euler()
        s.camera=cam
        film.setup(s,384,75)
        s.cycles.adaptive_min_samples=192
        s.cycles.use_denoising=False
    for f in map(int,args):
        frame(f)
        section=s.camera.name.startswith('Section')
        if solo:
            next(o for o in s.objects if 'Inward smoke' in o.name).hide_render=True
        if solo or section:
            lines=bpy.data.objects.get('Vortex | Houdini filaments')
            if lines:lines.hide_render=True
        s.render.filepath=str(dst/(('storm_side' if section else 'outlet' if vent else 'dense_solo' if solo else 'dense_mix')+f'_{f:05d}.png'))
        if save and f==4138 and not (solo or section):
            bpy.ops.wm.save_as_mainfile(filepath=str(dst/'RF_Storm_04138.blend'),relative_remap=True,copy=True)
        bpy.ops.render.render(write_still=True)
