"""Small vortices in the moving shoulder and thinning filaments in the throat.
Keep the raw Axiom fields in storm_lip. Render grids are a separate SOP cache.
"""
from under_ring import hou, OUT, NET, checked
from pathlib import Path
import sys
hou.hipFile.load(str(OUT/'sets/RF_Storm_Lip.hip'),suppress_save_prompt=True,ignore_load_warnings=True)
n=hou.node(NET)
solver=n.node('Carry_emitted_Cd')
raw=n.createNode('file','Read_raw')
raw.parm('file').set('$HIP/../vdb/storm_lip/color_$F5.vdb')
gate=n.createNode('switch','Live_or_raw')
gate.setInput(0,solver)
gate.setInput(1,raw)
gate.parm('input').set(1)
wr=gate.createOutputNode('volumewrangle','Advected_eddies')
wr.setInput(1,gate)
wr.parm('snippet').set(r"""
// Work in the co-rotating frame. Fold the surface near the shoulder, then
// stretch the residual turbulence lengthwise along the downward flow.
float r=max(.01,length(set(@P.x,0,@P.z)));
float y=@P.y;
float t=(@Frame-4110.)/30.;
float a=atan2(@P.x,@P.z);
float b=a+1.85*t+.18*(r-8.)+.055*(y-3.);
float inwards=1.-smooth(4.55,7.65,r);
float rim=smooth(3.4,6.3,r)*(1.-smooth(8.52,9.38,r));
vector p=set(sin(b)*r,y+.43*t,cos(b)*r);
vector c=curlnoise(.96*p+set(.12*t,0,.32*t));
vector q=p+.15*c;
vector detail=normalize(c+.4*curlnoise(2.58*q));
float fold=.17+.19*snoise(.62*q);
vector s=@P+rim*(detail*fold+.058*curlnoise(2.63*q));
float distance_to_slot=length(set(r-9.97,y-3.02,0));
float original=f@density;
float rho=volumesample(1,'density',s);
vector rgb=volumesamplev(1,'Cd',s);
float T=volumesample(1,'temperature',s);
float tuft=clamp(.53+1.04*snoise(1.61*q)+.46*snoise(3.53*q)+.21*snoise(7.1*q),0.,1.);
float lumps=lerp(.27,2.5,smooth(.06,.85,tuft));
float fil=sin(22.*(b-.123*y)+1.9*snoise(.55*p)+.45*r);
float strands=smooth(-.26,.7,fil+.21*snoise(2.*q));
float thin=lerp(1.,.13+1.29*strands,inwards);
float weight=lerp(1.,lumps,rim)*thin;
weight*=1.+1.52*rim;
weight=lerp(1.,weight,smooth(.2,1.32,distance_to_slot));
// Retain unwarped source data in the slot, including the scalar heat field.
f@density=max(0.,rho*weight);
v@Cd=rgb;
f@temperature=max(0.,T);
""")
wr.setDisplayFlag(True)
wr.setRenderFlag(True)
n.layoutChildren()
hou.hipFile.save(str(OUT/'sets/RF_Storm_Raw.hip'))
dest=OUT/'vdb/storm_detail'
dest.mkdir(exist_ok=True)
for f in map(int,sys.argv[1:]):
    hou.setFrame(f)
    g=checked(wr)
    print(f,[(p.attribValue('name'),p.activeVoxelCount(),p.intrinsicValue('volumemaxvalue')) for p in g.prims()],wr.warnings(),flush=True)
    dst=dest/f'color_{f:05d}.vdb'
    tmp=dst.with_suffix('.part.vdb')
    g.saveToFile(str(tmp))
    tmp.replace(dst)
