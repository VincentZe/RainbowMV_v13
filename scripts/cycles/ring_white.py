"""Cycles smoke and native camera-facing filaments, indexed by absolute song frame."""
import bpy,sys
import numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import OUT,film
fx=OUT/'houdini'
def lines(s,f):
 data=np.load(fx/'cache/vortex'/f'{f:05d}.npy')
 verts=[]; faces=[]; colors=[]
 eye=np.array(s.camera.matrix_world.translation)
 for k,count in enumerate([122,64,5,10,52,91]):
  ar=data[data[:,9]==k].reshape(-1,count,10)
  ar=ar[ar[:,:,7].max(axis=1)>.025]
  if not len(ar):continue
  xyz=ar[:,:,[0,2,1]].copy()
  xyz[:,:,1]*=-1
  side=np.cross(np.gradient(xyz,axis=1),eye-xyz)
  side/=np.maximum(np.linalg.norm(side,axis=2,keepdims=True),1.e-7)
  side*=.27*ar[:,:,6:7]*np.clip(ar[:,:,7:8]*1.55,0,1)
  ids=2*np.arange(len(ar)*count).reshape(-1,count)[:,:-1].ravel()+sum(len(v) for v in verts)
  faces.append(ids[:,None]+[0,1,3,2])
  verts.append(np.stack((xyz-side,xyz+side),axis=2).reshape(-1,3))
  rgb=(ar[:,:,3:6]*.75+.25)*ar[:,:,7:8]*[2.4,2.7,5,4,3,1.9][k]
  colors.append(np.repeat(rgb.reshape(-1,3),2,axis=0))
 old=bpy.data.objects.get('Vortex | Houdini filaments')
 if old:bpy.data.meshes.remove(old.data,do_unlink=True)
 if not verts:return
 mesh=bpy.data.meshes.new('Vortex ribbons')
 mesh.from_pydata(np.vstack(verts).tolist(),[],np.vstack(faces).tolist())
 rgb=np.vstack(colors)
 attr=mesh.color_attributes.new(name='Spectrum',type='FLOAT_COLOR',domain='POINT')
 attr.data.foreach_set('color',np.column_stack((rgb,np.ones(len(rgb)))).astype('f').ravel())
 obj=bpy.data.objects.new('Vortex | Houdini filaments',mesh)
 s.collection.objects.link(obj)
 obj.visible_shadow=False
 obj.visible_volume_scatter=False
 mat=bpy.data.materials.get('Vortex | cold glints')
 if not mat:
  mat=bpy.data.materials.new('Vortex | cold glints')
  mat.cycles.emission_sampling='NONE'
  tr=mat.node_tree
  tr.nodes.clear()
  attr=tr.nodes.new('ShaderNodeAttribute')
  attr.attribute_name='Spectrum'
  attr.location=(-460,0)
  glow=tr.nodes.new('ShaderNodeEmission')
  glow.location=(-200,0)
  tr.links.new(attr.outputs[0],glow.inputs[0])
  tr.links.new(glow.outputs[0],tr.nodes.new('ShaderNodeOutputMaterial').inputs[0])
 mesh.materials.append(mat)

def setup(s,v,neutral=False):
 c=s.cycles
 m=v.materials[0]
 c.use_denoising=False
 c.samples=1024;c.adaptive_min_samples=384;c.adaptive_threshold=.008

 p=m.node_tree.nodes['Principled Volume']
 p.inputs['Anisotropy'].default_value=-.25
 tr=m.node_tree
 def node(kind,x,y):
  n=tr.nodes.new('ShaderNode'+kind)
  n.location=x,y
  return n
 def connect(u,o,t,i): tr.links.new(u.outputs[o],t.inputs[i])
 if neutral:
  p.inputs['Emission Color'].default_value=(.78,.88,1.,1.)
 else:
  pos=node('NewGeometry',-1500,-560)
  rad=node('TexGradient',-1290,-560)
  rad.gradient_type='RADIAL'
  connect(pos,'Position',rad,0)
  ramp=node('ValToRGB',-980,-560)
  connect(rad,'Fac',ramp,0)
  cols=[(1,.012,.13),(.73,.01,1),(.012,.73,1),(.022,1,.29),(.9,1,.01),(1,.235,.012),(1,.036,.025)]
  cr=ramp.color_ramp
  cr.elements.remove(cr.elements[1])
  for i,h in enumerate((cols*2)+[cols[0]]):
   e=cr.elements[0] if i==0 else cr.elements.new(i/14)
   e.color=(*h,1)
  connect(ramp,0,p,'Emission Color')
 rho=tr.nodes['Attribute']
 power=node('Math',-790,-300)
 power.operation='POWER';power.inputs[1].default_value=4.1
 gate=node('MapRange',-1070,-320)
 gate.label='Emission density threshold'
 gate.interpolation_type='SMOOTHERSTEP'
 gate.inputs['From Min'].default_value=0.65
 gate.inputs['From Max'].default_value=3.45
 connect(rho,'Fac',gate,'Value')
 mask=node('Math',-790,-320)
 mask.operation='MULTIPLY'
 connect(rho,'Fac',mask,0)
 connect(gate,0,mask,1)
 power.location=(-570,-320)
 p.location=(-110,0)
 tr.nodes['Material Output'].location=(240,0)

 connect(mask,0,power,0)
 gain=node('Math',-365,-320)
 gain.operation='MULTIPLY';gain.inputs[1].default_value=.012 if neutral else .38
 connect(power,0,gain,0)
 connect(gain,0,p,'Emission Strength')
def frame(s,f,folder='even_mix'):
 s.frame_set(f-s['Global first']+1)
 v=next(o.data for o in s.objects if o.type=='VOLUME' and 'Inward smoke' in o.name)
 path=fx/'vdb'/folder/f'smoke_{f:05d}.vdb'
 if not path.is_file():raise FileNotFoundError(path)
 v.is_sequence=False
 v.filepath=str(path)
 lines(s,f)
 return v

if __name__=='__main__':
 bpy.ops.wm.open_mainfile(filepath=str(fx/'test/aniso_04138.blend'),load_ui=False,use_scripts=False)
 s=bpy.context.scene
 film.setup(s,1024,100)
 setup(s,frame(s,4138))
 preview='--preview' in sys.argv
 if preview:
  s.render.resolution_percentage=40
  s.cycles.samples=48
  s.cycles.adaptive_min_samples=24
 name='even_preview' if preview else 'even_04138'
 s.render.filepath=str(fx/'test'/(name+'.png'))
 if not preview:bpy.ops.wm.save_as_mainfile(filepath=str(fx/'test/even_04138.blend'),relative_remap=True,copy=True)
 bpy.ops.render.render(write_still=True)
