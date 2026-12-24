"""Independent, sustained dye plume inside the matched animated vessel. Run in hython."""
import sys,time
import under_ring as u
from under_ring import hou, OUT, NET, checked
hou.hipFile.load(str(u.HIP),suppress_save_prompt=True)
n=hou.node(NET)
cache=OUT/'vdb/downflow'
cache.mkdir(exist_ok=True)
hou.playbar.setFrameRange(4055,4300)
hou.playbar.setPlaybackRange(4055,4300)
hou.setFrame(4055)
n.node('Six_vents').parm('snippet').set(r"""
float t=@Frame/30.;
float a=atan2(@P.x,@P.z);
float pulse=0;
float times[]={135.805,136.38,137.15,138.497,140.034}; foreach(float cue;times)
    pulse+=exp(-pow((t-cue)*9.,2.));
float gate=smooth(135.21,135.78,t)*(1.-smooth(140.2,141.85,t));
float eddy=snoise(1.8*@P+set(t,0,t*.52));
float crest=pow(.5+.5*sin(6.*a+t*4.+eddy*.92),1.3);
@P*=.888+.028*eddy+.013*sin(13*a+t);
@P.y=4.12+.29*eddy+.26*crest;
f@pscale=.48+.24*crest;
f@density=gate*(.38+1.46*crest)*(.9+.34*pulse);
f@temperature=.32*f@density;
""")
n.node('Vent_density').setParms({'voxelsize':.088})
solver=n.node('Under_lip_Pyro')
solver.setParms(dict(divsize=.103,ty=-2.,maxsizey=22.,buoyancylift=.14,dissipation=.029,disturbance=1.54,turbulence=1.55,turbulence_swirlsize=.91))
solver.node('dopnet1/Draw_and_vent').parm('snippet').set(u.FORCE.split('float radial=')[0]+r"""
float spiral=sin(6.*a+t*4.-r*1.48+.45*sin(3.*a+r*2.3-t*3.));
float lower=1.-smooth(2.2,7.6,r);
float radial=-7.6+1.25*spiral+4.7*lower;
float vertical=1.55*spiral-1.25-13.65*lower;
vertical-=smooth(4.1,5.8,y)*3.4;
float speed=(14.6+4.2*exp(-pow((r-5.2)*.44,2.)))*smooth(.0,2.,r);
vector goal=et*speed+radial*er+set(0,vertical,0);
v@vel=lerp(v@vel,goal,1.-exp(-max(.011,@TimeInc)*12.));
""")
n.node('PACK').setDisplayFlag(True)
n.node('PACK').setRenderFlag(True)
hou.hipFile.save(str(OUT/'sets/RF_Chroma_Draw.hip'))
full='--sequence' in sys.argv
start=time.monotonic()
for f in range(4055,4301 if full else 4261):
    hou.setFrame(f)
    geo=checked(n.node('PACK'))
    if full or f in [4108,4110,4116,4126,4138,4156,4180,4210,4236,4260]:
        target=cache/f'dye_{f:05d}.vdb'
        tmp=target.with_suffix('.part.vdb')
        geo.saveToFile(str(tmp))
        tmp.replace(target)
    if f%5==0: print(f,round(time.monotonic()-start,1),geo.boundingBox(),flush=True)
