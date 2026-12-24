from under_ring import hou,OUT,NET,checked
import sys
even='--even' in sys.argv
fine='--fine' in sys.argv or even
raw='RF_Axiom_Fine_Raw.hip' if fine and '--threads-only' not in sys.argv else 'RF_Axiom_Roll.hip'
if even:raw='RF_Axiom_Even_Raw.hip'
hou.hipFile.load(str(OUT/'sets'/raw),suppress_save_prompt=True)
n=hou.node(NET)
hou.setFrame(4138)
a=n.node('Axiom_cache')
core=n.createNode('file','Inward_Pyro')
core.parm('file').set('$HIP/../vdb/under_detail/under_$F5.vdb')
if even:core.parm('file').set('$HIP/../vdb/even_core/under_$F5.vdb')
def mask(src,name,code):
 w=src.createOutputNode('volumewrangle',name)
 w.parm('snippet').set('float r=length(set(@P.x,0,@P.z));'+code)
 return w
inner=mask(core,'Down_draft','f@density*=4.1*(1.-smooth(8.6,10.35,r));')
if fine:
 # Unwind the logarithmic spiral for elongated streaks. The radial
 # coordinate travels at draw speed. Circular mapping avoids an angle seam.
 grid=inner.createOutputNode('vdbresample','Resolve_filaments')
 grid.setParms(dict(mode='voxelsizeonly',voxelsize=.034,order='quadratic'))
 wisps=mask(grid,'Spiral_filaments',r"""
 float d=max(f@density,0.);
 float influence=smooth(.008,.10,d)*smooth(1.,3.,r)*(1.-smooth(8.5,10.1,r));
 if(influence>0.){
     float a=atan2(@P.x,@P.z);
     float t=(@Frame-4064.)/30.;
     float theta=a-2.02*log(max(r,1.)/8.);
     vector axis=set(sin(theta),0,cos(theta));
     vector q=axis*3.05;
     q.y=(@P.y-.22*r)*1.72;
     vector4 uv=set(q.x,q.y,q.z,(r+5.65*t)*.38);
     vector roll=curlnoise(uv*1.52);
     uv+=.104*set(roll.x,roll.y,roll.z,0.);
     vector thread=curlnoise(uv*3.27);
     vector er=set(sin(a),0,cos(a));
     vector across=normalize(er*2.02+set(er.z,0,-er.x));
     vector shift=.111*roll+.044*thread;
     vector p=@P+influence*(across*shift.x+set(0,shift.y,0));
     float edge=volumesample(1,"density",p);
     float ridge=noise(uv*3.25);
     d=lerp(d,edge*clamp(.95+3.4*(ridge-.5),.13,1.9),influence);
 }
 f@density=d;
 """)
 wisps.setInput(1,inner)
 folder=OUT/('vdb/even_threads' if even else 'vdb/spiral_threads')
 folder.mkdir(exist_ok=True)
 for frame in ([] if even else range(4064,4139)):
  dest=folder/f'threads_{frame:05d}.vdb'
  if dest.exists():continue
  hou.setFrame(frame)
  temp=dest.with_suffix('.part.vdb')
  checked(wisps).saveToFile(str(temp))
  temp.replace(dest)
  if frame%10==0:print('Threads',frame,flush=True)
 if '--threads-only' in sys.argv:sys.exit(0)
 read=n.createNode('file','Read_threads')
 read.parm('file').set('$HIP/../vdb/spiral_threads/threads_$F5.vdb')
 inner=n.createNode('switch','Cached_threads')
 inner.setInput(0,wisps)
 inner.setInput(1,read)
 inner.parm('input').set(1)
 if even:
  read.parm('file').set('$HIP/../vdb/even_threads/threads_$F5.vdb')
  inner.parm('input').set(0)
outer=mask(a,'Rim_roll','f@density*=.81*(1.-smooth(10.65,12.4,r))*(1.-smooth(7.45,9.45,@P.y));')
combine=outer.createOutputNode('vdbcombine','Join_smoke')
combine.setInput(1,inner)
combine.setParms(dict(operation=3,resample=1))
switch=n.createNode('switch','Include_draw')
switch.setInput(0,a)
switch.setInput(1,combine)
switch.parm('input').set(1)
n.node('White_smoke').setInput(0,switch)
switch.setRenderFlag(True)
switch.setCurrent(True,True)
n.layoutChildren()
for note in n.parent().stickyNotes():note.setText('4064 - 4138   |   CAM_REACTOR\nInclude_draw: 0 = raw Axiom, 1 = Axiom + Pyro inward flow')
for f in [4064,4110,4138]:
 hou.setFrame(f)
 g=checked(switch)
 print(f,g.prim(0).activeVoxelCount(),combine.warnings())
if even:
 folder=OUT/'vdb/even_mix'
 folder.mkdir(exist_ok=True)
 last=4247 if '--sequence' in sys.argv else 4138
 for f in (range(4065,last+1) if '--sequence' in sys.argv else [4137,4138]):
  hou.setFrame(f)
  checked(switch).saveToFile(str(folder/f'smoke_{f:05d}.vdb'))
 hou.playbar.setPlaybackRange(4064,last)
 hou.setFrame(4138)
 hou.hipFile.save(str(OUT/'sets/RF_Axiom_Even.hip'))
 sys.exit(0)
g.saveToFile(str(OUT/('test/fine.vdb' if fine else 'test/roll.vdb')))
hou.hipFile.save(str(OUT/('sets/RF_Axiom_Fine.hip' if fine else 'sets/RF_Axiom_Inflow.hip')))
