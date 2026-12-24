from under_ring import hou, HIP, NET, FORCE, OUT, checked, time
import sys
fine='--fine' in sys.argv
even='--even' in sys.argv
fine=fine or even
variant='axiom_fine' if fine else 'axiom_roll'
if even:variant='axiom_even'
hou.hipFile.load(str(HIP),suppress_save_prompt=True)
first=4064
sequence=even and '--sequence' in sys.argv
last=4247 if sequence else 4138
if sequence:variant='axiom_master'
hou.setFrame(first)
n=hou.node(NET)
if even:
 from ring_source import apply_ring
 apply_ring(n)
n.node('Vent_density').parm('voxelsize').set(.078)
n.node('Animated_collision').parm('voxelsize').set(.078)
vol=n.createNode('volume','Guide_domain')
vol.setParms(dict(name='seed',initialval1=1,sizex=26,sizey=15,sizez=26,ty=3,samplediv=156))
vel=vol.createOutputNode('volumewrangle','Spiral')
vel.parm('snippet').set(FORCE.split('float radial')[0].replace('../../../CTRL','../CTRL')+r"""
// Roll the issuing sheet over a travelling shoulder before the inward drop.
float throat=1.-smooth(1.2,6.2,r);
float crest=9.35+.28*sin(6.*a+5.*t)+.17*cos(11.*a+8.*t);
float shoulder=exp(-pow((r-crest)*1.85,2.));
float phase=sin(7.*a+6.1*t+.57*r)+.5*cos(15.*a+11.*t);
float radial=-pull*(7.9-2.5*lip-2.1*shoulder+.78*phase);
radial+=1.75*shoulder*tanh((5.99-y)*3.);
float lift=lip*(1.85+plume*spill*3.)+1.35*shoulder*phase;
float fall=-.83-7.6*throat;
float vertical=lift+fall*(1.-lip)+.96*(6.25-y)*(1.-throat);
float spin=turn*(9.8+5.5*exp(-pow((r-6.55)*.39,2.))+1.7*phase);
v@vel=(et*spin+radial*er)*smooth(0.,1.9,r)+set(0,vertical,0);
""")
fill=vol.createOutputNode('volumewrangle','Seed')
fill.parm('snippet').set('f@seed=1.;')
pack=fill.createOutputNode('convertvdb','Vector_grid')
pack.setParms(dict(conversion=1))
pack=pack.createOutputNode('vdbvectormerge','Velocity')
pack.setParms(dict(xgroup='@name=seed',ygroup='@name=seed',zgroup='@name=seed',usexname=0,merge_name='vel',remove_sources=1))
vel.setInput(0,pack)
pack=vel
assert checked(pack).prim(0).activeVoxelCount()>1000
merge=n.createNode('merge','Fields')
for j,x in enumerate([n.node('Vent_density'),pack,n.node('Animated_collision')]): merge.setInput(j,x)
s=merge.createOutputNode('axiom_solver::4.1','Axiom_Ring')
s.setParms(dict(startFrame=first,divisionSize=.045,subSteps=3,
    sourceFieldVelocityBlendMode=4,sourceFieldVelocityAcceleration=.38,
    sourceFieldVelocityTimeStep=1,sourceFieldDensityScale=.78,buoyancy=.48,
    enableConfinement=1,confinement=1.35,
    enableDisturbance1=1,disturbance1=1.9,disturbance1BlockSize=.13,
    enableDisturbance2=1,disturbance2=1.1,disturbance2BlockSize=.29,
    turbulence1=2.55,turbulence1SwirlSize=.39,turbulence1Octaves=3,
    enableTurbulence2=1,turbulence2=1.8,turbulence2SwirlSize=.92,
    outputTemperature=0,outputVelocity=0))
print([(p.attribValue('name'),p.type(),p.sample((10.,5.,0.))) for p in checked(merge).prims()],flush=True)
if fine:
 n.node('Vent_density').parm('voxelsize').set(.046)
 s.setParms(dict(divisionSize=.034,voxels=84000000 if sequence else 48000000,confinement=1.82,
     disturbance1BlockSize=.082,disturbance1=2.36,
     disturbance2BlockSize=.183,disturbance2=1.45,
     turbulence1SwirlSize=.255,turbulence1=2.86,
     turbulence2SwirlSize=.76,turbulence2=1.76,
     enableTurbulence3=1,turbulence3=.98,turbulence3SwirlSize=.139))
bake=s.createOutputNode('volumewrangle','White_density')
bake.parm('snippet').set('f@density*=3.6;')
cache=OUT/'vdb'/variant
cache.mkdir(exist_ok=True)
t=time.monotonic()
for f in range(first,last+1):
 hou.setFrame(f)
 g=checked(bake)
 if f%5==0 or f in (first,4138):
  print(f,round(time.monotonic()-t,1),[(p.attribValue('name'),p.activeVoxelCount(),p.intrinsicValue('volumemaxvalue')) for p in g.prims()],g.boundingBox(),s.warnings(),s.evalParm('device'),flush=True)
 dest=cache/f'white_{f:05d}.vdb'
 part=dest.with_suffix('.part.vdb')
 g.saveToFile(str(part))
 part.replace(dest)
read=n.createNode('file','Axiom_cache')
read.parm('file').set('$HIP/../vdb/'+variant+'/white_$F5.vdb')
show=read.createOutputNode('volumevisualization','White_smoke')
show.setParms(dict(densityfield='density',densityscale=1.))
show.setDisplayFlag(True)
read.setRenderFlag(True)
n.layoutChildren()
s.setCurrent(True,True)
hou.playbar.setPlaybackRange(first,last)
for note in n.parent().stickyNotes():note.setText(f'AXIOM 4.1   |   4064 - {last}   |   CAM_REACTOR\nAxiom_Ring = live solver. White_smoke = baked cache.')
hou.hipFile.save(str(HIP.with_name('RF_Axiom_Master_Raw.hip' if sequence else 'RF_Axiom_Even_Raw.hip' if even else 'RF_Axiom_Fine_Raw.hip' if fine else 'RF_Axiom_Roll.hip')))
