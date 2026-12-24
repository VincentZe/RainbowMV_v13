"""Build an independent, editable Sparse Pyro HIP, then bake its viewport cache."""
from pathlib import Path
import sys,time
import hou
import numpy as np

if hou.isUIAvailable():raise RuntimeError('Run via hython')
HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/'out/cycles/houdini'
HIP=OUT/'sets/RF_Under_Ring.hip'
FIRST,LAST=4055,4248
CACHE=OUT/'vdb/under_flow'
NET='/obj/FX_REACTOR'

SOURCE=r"""
float t=@Frame/30.;
float a=atan2(@P.x,@P.z);
float launch[]={135.229,136.380,136.001,135.420,136.578,135.805};
int i=int(floor(frac(a/6.2831853+1./12.)*6.));
float gate=smooth(.22,.48,t-launch[i])*(1.-smooth(139.05,140.02,t));
float w=sin(7.*a+4.*t)+.78*sin(13.*a-5.1*t)+.52*cos(23.*a+7.*t);
float emit=gate*(.07+smooth(-.44,1.57,w))*(1.+.57*exp(-pow((t-137.17)*4.5,2.)));
@P.y=chf("../CTRL/source_y")+.058*cos(17.*a+4.2*t);
vector er=set(sin(a),0,cos(a));
@P+=er*(.062*sin(5.*a+t*2.));
f@pscale=.226+.064*smooth(-1.,1.2,w);
f@density=emit*chf("../CTRL/feed");
f@temperature=emit;
if(gate<.001)removepoint(0,@ptnum);
"""

FORCE=r"""
float t=@Frame/30.;
vector flat=set(@P.x,0,@P.z);
float r=max(length(flat),.05);
vector er=flat/r;
vector et=set(-er.z,0,er.x);
float a=atan2(@P.x,@P.z);
float y=@P.y;
float up=smooth(5.1,7.8,y);
float lip=smooth(7.65,10.1,r);
float plume=smooth(.24,1.46,sin(5.*a+t*2.42)+.65*cos(9.*a-t*3.65)+.38*sin(19.*a+4.8*t));
float turn=chf("../../../CTRL/turn");
float pull=chf("../../../CTRL/pull");
float spill=chf("../../../CTRL/spill");
float drain=1.-smooth(1.,8.6,r);
float vout=up*plume;
float radial=-pull*(5.8-1.72*lip)*(1.-vout)+vout*1.7;
float vertical=lip*(.98+plume*spill*4.9)-1.6*(1.-lip)-drain*6.0;
vertical+=.69*max(0.,5.85-y)*(1.-drain);
vertical-=smooth(7.45,9.3,y)*4.8;
float speed=turn*(7.8+6.3*exp(-pow((r-6.35)*.32,2.)))*smooth(0.,2.,r)*(1.-.42*up);
vector goal=et*speed+radial*er+set(0,vertical,0);
float influence=17.+9.*lip;
v@vel=lerp(v@vel,goal,1.-exp(-max(.011,@TimeInc)*influence));
"""

def checked(node):
    geo=node.geometry()
    if geo is None or node.errors():raise RuntimeError((node.path(),node.errors()))
    return geo

def create():
    hou.hipFile.load(str(OUT/'sets/RF_Reactor_Siphon.hip'),suppress_save_prompt=True)
    net=hou.node(NET)
    # Keep the matched camera, motion table and animated Alembic, untouched on disk.
    for n in net.children():
        if n.name() not in ('Shutters_and_vessel','Vortex_motion','Animated_collision'):n.destroy()
    for n in hou.node('/obj').stickyNotes():n.destroy()
    hou.playbar.setFrameRange(FIRST,LAST)
    hou.playbar.setPlaybackRange(FIRST,LAST)
    hou.setFrame(FIRST)
    ctrl=net.createNode('null','CTRL')
    pt=ctrl.parmTemplateGroup()
    for key,label,x,l,h in [('source_y','Emitter height',5.38,5.,5.65),('feed','Smoke feed',.62,0,2),
      ('turn','Rotation',1.,0,2),('pull','Draw into throat',1.,0,2),('spill','Rising pockets',1.,0,2)]:
        pt.append(hou.FloatParmTemplate(key,label,1,default_value=(x,),min=l,max=h))
    ctrl.setParmTemplateGroup(pt)
    ctrl.setColor(hou.Color((.95,.4,.1)))
    geo=hou.Geometry()
    a=np.arange(650)*2*np.pi/650
    geo.createPoints(np.c_[10.18*np.sin(a),a*0,10.18*np.cos(a)].tolist())
    circle=net.createNode('stash','Under_the_lip')
    circle.parm('stash').set(geo)
    source=circle.createOutputNode('attribwrangle','Six_vents')
    source.parm('snippet').set(SOURCE)
    raster=source.createOutputNode('volumerasterizeattributes','Vent_density')
    raster.setParms(dict(attributes='density temperature',voxelsize=.109))
    hardware=net.node('Shutters_and_vessel')
    hardware.setTemplateFlag(False)
    sdf=net.node('Animated_collision')
    sdf.setParms(dict(distancename='collision',voxelsize=.097))
    pyro=net.createNode('pyrosolver','Under_lip_Pyro')
    pyro.setInput(0,raster)
    pyro.setInput(1,sdf)
    pyro.setParms(dict(startframe=FIRST,divsize=.116,substeps=2,cflcond=3.2,resize_padding=.72,
       cachemaxsize=1600,clampsize=1,maxsizex=29,maxsizey=15,maxsizez=29,ty=3.,
       dissipation=.072,dissipation_clampbelow=.002,buoyancylift=1.2,
       enable_disturbance=1,disturbance=.83,disturbance_blocksize=.29,
       enable_turbulence=1,turbulence=.83,turbulence_swirlsize=1.26,turbulence_grain=.48,
       col_type='volumevel',col_usevolumevelocity=0,source_activate3=0,source_activate4=0,
       export_enable2=0,export_enable3=0,export_enable4=0,export_enable5=0))
    pyro.allowEditingOfContents()
    dop=pyro.node('dopnet1')
    engine=dop.node('pyro_solver')
    guide=dop.createNode('gasfieldwrangle','Draw_and_vent')
    guide.parm('snippet').set(FORCE)
    join=dop.createNode('merge','Guide_and_turbulence')
    join.setInput(0,engine.inputs()[1])
    join.setInput(1,guide)
    engine.setInput(1,join)
    join.moveToGoodPosition()
    guide.moveToGoodPosition()
    vdb=pyro.createOutputNode('convertvdb','PACK')
    vdb.setParms(dict(conversion=1))
    vdb.setDisplayFlag(True)
    vdb.setRenderFlag(True)
    net.layoutChildren()
    hou.hipFile.save(str(HIP))

def simulate(stop):
    CACHE.mkdir(parents=True,exist_ok=True)
    net=hou.node(NET)
    t=time.monotonic()
    for f in range(FIRST,stop+1):
        hou.setFrame(f)
        g=checked(net.node('PACK'))
        if f in (FIRST,FIRST+10):
            for node in net.children():
                if node.warnings():print('WARN',node.name(),node.warnings(),flush=True)
            print([(p.attribValue('name'),p.type()) for p in g.prims()],flush=True)
        dst=CACHE/f'under_{f:05d}.vdb'
        tmp=dst.with_suffix('.part.vdb')
        g.saveToFile(str(tmp))
        tmp.replace(dst)
        if f%5==0 or f==stop:print(f,round(time.monotonic()-t,1),dst.stat().st_size,g.boundingBox(),flush=True)

PALETTE=r"""
int row=int(@Frame)-4050;
vector pose=point(1,"P",row);
float bore=point(1,"bore",row);
float a=atan2(@P.x,@P.z)/6.283185307;
float outer=(6.22-.39*pose.z)*10.66/6.;
float inner=(.46+5.59*bore)*10.66/6.;
float r=length(set(@P.x,0,@P.z));
float v=clamp((r-inner)/max(.1,outer-inner),0.,1.);
float angle=a+pose.x+.685*pow(1.-v,1.52)+.012*sin(31.416*a+@Time*2.+4.*v);
vector palette[]={{1,.076,.13},{1,.24,.04},{1,.69,.055},{.025,.79,.45},{.05,.27,1},{.46,.11,1}};
float k=frac(2.*angle-.5/6.)*6.;
vector hue=lerp(palette[int(k)],palette[(int(k)+1)%6],smooth(.04,.96,frac(k)));
"""

def split_guides(net):
    # Geometry guides must not overwrite field display attributes or appear
    # in the smoke render. Each display object has a separate toggle.
    for name,source,control in [('RIM','White_deck_lip','hardware'),('SHUTTERS','Neutral_metal','hardware'),
                                ('FUNNEL','Rotating_surface','liquid')]:
        obj=net.parent().createNode('geo','REF_'+name)
        merge=obj.createNode('object_merge',name)
        merge.parm('objpath1').set(net.node(source).path())
        show=obj.createNode('switch','Visibility')
        show.setInput(0,obj.createNode('null','Hidden'))
        show.setInput(1,merge)
        show.parm('input').setExpression('ch("'+net.path()+'/CTRL/'+control+'")')
        show.setDisplayFlag(True)
        obj.setDisplayFlag(True)
        obj.createNode('null','No_render').setRenderFlag(True)
        obj.layoutChildren()
        obj.setColor(hou.Color((.21,.34,.47)))
        obj.setPosition(hou.Vector2(3.*['RIM','SHUTTERS','FUNNEL'].index(name),-1.5))
    net.node('SMOKE').setDisplayFlag(True)
    net.node('Spectrum_from_surface').setRenderFlag(True)
    net.node('CTRL').setCurrent(True,True)
    net.layoutChildren()

def review():
    net=hou.node(NET)
    hou.setFrame(4138)
    ctrl=net.node('CTRL')
    pt=ctrl.parmTemplateGroup()
    for k,label,default in [('cached','Play cached Pyro',True),('hardware','Show shutters and rim',True),
         ('liquid','Show funnel guide',True),('dye','Spectrum lighting',True)]:
        pt.append(hou.ToggleParmTemplate(k,label,default_value=default))
    ctrl.setParmTemplateGroup(pt)
    cache=net.createNode('file','READ_PYRO')
    cache.parm('file').set('$HIP/../vdb/under_flow/under_$F5.vdb')
    net.node('Shutters_and_vessel').parm('fileName').set('$HIP/../setup/hatch.abc')
    src=net.createNode('switch','Live_or_cached')
    src.setInput(0,net.node('PACK'))
    src.setInput(1,cache)
    src.parm('input').setExpression('ch("../CTRL/cached")')
    col=src.createOutputNode('vdbvectormerge','Add_colour_grid')
    col.setParms(dict(xgroup='@name=density',ygroup='@name=density',zgroup='@name=density',
                      usexname=0,remove_sources=0,merge_name='Cd'))
    shade=col.createOutputNode('volumewrangle','Spectrum_from_surface')
    shade.setInput(1,net.node('Vortex_motion'))
    shade.parm('snippet').set(PALETTE+r"""
        float high=smooth(6.05,8.6,@P.y);
        v@Cd=chi("../CTRL/dye") ? lerp(hue,{.87,.94,1},.07+.16*high) : set(.84,.84,.84);
        f@density*=lerp(1.,.57,high)*(1.-smooth(4214.,4248.,@Frame));
    """)
    vis=shade.createOutputNode('volumevisualization','SMOKE')
    vis.setParms(dict(densityfield='density',cdfield='Cd',emitfield='density',emitcdfield='Cd',
                      emitscale=.61,densityscale=2.65,shadowscale=1.45))
    # Use the actual shutter mesh. A narrow annulus shows the underside of the
    # deck on the outer edge of the moving lock, not a cap over the smoke.
    def surface(name,n,height):
        mesh=hou.Geometry()
        pts=[(np.sin(i*np.pi/96),j/n,np.cos(i*np.pi/96)) for j in range(n+1) for i in range(192)]
        mesh.createPoints(pts)
        faces=[]
        for j in range(n):
            for i in range(192):
                x=j*192+i
                y=j*192+(i+1)%192
                faces.append((x,x+192,y+192,y))
        mesh.createPolygons(faces,True)
        root=net.createNode('stash',name+'_grid')
        root.parm('stash').set(mesh)
        wr=root.createOutputNode('attribwrangle',name)
        wr.setInput(1,net.node('Vortex_motion'))
        wr.parm('snippet').set(height)
        return wr
    funnel=surface('Rotating_surface',38,'''
        vector pose0=point(1,"P",int(@Frame)-4050);
        float b=point(1,"bore",int(@Frame)-4050);
        float t=@P.y;
        @P*=lerp(.46+5.59*b,6.22-.39*pose0.z,t)*10.66/6.;
        @P.y=lerp(lerp(-2.92,4.8,b),5.71,pow(t,.42))-2.39*pose0.z;
    '''+PALETTE+'''
        v@Cd=hue*(.18+.22*v);
    ''')
    lip=surface('White_deck_lip',3,'''
        float t=@P.y;
        @P*=10.66+1.65*t;
        @P.y=6.052;
        v@Cd=set(.72,.75,.79);
    ''')
    leaves=net.node('Shutters_and_vessel').createOutputNode('attribwrangle','Neutral_metal')
    leaves.parm('snippet').set('v@Cd=@P.y>5.91?set(.56,.61,.68):set(.11,.15,.19);')
    split_guides(net)
    cam=hou.node('/obj/CAM_REACTOR')
    cam.parm('vm_background').set('')
    note=hou.node('/obj').createStickyNote()
    note.setText('UNDER THE RIM   /   SPARSE PYRO\n4055 - 4248   |   30 fps   |   CAM_REACTOR\nFX_REACTOR / CTRL: use cached playback for review.\nTurn off Play cached Pyro to re-simulate after editing the source or flow.\nShow shutters and rim / Show funnel guide are viewport switches.')
    note.setBounds(hou.BoundingRect(-2.,2.3,11.,5.3))
    note.setTextSize(.27)
    ctrl.setCurrent(True,True)
    for f in (4055,4080,4138):
        hou.setFrame(f)
        print('View',f,checked(vis).boundingBox(),[p.attribValue('name') for p in checked(shade).prims()],flush=True)
    hou.hipFile.save(str(HIP))

if __name__=='__main__':
    if 'review' in sys.argv:
        hou.hipFile.load(str(HIP),suppress_save_prompt=True)
        review()
    else:
        create()
        simulate(int(sys.argv[1]) if len(sys.argv)>1 else LAST)
        review()
