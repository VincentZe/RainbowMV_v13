"""Build the Cycles sets from the full edit. No Match driver or user preferences required."""
import bpy
import gzip,json,math,sys
import numpy as np
from pathlib import Path
from tempfile import TemporaryDirectory
from mathutils import Quaternion, Vector
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OUT=ROOT/'out/cycles'
BASE=ROOT/'match_render'
sys.dont_write_bytecode=True
sys.path[:0]=[str(HERE),str(HERE.parent/'match'),str(BASE)]
import build_reactor as br
import machinery as kit
from reactor_materials import keys
from finishes import refinish
from evmat import apply_pack
from optics import fit_lamps
import film, surfaces, rigs, effects

def load(shot):
    with gzip.open(OUT/'capture'/(shot+'.json.gz')) as f:
        return json.load(f)

def pose(data):
    if data['shot']=='compute':
        br.AXIS = br.AXIS_INV = Quaternion()
        br.AXIS_MATRIX = np.eye(3,dtype=np.float32)
    else:
        br.AXIS=Quaternion((1,0,0),math.pi/2)
        br.AXIS_INV=br.AXIS.inverted()
        br.AXIS_MATRIX = np.array(((1.,0.,0.),(0.,0.,-1.),(0.,1.,0.)),dtype=np.float32)

def assemble(data):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    pose(data)
    s=bpy.context.scene
    shot=data['shot']
    s.name='Rainbow Factory | '+shot
    s.render.fps=30
    s.render.fps_base=1
    s.frame_start=1
    s.frame_end=data['count']
    s['Shot']=shot
    s['Global first']=data['first']
    s['Song seconds']='(frame - 1 + %d) / 30'%data['first']
    s.render.resolution_x,s.render.resolution_y=1920,1080
    s.render.film_transparent=shot in ('title','city','inspection')
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    world=bpy.data.worlds.new('Cool stage')
    world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.021,.035,.068,1)
    bg.inputs[1].default_value=.34
    s.world=world
    groups={}
    def folder(label):
        if label not in groups:
            groups[label]=bpy.data.collections.new(label)
            s.collection.children.link(groups[label])
        return groups[label]
    kit.camera(s,folder('COL_Cameras'),data)
    objects,cache={},{}
    with TemporaryDirectory(prefix=shot,dir=OUT/'state/tmp') as tmp:
        lib=surfaces.Library(data,Path(tmp))
        for k,row in data['objects'].items():
            label=row['source'].split('.')[0] or 'Structure'
            name=row['name'] or f'{label} | {k}'
            dest=folder(label)
            mesh=None
            if 'geometry' in row:
                mesh=surfaces.part(row,name,lib,cache,dest)
                if shot=='arena' and mesh and row['type'] in ('LineSegments','Points'): name=mesh.name
            elif 'light' in row:
                # Spectrum relays replace the single-colour WebGL bulbs.
                if name!='Inspection | die sweep': continue
                values=br.samples(row['light'])
                mesh=bpy.data.lights.new(name,'POINT')
                mesh.color=values[0][1]['color']
                mesh.shadow_soft_size=.058
                mesh.use_custom_distance=True
                mesh.cutoff_distance=values[0][1]['distance']
                scale=4*math.pi
                keys(mesh,'energy',((f,scale*v['intensity']) for f,v in values))
            obj=bpy.data.objects.new(name,mesh)
            dest.objects.link(obj)
            obj['Three.js id']=int(k)
            obj['Source']=row['source']
            objects[int(k)]=obj
            tr=br.samples(row['transform'])
            if shot=='compute':tr=[(f,v[:8]+[v[9],v[8]]) for f,v in tr]
            br.transform(obj,tr)
            br.visibility(obj,row['visible'])
            if 'geometry' in row:surfaces.animate(row,obj,lib,dest)
        for k,obj in objects.items():
            parent=data['objects'][str(k)]['parent']
            if parent is not None:obj.parent=objects[parent]
        fit_lamps(data,objects)
        if shot not in ('title','city'):
            refinish(s,data)
            apply_pack(s,data,BASE/'5eVMat.zip')
        surfaces.finish(s,lib,objects)
    rigs.illuminate(s,data,folder('COL_Lights'))
    effects.build(s,shot)
    br.compositor(s)
    film.setup(s)
    s.render.filepath='//../plates/'+shot+'/local_'
    br.polish_animation()
    f=round(30*film.picks[shot][0])-data['first']+1
    s.frame_set(max(1,min(s.frame_end,f)))
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='MATERIAL'
    return s

def build(shot):
    dst=OUT/'sets'
    dst.mkdir(parents=True,exist_ok=True)
    data=load(shot)
    print('BUILD',shot,flush=True)
    s=assemble(data)
    bpy.context.preferences.filepaths.save_version=0
    print('BUILT',shot,len(s.objects),len(bpy.data.materials),s.frame_end,flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dst/(shot+'.blend')),compress=True)
    return s

if __name__=='__main__':
    for job in sys.argv[sys.argv.index('--')+1:]:
        build(job)
