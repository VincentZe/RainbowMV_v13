"""Author the all-geometry version of the shot. Run plates.py first in system Python."""
import math
from make import *
FILM=ROOT/'sets'/'RF_In_The_Rainbow_Factory_Lightlines.hip'
def wrangle(net,name,base,clock,program,x,y,color=AQUA):
    source='\n'.join((HERE/file).read_text() for file in ['world.vfl',program+'.vfl'])
    n=node(net,'attribwrangle',name,x,y,color)
    n.parm('class').set('point')
    n.parm('snippet').set(source)
    n.setInput(0,base)
    n.setInput(1,clock)
    return n
def controls(net):
    ctrl=knobs(net)
    g=ctrl.parmTemplateGroup()
    for key in ['echo','mouth','layers','length','glint']:g.remove(key)
    for name,label,default in [('depth','Z spacing',1),('power','Jet pressure',1),('dust','Mist density',.76),('bars','Sheet width',1),('diodes','Mirror light',1),('glow','Glow',.78)]:
        p=hou.FloatParmTemplate(name,label,1,default_value=(float(default),),min=.02,max=2.)
        if g.find(name):g.replace(name,p)
        else:g.insertBefore('listen',p)
    g.insertBefore('listen',hou.IntParmTemplate('levels','Number of plates',1,default_value=(8,),min=1,max=12,min_is_strict=True,max_is_strict=True))
    g.insertBefore('listen',hou.ToggleParmTemplate('inside','Confine lights to each letter',default_value=True))
    for name,title,value,lo,hi in [('pitch','FACTORY spacing multiplier',1.7,.4,3.),('wire','Line / dot intensity',.62,0.,1.),('reach','Flow length multiplier',1.8,.2,3.)]:
        g.insertBefore('listen',hou.FloatParmTemplate(name,title,1,default_value=(value,),min=lo,max=hi,min_is_strict=True,max_is_strict=True))
    for name,title,value,lo,hi in [('deflection','Deflection (degrees)',4.,0.,10.),('divide','Branch separation',1.,0.,1.7),('feather','Head fade length',.32,.08,.65)]:
        g.insertBefore('listen',hou.FloatParmTemplate(name,title,1,default_value=(value,),min=lo,max=hi,min_is_strict=True,max_is_strict=True))
    ctrl.setParmTemplateGroup(g)
    return ctrl
def key_camera(net,cam,seq):
    meta={'P':[[0,0,0]]*len(seq)}
    for key in ['flow','kick','snare','wash']:meta[key]=[s[key] for s in seq]
    for i,w in enumerate(WORDS):
        for key,alias in [('alpha','opacity'),('age','age'),('exit','exit')]:
            meta[alias+str(i)]=[s['slots'].get(w,{}).get(key,0.) for s in seq]
    keys={k:[] for k in ['tx','ty','tz','rx','ry','rz','focal']}
    for s in seq:
        f=s['f']
        def ramp(a,b):
            u=np.clip((f-a)/(b-a),0,1)
            return u*u*(3-2*u)
        swing=ramp(5263,5308)
        end=ramp(5310,5342)
        move=ramp(5246,5265)
        hit=s['kick']+.38*s['snare']
        r=11.55-.94*move+.54*ramp(5265,5286)-.94*ramp(5286,5315)+.93*end-.163*hit
        angle=-.245+.103*move+.351*swing-1.12*end
        y=.37+.90*swing-.68*end+.24*math.sin((f-5246)*.14)
        aim=.69*(1-ramp(5257,5285))+.24*end
        roll=-4.1+6.9*swing-13.6*end
        values=[r*math.sin(angle),y,r*math.cos(angle),math.degrees(math.atan2(aim-y,r)),math.degrees(angle),roll,20.2-1.84*end]
        for key,value in zip(keys,values):
            k=hou.Keyframe()
            k.setFrame(f);k.setValue(float(value));k.setExpression('linear()',hou.exprLanguage.Hscript)
            keys[key].append(k)
    for name,curve in keys.items():cam.parm(name).setKeyframes(curve)
    return points(net,'Original_vocal_and_beats',meta,6.,6.5)
def typography(net,clock):
    group=node(net,'merge','LETTERPRESS',6.,.7,GOLD)
    for i,w in enumerate(WORDS):
        data=np.load(STUDY/(w+'_plate.npz'))
        x=i*3.65
        batch=[data['rim'],data['cap']]
        triangles=[data['rim_tri'],data['cap_tri']+len(batch[0])]
        slots=np.zeros(sum(map(len,batch)))
        if w=='FACTORY':
            pins=data['pins']
            a=np.repeat(pins,6,axis=0)
            studs=np.array([[2.05,0,0],[0,1.84,0],[-2.05,0,0],[0,-1.84,0],[0,0,.01],[0,0,-.01]])
            a[:,:3]+=np.tile(studs,(len(pins),1))
            facets=np.array([[j,(j+1)%4,4] for j in range(4)]+[[(j+1)%4,j,5] for j in range(4)])
            triangles.append((facets[None]+(6*np.arange(len(pins)))[:,None,None]).reshape(-1,3)+len(slots))
            slots=np.concatenate([slots,a[:,5]])
            batch.append(a[:,:5])
            triangles.append(data['wire_tri']+len(slots))
            batch.append(data['wire'])
            slots=np.concatenate([slots,np.zeros(len(data['wire']))])
        p=np.concatenate(batch)
        attrs=dict(P=p[:,:3]*[1/145.,1/145.,1.],part=p[:,3],letter=p[:,4],word=np.full(len(p),i),slot=slots)
        src=points(net,w+'_pattern',attrs,x,5.35,np.concatenate(triangles)[:,::-1].tolist())
        base=wrangle(net,w+'_front',src,clock,'position',x,4.05,GOLD)
        stack=node(net,'copyxform',w+'_Z',x,2.9,AQUA)
        stack.setInput(0,base)
        stack.parm('ncy').setExpression('ch("../CTRL/levels")')
        pitch=(.149,.149,.326,.122)[i]
        spacing='*ch("../CTRL/pitch")' if w=='FACTORY' else ''
        stack.parm('tz').setExpression(f'-{pitch}*max(0.3,ch("../CTRL/depth"))'+spacing)
        art=wrangle(net,w+'_3D',stack,clock,'layers',x,1.78,GOLD)
        art.setInput(2,base)
        group.setNextInput(art)
    return group
def build_scene():
    hou.hipFile.clear(suppress_save_prompt=True)
    hou.setFps(30)
    hou.playbar.setFrameRange(START,END);hou.playbar.setPlaybackRange(START,END)
    hou.setFrame(HERO)
    seq=json.loads((STUDY/'motion.json').read_text())
    obj=hou.node('/obj')
    cam=node(obj,'cam','CAM',-4,0.,AQUA)
    for k,v in dict(resx=3840,resy=2160,aperture=36.,near=.05,far=640.).items():cam.parm(k).set(v)
    cam.setDisplayFlag(False)
    inspect=node(obj,'cam','DETAIL',-4.,-1.8,LILAC)
    for k,v in dict(resx=3840,resy=2160,aperture=36.,focal=30.,near=.04,far=640.,
                     tx=-2.74,ty=-.66,tz=5.2,ry=-29.,rx=-12.5).items():inspect.parm(k).set(v)
    inspect.setDisplayFlag(False)
    net=node(obj,'geo','STAGE',0,0.,CORAL)
    ctrl=controls(net)
    soundtrack(obj)
    clock=key_camera(net,cam,seq)
    elements=[typography(net,clock),*field(net,clock),*jets3d(net,clock)]
    merge=node(net,'merge','WORLD',22.,-2.35,GOLD)
    behind=node(net,'merge','Behind_streams',13.,-2.35,SLATE)
    for geo in elements:
        clean=node(net,'attribdelete','Display_'+geo.name(),geo.position().x(),-.75)
        clean.setInput(0,geo)
        clean.parm('ptdel').set('* ^P ^Cd ^headfade')
        if geo.name()=='REFRACTED_SPRAY':merge.setNextInput(clean)
        else:behind.setNextInput(clean)
    solid=node(net,'attribwrangle','Opaque',15.,-3.35,SLATE)
    solid.setInput(0,behind)
    solid.parm('snippet').set('f@headfade=0.;')
    merge.setNextInput(solid)
    merge.setPosition(hou.Vector2(22.,-4.5))
    viewport=node(net,'attribwrangle','Viewport_alpha',22.,-5.6,SLATE)
    viewport.setInput(0,merge)
    viewport.parm('snippet').set('f@Alpha=1.-f@headfade;')
    output=node(net,'null','OUT_STAGE',22.,-6.75,AQUA)
    output.setInput(0,viewport);output.setDisplayFlag(True);output.setRenderFlag(True)
    note(obj,'IN THE RAINBOW FACTORY     /     FLOW    •    30 fps\nCAM   Animated orbit      /      STAGE   World geometry and controls\nLOOK → OUT_FILM for the illuminated shot. Select CTRL for audio.',(-4.5,1.6,11.,4.5),.32)
    note(net,'01     Repeated plates and illuminated outlines\nCTRL → Confine lights tests each letter against CAM or DETAIL.\nPitch and flow length are multiples of the previous shot.',(-.5,7.7,13.9,9.95))
    out=copnet(obj,output,cam,ctrl)
    # The foreground and coverage share the exact same depth test. The
    # second raster provides the light transmitted through the jet heads.
    look=out.parent()
    ra=look.node('Ink_and_light')
    ra.parm('attributes').set(2)
    ra.parm('name2').set('headfade');ra.parm('outtype2').set('float')
    ra.parm('f1_def2').set(0.)
    under=node(look,'sopimport','Transmitted_scene',-6,5)
    under.parm('usesoppath').set(1);under.parm('soppath').set(behind.path())
    base=node(look,'rasterizegeo','Through_water',-5,3.5,AQUA)
    base.setInput(0,look.node('Framing'));base.setInput(1,under)
    base.parm('outtype1').set('vector3');base.parm('name1').set('Cd')
    base.parmTuple('f3_def1').set((.002,.0025,.01))
    blend=node(look,'blend','Soft_fronts',-1.5,2.65,CORAL)
    blend.setInput(0,ra);blend.setInput(1,base);blend.setInput(2,ra,1)
    look.node('Full_HD').setInput(0,blend)
    settings=ctrl.parmTemplateGroup()
    settings.insertBefore('listen',hou.ToggleParmTemplate('detail','Close-up camera (FACTORY)',default_value=False))
    ctrl.setParmTemplateGroup(settings)
    out.parent().node('Framing').parm('camera').setExpression('ifs(ch("/obj/STAGE/CTRL/detail"),"/obj/DETAIL","/obj/CAM")')
    return out
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--frames',nargs='+',type=int,default=[HERO])
    p.add_argument('--label',default='case')
    p.add_argument('--save',action='store_true')
    p.add_argument('--load',action='store_true')
    args=p.parse_args()
    if args.load:
        hou.hipFile.load(str(FILM),suppress_save_prompt=True)
        film=hou.node('/obj/LOOK/OUT_FILM')
    else:film=build_scene()
    dest=STUDY/args.label
    dest.mkdir(exist_ok=True,parents=True)
    for frame in args.frames:view(film,frame,dest)
    if args.save:
        hou.setFrame(HERO);film.setCurrent(True,True)
        hou.hipFile.save(str(FILM))
        print(FILM,flush=True)
def field(net,clock):
    rng=np.random.default_rng(112)
    group=node(net,'merge','SPECTRUM',18.,.7,AQUA)
    stops=[0.,.012,.024,.07,.104,.256,.31,.359,.521,.54,.76,.939,.98,1.]
    values=[2.13,.45,.88,1.41,.67,.87,.44,.69,1.36,1.,.85,.31,.63]
    for k,(n,m,title) in enumerate([(len(values),133,'Pressure_sheet'),(41,13,'Dye_streams'),(85,5,'Ripples')]):
        lanes=6*n
        spans=np.tile(np.diff(stops),6) if k==0 else (.002+.006*rng.random(lanes)**2)*(1. if k==1 else .56)
        offsets=np.tile(stops[:-1],6) if k==0 else rng.random(lanes)*(1-spans)
        a=dict(lane=np.repeat(np.arange(6),n),kind=np.full(lanes,k),offset=offsets,span=spans,dice=rng.random((lanes,3)),
            tone=np.tile(values,6) if k==0 else np.ones(lanes))
        x=15.6+k*2.8
        src=sheet(net,'Ribbon_'+str(k),lanes,2,m,x,4.6,a)
        group.setNextInput(wrangle(net,title,src,clock,'stream',x,2.8))
    layers=[(.03,2.44),(.04,.04),(.23,.27),(.09,.19),(.91,1.13),(.57,.612),(-.015,-.015)]
    table=np.array([[slot,j,k,*ranges] for slot in range(18) for j in range(72) for k,ranges in enumerate(layers)])
    params=dict(zip(['arch','seg','part','low','high'],table.T))
    src=sheet(net,'Tunnel_sectors',len(table),2,2,24.,4.6,params)
    drum=wrangle(net,'Conduit',src,clock,'conduit',24.,2.8,LILAC)
    note(net,'02     Six channels / +Z flow\nThe beam passes under the stacked plates.',(15.,7.7,25.5,9.5))
    return group,drum
def jets3d(net,clock):
    from flights import CUES
    bank=np.load(STUDY/'FACTORY_plate.npz')['anchors']
    rng=np.random.default_rng(672)
    rows=[]
    for word,letter,u,v,frame,power,bias in CUES:
        if word!=3:continue
        available=bank[(bank[:,4]==letter)&(bank[:,5]==0)]
        a=available[np.argmin(np.sum((available[:,:2]-[u*1512,(1-v)*314])**2,axis=1))]
        rows.append([*a[:4],frame,power,1.])
    lip=bank[(bank[:,5]==0)&((bank[:,1]<22)|(bank[:,1]>298)|(bank[:,0]<30)|(bank[:,0]>1480))]
    for i in range(36):
        a=lip[int((i+rng.random())*len(lip)/36)]
        rows.append([*a[:4],0,.23+.48*rng.random(),0.])
    rows=np.column_stack((np.asarray(rows),rng.random(len(rows))*6.28))
    group=node(net,'merge','REFRACTED_SPRAY',33.,.7,CORAL)
    # A branch shares its source with the parent. Keep the full widths and
    # event timing identical on both sides of every split.
    width=np.where(rows[:,6]>0,.52+.80*rows[:,5]**1.6,.14+.45*(.5+.5*np.sin(rows[:,7]))**2)
    forks=np.where(rows[:,6]>0,np.where(rows[:,5]>=1.09,3,np.where(rows[:,5]>=.69,2,1)),np.where(width>.54,2,1))
    for mode,(name,cnt,across,along) in enumerate([('Feed',1,5,26),('Splash',3,7,37),('Splits',4,2,26),('Needles',14,2,5),('Drops',12,2,5)]):
        a=np.repeat(rows,cnt,axis=0)
        n=len(a)
        x=27.3+mode*2.7
        src=sheet(net,'Lip_'+str(mode),n,across,along,x,4.6,dict(
            site=np.column_stack([a[:,:2],np.full(n,-.006)]),outward=np.column_stack([a[:,2:4],np.zeros(n)]),
            mode=np.full(n,mode),start=a[:,4],strength=a[:,5],burst=a[:,6],phase=a[:,7],
            beam=np.repeat(width,cnt),branches=np.repeat(forks,cnt),strand=np.tile(np.arange(cnt),len(rows)),
            dice=rng.random((n,3)),jitter=rng.random((n,3))))
        jet=wrangle(net,name,src,clock,'breakwater',x,2.8,CORAL)
        jet.setInput(2,net.node("FACTORY_3D"))
        if mode==0:jet.setInput(3,net.node("Pressure_sheet"))
        group.setNextInput(jet)
    note(net,'03     Sheet flow and splitting\nCTRL controls deflection, separation and transparency at the tips.',(27.,7.7,39.8,9.5))
    mist=node(net,'merge','ATOMIZATION',45.,.7,CORAL)
    for mode,(name,n,m) in enumerate([('Spindrift',2381,3),('Free_spray',1763,4),('Through_air',848,2)]):
        x=42.+mode*3.
        a=bank[rng.integers(len(bank),size=n)]
        src=sheet(net,'Grains_'+str(mode),n,2,m,x,4.6,dict(
            site=np.column_stack([a[:,:2],np.full(n,-.006)]),outward=np.column_stack([a[:,2:4],np.zeros(n)]),
            mode=np.full(n,mode),dice=rng.random((n,3)),jitter=rng.random((n,3))))
        mist.setNextInput(wrangle(net,name,src,clock,'aerosol',x,2.8,CORAL))
    note(net,'04     Fine spray and airborne traces\nShort droplets carry the dye of their parent channel.',(41.5,7.7,51.,9.5))
    return [group,mist]
if __name__=='__main__':main()
