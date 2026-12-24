"""Carry actual torus colours through the Axiom fluid, including its downward leg."""
from under_ring import OUT, HIP, NET, hou, checked, time, np
import sys
from pathlib import Path
from ring_hardware import shell, PORT_R, PORT_Y

first=4058
sequence='--sequence' in sys.argv
stop=4268 if sequence else (4074 if '--check' in sys.argv else 4260)
if '--stop' in sys.argv:stop=int(sys.argv[sys.argv.index('--stop')+1])
folder=OUT/'vdb/storm_lip'
folder.mkdir(exist_ok=True)
palette=OUT/'sets/emitter_rgb.npy'
if not palette.exists() or '--refresh' in sys.argv:
    # Read the live pre-solver samples only. No filecache cook.
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from local_paths import tool_path
    ref=tool_path('RF_RING_REFERENCE', OUT/'refs/Rainbow.hip')
    if not ref.is_file():
        raise FileNotFoundError('Set RF_RING_REFERENCE to the source torus HIP file.')
    hou.hipFile.load(str(ref),suppress_save_prompt=True,ignore_load_warnings=True)
    source=checked(hou.node('/obj/geo2/attribvop1'))
    xyz=np.asarray(source.pointFloatAttribValues('P')).reshape(-1,3)
    rgb=np.asarray(source.pointFloatAttribValues('Cd')).reshape(-1,3)
    a=np.arctan2(xyz[:,0],xyz[:,2])
    # Average across the small cross-section of the reference torus.
    index=np.round(a,4)
    theta,ids=np.unique(index,return_inverse=True)
    colors=np.stack([np.bincount(ids,c)/np.bincount(ids) for c in rgb.T],axis=1)
    assert np.ptp(colors,axis=0).min()>.3
    np.save(palette,np.column_stack((theta,colors)))
    print('Palette',len(theta),colors.min(0),colors.max(0),flush=True)

hou.hipFile.load(str(HIP),suppress_save_prompt=True,ignore_load_warnings=True)
hou.playbar.setFrameRange(first,4268)
hou.playbar.setPlaybackRange(first,4268)
hou.setFrame(first)
n=hou.node(NET)
# Strip the test scene's old visualization ramp and guides. Keep collision geometry and camera.
for node in hou.node('/obj').children():
    if node.name().startswith('REF_'):node.destroy()
for note in hou.node('/obj').stickyNotes():note.destroy()
for node in n.children():
    if node.name() not in ['Shutters_and_vessel','Animated_collision','Under_the_lip','Six_vents','Vent_density']:node.destroy()
theta,*colors=np.load(palette).T
obj=hou.Geometry()
# A shallow toroidal feed, every point stores its own linear RGB.
a,v=np.meshgrid(np.arange(1056)*2*np.pi/1056,np.arange(5)*2*np.pi/5)
a=a.ravel();v=v.ravel()
radius=PORT_R+.063*np.cos(v)
obj.createPoints(np.c_[radius*np.sin(a),PORT_Y+.084*np.sin(v),radius*np.cos(a)].tolist())
obj.addAttrib(hou.attribType.Point,'Cd',(0.,0.,0.))
obj.setPointFloatAttribValues('Cd',np.stack([np.interp(a,theta,c,period=np.pi*2) for c in colors],axis=1).ravel().tolist())
n.node('Under_the_lip').parm('stash').set(obj)
emitter=n.node('Six_vents')
emitter.parm('snippet').set(r"""
float t=(@Frame-4110.)/30.;
float a=atan2(@P.x,@P.z);
float medium=snoise(.65*@P+set(0.,1.38*t,.57*t));
float roll=snoise(1.34*@P+set(1.75*t,-t,0.));
float plume=smooth(-.76,.93,medium+.47*roll+.33*sin(13.*a+5.1*t));
float start[]={135.229,136.380,136.001,135.420,136.578,135.805};
int sector=int(floor(frac(a/6.2831853+1./12.)*6.));
float gate=smooth(.29,.54,@Frame/30.-start[sector])*(1.-smooth(140.32,141.84,@Frame/30.));
float beat=1.+.3*exp(-pow((t-.15)*9.,2.))+.38*exp(-pow((t-1.497)*9.,2.));
float fin=abs(frac((a-.062*(length(set(@P.x,0,@P.z))-10.))*72./6.2831853+.5)-.5);
float opening=smooth(.085,.17,fin);
f@pscale=.185+.037*plume;
float packet=smooth(-.8,.72,sin(15.*a+12.*t+.76*medium)+.53*sin(22.*a+17.*t)+roll);
f@density=opening*(.49+1.42*plume)*gate*beat*(.57+1.23*packet);
f@temperature=f@density*(.12+.22*plume);
""")
emitter.setName("Continuous_Ring_Cd")
raster=n.node('Vent_density')
raster.setParms(dict(attributes='density temperature Cd',voxelsize=.044))
def hardware(full):
    obj=hou.Geometry()
    attrs={'Nickel':(.54,.60,.61),'Liner':(.045,.06,.081),'Steel':(.2,.27,.33),'Carbon':(.02,.03,.045),'Copper':(.68,.24,.04)}
    cd=obj.addAttrib(hou.attribType.Prim,'Cd',(.1,.1,.1))
    for mat,(pts,faces) in shell(full):
        points=obj.createPoints(pts)
        # Houdini uses clockwise face winding.
        for face in obj.createPolygons([[points[j] for j in reversed(ids)] for ids in faces]):
            face.setAttribValue(cd,attrs[mat])
    node=n.createNode('stash','Slot_display' if full else 'Port_collision_mesh')
    node.parm('stash').set(obj)
    return node
hardware(True)
wall=hardware(False)
sdf=n.node('Animated_collision')
walls=n.createNode('merge','Shutters_plus_annular_ports')
walls.setInput(0,sdf.inputs()[0])
walls.setInput(1,wall)
sdf.setInput(0,walls)
sdf.parm('voxelsize').set(.057)
vol=n.createNode('volume','Velocity_domain')
vol.setParms(dict(name='seed',initialval1=1,sizex=25,sizey=22,sizez=25,ty=-2.,samplediv=158))
fill=vol.createOutputNode('volumewrangle','Fill_domain')
fill.parm('snippet').set('f@seed=1.;')
pack=fill.createOutputNode('convertvdb','To_VDB')
pack.parm('conversion').set(1)
pack=pack.createOutputNode('vdbvectormerge','Merge_velocity')
pack.setParms(dict(xgroup='@name=seed',ygroup='@name=seed',zgroup='@name=seed',usexname=0,merge_name='vel',remove_sources=1))
vel=pack.createOutputNode('volumewrangle','Curl_into_throat')
vel.parm('snippet').set(r"""
float t=(@Frame-4110.)/30.;
vector h=set(@P.x,0.,@P.z);
float r=max(.04,length(h));
vector er=h/r, et=set(-er.z,0,er.x);
float lower=1.-smooth(2.6,7.25,r);
float radial=-6.4+3.5*lower-4.*smooth(9.0,10.,r);
float vertical=-1.25-13.65*lower-7.6*smooth(4.45,6.05,@P.y);
float spin=(14.6+4.2*exp(-pow((r-5.2)*.44,2.)))*smooth(.0,2.,r);
// Advect a family of rolling pockets with the main flow at the lip.
float a=atan2(h.x,h.z);
float phase=10.*a+19.1*t-1.46*r+.61*sin(5.*a+9.54*t+.82*r);
float wave=sin(phase)+.35*sin(2.*phase+8.*a+16.2*t);
float d=r-7.73-.58*wave;
float y=@P.y-3.87-.62*cos(phase);
float roll=15.8*exp(-.82*(d*d+y*y))*(1.+.46*sin(phase));
// Lateral shear presses the faster sheets into the slower ones, then releases them.
float mid=exp(-.17*pow(r-6.9,2.));
float shear=mid*(3.1*sin(phase-1.2*y)+1.15*cos(16.*a+32.*t-2.8*r));
// Counter-rotating roll under the shoulder, staggered in position and speed.
float secondary=14.*a+39.*t-.85*r+.55*sin(4.*a+11.2*t);
float d2=r-5.63+.59*cos(secondary);
float y2=@P.y-2.86-.45*sin(secondary);
float curl2=-12.6*exp(-.83*(d2*d2+y2*y2))*(1.+.5*cos(secondary));
// Form packets travelling with the faster outer stream. Each rotating cell
// is about 1.3 units across, between the broad shoulder and the fine Axiom curls.
float phi=a+2.23*t;
float b=phi+.074*r+.038*sin(6.*phi+.73*r+1.2*t);
float layer=@P.y-3.72;
float sweep=18.*b+1.95*r-1.72*t;
float cx=sin(sweep)*.82;
float dy=layer-.56*sin(8.*b+.4*t+1.74*r)-.29*cos(sweep+.85*r);
float c0=exp(-1.41*(cx*cx+dy*dy));
float c1=exp(-1.6*(cx*cx+pow(dy+1.28,2.)));
float w=(c0*19.8-c1*16.3)*cos(sweep);
float shoulder=exp(-.195*pow(r-7.34,2.));
vector packets=((.59*er-.81*et)*dy*w+set(0,-w*cx,0))*shoulder;
vector q=set(sin(phi)*r,@P.y,cos(phi)*r);
vector eddies=curlnoise(.39*q+set(.56*t,0,.41*t));
vector e=er*dot(eddies,set(sin(phi),0,cos(phi)))+et*dot(eddies,set(-cos(phi),0,sin(phi)))+set(0,eddies.y,0);
float belt=smooth(2.8,4.6,r)*(1.-smooth(8.5,9.9,r))*smooth(-1.,1.5,@P.y)*(1.-smooth(4.9,6.,@P.y));
v@vel=(radial+roll*y+curl2*y2+1.75*mid*wave)*er+(spin+1.4*shear)*et+set(0,vertical-roll*d-curl2*d2+2.1*mid*cos(phase),0)+e*(.65+8.2*belt)+packets;
// The jet clears the overhanging cap, slows against the shoulder, then folds upward.
float port=smooth(9.00,9.67,r);
float neck=exp(-pow((r-8.97)*2.38,2.));
float wavelet=snoise(.88*q+set(.8*t,.3*t,-1.22*t));
float billow=smooth(-.7,.79,wavelet+.46*sin(17.*phi+2.51*r+3.7*t));
vector boils=curlnoise(.82*q+set(0.,.45*t,.63*t));
float cloud=exp(-.51*pow(r-8.13,2.)-.41*pow(@P.y-4.12,2.));
v@vel+=neck*(2.3*er+set(0,6.9+3.3*billow,0))+cloud*(boils*4.8+set(0,3.6*billow,0)-4.3*et);
v@vel=lerp(v@vel,-(8.6+2.2*billow)*er+5.55*et+set(0,(3.03-@P.y)*4.,0),port);
v@vel.y-=smooth(5.28,6.32,@P.y)*3.45;
v@vel+=lower*(2.4*et+set(0,-3.1-1.2*sin(21.*phi),0));
""")
merge=n.createNode('merge','Source_motion_collisions')
for i,x in enumerate([raster,vel,n.node('Animated_collision')]):merge.setInput(i,x)
solver=merge.createOutputNode('axiom_solver::4.1','Carry_emitted_Cd')
solver.setParms(dict(startFrame=first,divisionSize=.039,subSteps=3,voxels=82000000,
    sourceFieldVelocityMaskFieldName='',sourceFieldVelocityBlendMode=4,sourceFieldVelocityAcceleration=.345,sourceFieldVelocityTimeStep=1,
    sourceFieldDensityScale=.387,densityDissipation=.113,advancedFieldsColorTreatAsProperty=0,buoyancy=.08,color=1,outputColor=1,outputColorShowAsDiffuseColor=1,
    enableConfinement=1,confinement=2.64,
    enableDisturbance1=1,disturbance1=2.35,disturbance1BlockSize=.104,
    enableDisturbance2=1,disturbance2=2.28,disturbance2BlockSize=.243,
    turbulence1=3.22,turbulence1SwirlSize=.238,turbulence1Octaves=3,
    enableTurbulence2=1,turbulence2=6.75,turbulence2SwirlSize=.88,turbulence2Speed=2.2,
    enableTurbulence3=1,turbulence3=1.3,turbulence3SwirlSize=.12,outputTemperature=1,outputVelocity=0))
solver.setDisplayFlag(True);solver.setRenderFlag(True)
n.layoutChildren()
hou.hipFile.save(str(OUT/'sets/RF_Storm_Lip.hip'))
start=time.monotonic()
for f in range(first,stop+1):
    hou.setFrame(f)
    if f==first:checked(emitter);checked(vel);checked(raster)
    g=checked(solver)
    if f%8==0 or f==first or f==stop:
        print(f,round(time.monotonic()-start,1),[(p.attribValue('name'),p.activeVoxelCount(),p.intrinsicValue('volumemaxvalue')) for p in g.prims()],g.boundingBox(),solver.warnings(),flush=True)
    if f==4074:
        names={p.attribValue('name') for p in g.prims() if p.activeVoxelCount()}
        assert {'Cd','density','temperature'}<=names,names
    if sequence or f in (4074,4096,4108,4116,4126,4138,4142,4146,4156,4180,4210,4236,4260):
        target=folder/f'color_{f:05d}.vdb'
        tmp=target.with_suffix('.part.vdb')
        g.saveToFile(str(tmp))
        tmp.replace(target)
