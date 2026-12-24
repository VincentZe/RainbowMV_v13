"""Native SOP detail pass over the approved under-lip density sequence."""

import time
import hou
from under_ring import HIP, NET, OUT, FIRST, LAST, FORCE, checked

DEST = HIP.with_name('RF_Under_Ring_Detail.hip')
CACHE = OUT/'vdb/under_detail'

# Backtrace in two overlapping time windows so the curl field travels with
# the vortex without accumulating unlimited shear or popping at resets.
FLOW = FORCE.split('float influence')[0].replace('../../../CTRL','../CTRL')
FOLDS = FLOW + r"""
float gain=chf("../CTRL/folds");
float d=max(0.,f@density);
float wall=volumesample(2,"collision",@P);
float mask=smooth(.005,.19,wall)*smooth(.0002,.009,d);
if(mask>0. && gain>0.){
    float ridge=length(volumegradient(1,"density",@P))*.116/(.018+d);
    float strength=gain*mask*(.48+.52*smooth(.04,.54,ridge))*(.72+.28*lip);
    vector offset=0;
    float bunch=0;
    for(int j=0;j<2;j++){
        float clock=(@Frame-4055.)/15.+.5*j;
        float age=frac(clock)-.5;
        float wt=.5+.5*cos(6.2831853*age);
        float dt=.5*age;
        float angle=a+speed*dt/max(r,1.);
        vector q=set(sin(angle),0,cos(angle))*(r-radial*dt);
        q.y=y-vertical*dt;
        q+=floor(clock)*4.31+j*17.21;
        vector roll=curlnoise(q*1.31);
        vector fine=curlnoise((q+.081*roll)*2.87);
        vector fold=.124*roll+.057*fine;
        offset+=wt*fold;
        bunch+=wt*(noise((q+fold)*3.42)-.5);
    }
    vector delta=offset*strength;
    delta*=min(1.,min(.225,wall*.86)/max(.0001,length(delta)));
    float shaped=volumesample(1,"density",@P+delta);
    d=shaped*max(.18,1.+strength*2.35*bunch);
}
f@density=d;
"""

def build():
    hou.hipFile.load(str(HIP),suppress_save_prompt=True)
    net=hou.node(NET)
    ctrl=net.node('CTRL')
    group=ctrl.parmTemplateGroup()
    group.append(hou.ToggleParmTemplate('detail','Small eddies',default_value=True))
    group.append(hou.FloatParmTemplate('folds','Eddy strength',1,default_value=(1.,),min=0,max=2))
    ctrl.setParmTemplateGroup(group)
    src=net.node('Live_or_cached')
    fine=src.createOutputNode('vdbresample','Half_voxel')
    fine.setParms(dict(mode='voxelsizeonly',voxelsize=.058,order='quadratic'))
    wr=fine.createOutputNode('volumewrangle','Roll_and_fold')
    wr.setInput(1,src)
    wr.setInput(2,net.node('Animated_collision'))
    wr.setParms(dict(snippet=FOLDS))
    read=net.createNode('file','READ_DETAIL')
    read.parm('file').set('$HIP/../vdb/under_detail/under_$F5.vdb')
    sw=net.createNode('switch','Review_eddies')
    for i,node in enumerate((src,wr,read)):
        sw.setInput(i,node)
    sw.parm('input').setExpression('if(ch("../CTRL/detail") && ch("../CTRL/folds")>0, if(ch("../CTRL/cached") && ch("../CTRL/folds")==1,2,1),0)')
    net.node('Add_colour_grid').setInput(0,sw)
    net.layoutChildren()
    ctrl.setCurrent(True,True)
    note=net.parent().stickyNotes()[0]
    note.setText(note.text()+'\nSmall eddies OFF = original. Strength 1 = baked, other values cook live.')
    return wr

if __name__=='__main__':
    wr=build()
    CACHE.mkdir(parents=True,exist_ok=True)
    start=time.monotonic()
    for f in [4138]+[i for i in range(FIRST,LAST+1) if i!=4138]:
        hou.setFrame(f)
        geo=checked(wr)
        path=CACHE/f'under_{f:05d}.vdb'
        geo.saveToFile(str(path))
        if f%10==0 or f in (4138,LAST):
            print(f,round(time.monotonic()-start,2),geo.prim(0).activeVoxelCount(),wr.warnings(),flush=True)
    hou.setFrame(4138)
    checked(hou.node(NET+'/SMOKE'))
    hou.hipFile.save(str(DEST))
