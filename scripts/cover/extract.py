"""Bake a pose of each production asset to an independent, editable collection."""
import bpy
from pathlib import Path
from mathutils import Matrix as M,Vector as V

OUT=Path(__file__).resolve().parents[2]/'out/cover'
STORM=OUT.parent/'cycles/storm'

def extract(name,src,f):
    bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    s.frame_set(f-s['Global first']+1)
    deps=bpy.context.evaluated_depsgraph_get()
    coll=bpy.data.collections.new(name)
    coll['Source']=str(src)
    coll['Song frame']=f
    offset=M.Identity(4)
    targets=[]
    if name=='Die':
        origin=s.objects['F04_T'].parent.matrix_world.translation
        offset=M.Translation(-V((origin.x,origin.y-.255,0)))
        targets=[o for o in s.objects if o.type=='MESH' and o.users_collection[0].name in ('studioInlays','studioType') and not o.hide_render]
    if name=='Field':
        targets=[o for o in s.objects if o.type=='MESH' and not o.hide_render and
                 (o.parent and o.parent.name.startswith('arena/field') or o.name.startswith(('Orchestra','Open ambulatory','Podium','Cavea','Media cavea','arena/colosseum | 55','Arcade | receding')))]
    if name=='Vortex':
        targets=[o for o in s.objects if o.type=='VOLUME' or o.name.startswith(('Port |','Vortex | Houdini'))]
    for o in targets:
        g=o.evaluated_get(deps)
        data=bpy.data.meshes.new_from_object(g,preserve_all_data_layers=True,depsgraph=deps) if o.type=='MESH' else o.data.copy()
        ob=bpy.data.objects.new('Art • '+o.name,data)
        coll.objects.link(ob)
        ob.matrix_world=offset@g.matrix_world
        if name=='Die':
            root=o
            while root.parent and not root.name.startswith('F0'):root=root.parent
            ob['Letter']=root.name
        if o.type=='VOLUME':
            data.filepath=str((STORM/'color/color_04138.vdb') if 'Dye' in o.name else STORM.parent/'houdini/vdb/master_mix/smoke_04131.vdb')
            assert Path(data.filepath).is_file()
            data.is_sequence=False
        for mat in data.materials:
            if mat and mat.node_tree:mat.node_tree.animation_data_clear()
    print(name,len(coll.objects),flush=True)
    bpy.data.libraries.write(str(OUT/(name+'.blend')),{coll},path_remap='ABSOLUTE',compress=True)
extract('Die',STORM/'sets/forge.blend',3257)
extract('Field',STORM/'sets/arena.blend',4588)
extract('Vortex',STORM/'source_04138.blend',4138)
