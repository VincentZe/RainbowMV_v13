"""hython. Extend a copy of the approved lettering test, retaining its grid."""
import sys
sys.dont_write_bytecode=True
from build import np,hou,OUT,HERE,ensure,put,SHOTS
import argparse
D=OUT/'test/prism'
D.mkdir(exist_ok=True)
FILE=OUT/'sets/RF_factory_prism.hip'
# Targets in type UV. Snap to actual outlines, including the internal openings.
CUES=[
 (0,.081,.18,5286,.78),(1,.196,.98,5288,1.04),(5,.732,.255,5288,.47),
 (2,.254,.28,5290,1.23),(6,.956,.54,5290,.6),(3,.442,.99,5292,.61),
 (4,.661,.675,5294,1.24),(0,.079,.541,5294,.81),(5,.771,.5,5295,.48),
 (2,.356,.878,5296,.99),(3,.505,.174,5298,1.04),(6,.997,.026,5299,.68),
 (5,.825,.39,5301,1.33),(1,.11,.73,5301,.55),(4,.57,.88,5303,.56),
 (6,.888,.44,5304,1.16),(2,.271,.84,5305,.44),
 (0,.003,.34,5307.3,.82),(1,.209,.976,5308,1.37),(2,.364,.52,5307.6,.65),
 (3,.502,.174,5308.05,.91),(4,.583,.99,5308.06,1.2),(5,.825,.42,5308.3,1.18),
 (6,.994,.052,5307.5,.68),(5,.809,.947,5310,.46),(6,.948,.79,5312,.79),
 (0,.052,.995,5312,.52),(4,.555,.121,5314,.55)]
LAYERS=[('Beam_cores',1,88),('Spectral_fibres',12,48),('Aperture_glints',10,46),('Offcuts',61,7)]
def make():
    hou.hipFile.load(str(OUT/'sets/RF_factory.hip'),suppress_save_prompt=True)
    net=hou.node('/obj/FX_FACTORY')
    ctrl=net.createNode('null','PRISM')
    ctrl.setColor(hou.Color((.97,.62,.19)))
    group=ctrl.parmTemplateGroup()
    for k,title in [('power','Energy'),('length','Reach'),('thickness','Beam width'),('scatter','Spread'),('aperture','Star length'),('bloom','Glint gain')]:
        group.append(hou.FloatParmTemplate(k,title,1,default_value=(1.,),min=0,max=2.4))
    for j,(label,_,_) in enumerate(LAYERS):
        group.append(hou.ToggleParmTemplate(f'pass{j}',label.replace('_',' '),default_value=True))
    ctrl.setParmTemplateGroup(group)
    ctrl.setPosition(hou.Vector2(12.,5.3))
    note=net.createStickyNote()
    note.setBounds(hou.BoundingRect(11.5,6.2,24.,8.4))
    note.setText('FACTORY   /   PRISM     |     F5290   F5294   F5301   F5308   F5312\nSelect PRISM to tune the rays. OUT_PRISM is the separate light pass.\nVIEW shows the geometry. The optical halo is added in prism_stills.py.')
    note.setTextSize(.28)
    src=np.load(OUT/'setup/glyph.npy')
    sites=[]
    for letter,x,y,frame,strength in CUES:
        p=src[(src[:,4]==letter)&(src[:,5]==0)]
        sites.append(p[np.argmin((((p[:,:2]-[x,y])*[4.17,1.])**2).sum(axis=1))])
    sites=np.array(sites)
    cues=np.array(CUES)
    start=(HERE/'common.vfl').read_text().replace('RF_FIRST',str(SHOTS['factory']['first']))
    header=(HERE/'factory.vfl').read_text().split('vector N=')[0]
    program=start+'\n'+header+'\n'+(HERE/'prism.vfl').read_text()
    rng=np.random.default_rng(56391)
    merge=net.createNode('merge','OUT_PRISM')
    for k,(name,count,m) in enumerate(LAYERS):
        geo=hou.Geometry()
        n=count*len(CUES)
        geo.createPoints([(0.,0.,0.)]*(n*m))
        geo.createPolygons([tuple(range(i,i+m)) for i in range(0,n*m,m)],False)
        idx=np.arange(n*m)//(count*m)
        put(geo,'arc',(np.arange(n*m)%m)/(m-1))
        put(geo,'strand',np.arange(n*m)//m)
        put(geo,'ray',np.arange(n*m)//m%count)
        put(geo,'stream',np.full(n*m,k))
        put(geo,'seed',rng.random((n,3)).repeat(m,axis=0))
        put(geo,'dice',rng.random((n,3)).repeat(m,axis=0))
        put(geo,'site',sites[idx,:][:,[0,1,4]])
        put(geo,'onset',cues[idx,3])
        put(geo,'strength',cues[idx,4])
        seed=net.createNode('stash','Sites_'+name)
        seed.parm('stash').set(geo)
        wr=net.createNode('attribwrangle',name)
        wr.parm('class').set('point')
        wr.parm('snippet').set(program)
        wr.setInput(0,seed)
        wr.setInput(1,net.node('Motion_samples'))
        wr.setInput(2,net.node('Animated_type_surface'))
        merge.setNextInput(wr)
        seed.setPosition(hou.Vector2(13.+3*k,3.2))
        wr.setPosition(hou.Vector2(13.+3*k,1.8))
        wr.setColor(hou.Color((.23,.53,.62)))
    merge.setPosition(hou.Vector2(17.5,-.1))
    merge.setColor(hou.Color((.84,.48,.28)))
    allfx=net.createNode('merge','Type_and_prism')
    allfx.setInput(0,net.node('OUT'))
    allfx.setInput(1,merge)
    allfx.setPosition(hou.Vector2(9.,-2.6))
    display=net.node('VIEW')
    display.setInput(0,allfx)
    display.setPosition(hou.Vector2(9.,-3.8))
    display.setDisplayFlag(True)
    allfx.setRenderFlag(True)
    ctrl.setCurrent(True,True)
    hou.setFrame(5308)
    ensure(merge)
    ensure(display)
    hou.hipFile.save(str(FILE))
    print(FILE,flush=True)
def export(f):
    hou.setFrame(f)
    geo=ensure(hou.node('/obj/FX_FACTORY/OUT_PRISM'))
    n=geo.intrinsicValue('pointcount')
    names=['P','Cd','width','Alpha','arc','stream','tint','burst']
    data=np.concatenate([np.frombuffer(geo.pointFloatAttribValuesAsString(k),np.float32).reshape(n,-1) for k in names],axis=1)
    assert np.isfinite(data).all()
    np.save(D/f'{f:05d}.npy',data)
    print('PRISM',f,n,round(float(data[:,7].max()),3),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--build',action='store_true')
    p.add_argument('--frames',nargs='+',type=int,default=[5290,5294,5301,5308,5312])
    args=p.parse_args()
    if args.build:make()
    hou.hipFile.load(str(FILE),suppress_save_prompt=True)
    for f in args.frames:
        assert 5281<=f<=5323
        export(f)
