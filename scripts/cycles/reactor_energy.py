"""Houdini collider export, native VDB lookdev and isolated Cycles plates."""
import math
import sys
from pathlib import Path
import bpy


sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import OUT,film

FX=OUT/'houdini'
BLEND=OUT/'sets/reactor_siphon.blend'
VDB=FX/'vdb/spiral'
PLATES=OUT/'revised/reactor_siphon'


def colliders():
    bpy.ops.object.select_all(action='DESELECT')
    objects=[o for o in s.objects if o.type=='MESH' and ('reactor/hatch' in o.name or
             o.name.split(' | ')[-1] in ['1818','1978','1979','2699'])]
    assert len(objects)==22
    for obj in objects:obj.select_set(True)
    bpy.ops.wm.alembic_export(filepath=str(FX/'setup/hatch.abc'),start=387,end=473,
        selected=True,flatten=True,uvs=False,normals=False,as_background_job=False)


def material(name):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    tree.nodes.clear()
    def add(kind,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=x,y
        return n
    return m,add,tree.links.new,add('OutputMaterial',500,0)


def smoke():
    vol=bpy.data.volumes.new('Spiral | density and Cd')
    vol.filepath=str(VDB/'siphon_04065.vdb')
    vol.is_sequence=True
    vol.sequence_mode='CLIP'
    vol.frame_start=4065-base
    vol.frame_duration=183
    vol.frame_offset=4064
    obj=bpy.data.objects.new('Inward smoke | 04065-04247',vol)
    fx.objects.link(obj)
    obj.rotation_euler.x=math.pi*.5
    m,add,link,out=material('Siphon | luminous smoke')
    p=add('VolumePrincipled',165,100)
    tint=add('Attribute',-510,160)
    tint.attribute_name='Cd'
    rho=add('Attribute',-510,-130)
    rho.attribute_name='density'
    intensity=add('Math',-190,-170)
    intensity.operation='MULTIPLY'
    intensity.inputs[1].default_value=16.
    contrast=add('Math',-320,-335)
    contrast.operation='POWER'
    contrast.inputs[1].default_value=1.48
    link(rho.outputs['Fac'],contrast.inputs[0])
    link(contrast.outputs[0],intensity.inputs[0])
    p.inputs['Color'].default_value=(.025,.025,.025,1)
    link(tint.outputs['Color'],p.inputs['Emission Color'])
    link(intensity.outputs[0],p.inputs['Emission Strength'])
    p.inputs['Density'].default_value=7.
    p.inputs['Absorption Color'].default_value=(0,0,0,1)
    p.inputs['Density Attribute'].default_value='density'
    p.inputs['Anisotropy'].default_value=.24
    link(p.outputs[0],out.inputs['Volume'])
    vol.materials.append(m)
    return obj


def draw(f,path):
    s.frame_set(f-base)
    path.mkdir(exist_ok=True,parents=True)
    s.render.filepath=str(path/f'{f:05d}.png')
    bpy.ops.render.render(write_still=True)
    print('EXPOSED',f,flush=True)


args=sys.argv[sys.argv.index('--')+1:]
job=args[0]
bpy.ops.wm.open_mainfile(filepath=str(BLEND if job=='render' else OUT/'sets/reactor.blend'),load_ui=False,use_scripts=False)
s=bpy.context.scene
base=s['Global first']-1
if job=='abc':
    colliders()
elif job=='render':
    import ring_white
    film.setup(s,64,100)
    for f in range(3946,4005):
        if not (PLATES/f'{f:05d}.png').exists():draw(f,PLATES)
    bpy.ops.wm.open_mainfile(filepath=str(FX/'test/aniso_04138.blend'),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    base=s['Global first']-1
    film.setup(s,1024,100)
    output=OUT/'revised/reactor_even'
    prepared=False
    for f in range(4065,4248):
        if (output/f'{f:05d}.png').exists():continue
        v=ring_white.frame(s,f)
        if not prepared:
            ring_white.setup(s,v)
            prepared=True
        draw(f,output)
else:
    fx=bpy.data.collections.new('RF | Siphon')
    s.collection.children.link(fx)
    smoke_obj=smoke()
    import reservoir_beams
    reservoir_beams.install(s)
    s.frame_set(4138-base)
    dg=bpy.context.evaluated_depsgraph_get()
    grids=smoke_obj.evaluated_get(dg).data.grids
    grids.load()
    print('GRIDS',grids.frame_filepath,[(g.name,g.data_type) for g in grids],flush=True)
    assert '04138' in grids.frame_filepath and 'Cd' in grids and 'density' in grids
    film.setup(s,64,100)
    s.frame_preview_start=3945-base
    s.frame_preview_end=4247-base
    s.use_preview_range=True
    s.render.filepath=str(PLATES/'local/')
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),relative_remap=True)
    film.setup(s,12,50)
    for f in [int(a) for a in args[1:]]:draw(f,FX/'test'/job)
