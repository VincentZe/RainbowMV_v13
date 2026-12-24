"""Houdini 22 Python, run only via hython. Build self-contained SOP assets and caches."""
import sys
sys.dont_write_bytecode=True
import argparse, json, math, time
from pathlib import Path
import hou, numpy as np
if hou.isUIAvailable():
    raise RuntimeError('Use hython, this build owns an independent scene.')

HERE=Path(__file__).resolve().parent
OUT=HERE.parents[1]/'out/cycles/houdini'
SHOTS=json.loads((HERE/'shots.json').read_text())
FPS=30
# seed count and control vertices per filament, by stream
LAYERS={
 'factory':[('Shear_the_edges',2350,11),('Molten_ink',520,23),('Skip_across_face',1460,6),('Eject_sparks',3250,4)],
 'vortex':[('Subsurface_current',120,122),('Rising_filaments',432,64),('Crown_spray',4900,5),('Crest_pearls',1350,10),('Feed_the_bore',270,52),('Folding_silk',12*25,91)],
 'lens':[('Primary_front',11,385),('Refracted_echoes',185,35),('Rim_discharges',170,37),('Shattered_light',3150,6),('Filament_forks',150,35)]}
DESCRIPTIONS={
 'factory':'The original ink outline emits in the rolling beam frame. Pores on the stroke edge separate two depths of light. The counters stay clear.',
 'vortex':'Twelve winding channels track the captured six colours. The crown rises with the shutters, breaks into spray and meets the six streams below.',
 'lens':'Pressure runs outwards on the entrance glass. Impact on the mechanical stops splits the shock into short, curved discharges.'}
CONTROLS={
 'factory':[('force','Pressure',1),('fray','Edge lift',1),('flight','Trail length',1)],
 'vortex':[('lift','Crown height',1),('curl','Shear',1),('draw','Inward speed',1),('fold','Silk width',1)],
 'lens':[('velocity','Wave speed',1),('shatter','Ejection',1),('ripple','Ripple',1)]}
def put(geo,key,vals):
    a=np.ascontiguousarray(vals,np.float32)
    if key!='P':
        geo.addAttrib(hou.attribType.Point,key,(0.,)*a.shape[-1] if a.ndim>1 else 0.)
    geo.setPointFloatAttribValuesFromString(key,a.tobytes())

def stash(net,name,values):
    g=hou.Geometry()
    g.createPoints([tuple(x) for x in np.asarray(values['P']).tolist()])
    for k,v in values.items():
        if k!='P':put(g,k,v)
    node=net.createNode('stash',name)
    node.parm('stash').set(g)
    node.setColor(hou.Color((.19,.31,.42)))
    return node

def curves(net,name,n,m,k,rng,glyph):
    x=np.arange(n*m)
    a=np.arange(n,dtype=np.float32)
    line=hou.Geometry()
    line.createPoints([(0.,0.,0.)]*(m*n))
    if name=='Folding_silk':
        # Surface topology and the exposure sampler share one ordered grid.
        faces=[(i,i+1,i+m+1,i+m) for j in range(n) if j%25!=24 for i in range(j*m,j*m+m-1)]
        line.createPolygons(faces,True)
    else:
        line.createPolygons([tuple(range(j,j+m)) for j in range(0,n*m,m)],False)
    put(line,'arc',(x%m)/(m-1))
    put(line,'strand',a.repeat(m))
    put(line,'stream',np.full(len(x),k))
    put(line,'seed',rng.random((n,3)).repeat(m,axis=0))
    put(line,'dice',rng.random((n,3)).repeat(m,axis=0))
    if glyph is not None:
        data=glyph[rng.choice(len(glyph),n,replace=False)]
        put(line,'site',data[:,[0,1,4]].repeat(m,axis=0))
        put(line,'outward',data[:,[2,3,5]].repeat(m,axis=0))
    src=net.createNode('stash','Sources_'+name)
    src.parm('stash').set(line)
    src.setColor(hou.Color((.21,.29,.35)))
    return src

def camera(obj,shot,items):
    cam=obj.createNode('cam','CAM_'+shot.upper())
    for k,v in dict(aperture=36.,resx=1920,resy=1080,near=items[0]['near'],far=items[0]['far']).items():
        cam.parm(k).set(v)
    cam.parm('vm_background').set('$HIP/../refs/'+shot+'/$F5-original.png')
    transforms=[hou.Matrix4(i['camera']) for i in items]
    angles=np.unwrap(np.array([list(m.extractRotates()) for m in transforms]),axis=0,period=360.)
    channels={}
    for i,(p,rotation) in enumerate(zip(items,angles)):
        values=list(p['camera'][12:15])+list(rotation)+[36.*9./32./math.tan(math.radians(p['fov']*.5))]
        for key,v in zip(['tx','ty','tz','rx','ry','rz','focal'],values):
            frame=hou.Keyframe()
            frame.setFrame(p['f'])
            frame.setValue(float(v))
            frame.setExpression('linear()',hou.exprLanguage.Hscript)
            channels.setdefault(key,[]).append(frame)
    for k,keys in channels.items():cam.parm(k).setKeyframes(keys)
    cam.setPosition(hou.Vector2(2.8,1.))
    cam.setDisplayFlag(False)
    cam.setColor(hou.Color((.39,.46,.25)))
    return cam

def controls(net,shot):
    c=net.createNode('null','CTRL')
    group=c.parmTemplateGroup()
    for key,label,value in CONTROLS[shot]+[('brightness','Light',1),('weight','Filament width',1)]:
        group.append(hou.FloatParmTemplate(key,label,1,default_value=(float(value),),min=0,max=2.4))
    for i,(name,n,m) in enumerate(LAYERS[shot]):
        group.append(hou.ToggleParmTemplate('pass%d'%i,name.replace('_',' '),default_value=True))
    c.setParmTemplateGroup(group)
    c.setColor(hou.Color((.87,.45,.13)))
    c.setUserData('nodeshape','circle')
    return c

def build(shot,dest):
    assert not hou.isUIAvailable()
    hou.hipFile.clear(suppress_save_prompt=True)
    hou.setFps(FPS)
    meta=SHOTS[shot]
    lo,hi=meta['first'],meta['last']
    items=[json.loads((OUT/'refs'/shot/f'{i:05d}.json').read_text()) for i in range(lo,hi+1)]
    hou.playbar.setFrameRange(lo,hi)
    hou.playbar.setPlaybackRange(lo,hi)
    hou.setFrame(meta['hero'])
    obj=hou.node('/obj')
    cam=camera(obj,shot,items)
    net=obj.createNode('geo','FX_'+shot.upper())
    net.setColor(hou.Color((.16,.51,.58)))
    control=controls(net,shot)
    vals={'P':np.array([d['camera'][12:15] for d in items])}
    for k in ['spin','beat','bore','dip','ox','oy','focal','roll','kick','amount','spread']:
        if k in items[0]:vals[k]=np.array([r[k] for r in items])
    sample=stash(net,'Motion_samples',vals)
    glyph=None
    grid=None
    if shot=='factory':
        glyph=np.load(OUT/'setup/glyph.npy')
        grid=stash(net,'Animated_type_surface',dict(P=np.asarray([it['grid'] for it in items]).reshape(-1,3)))
    source='\n'.join((HERE/k).read_text(encoding='utf8') for k in ['common.vfl',shot+'.vfl'])
    rng=np.random.default_rng(731*lo+13)
    merge=net.createNode('merge','Combine_streams')
    for k,(name,n,m) in enumerate(LAYERS[shot]):
        seeds=curves(net,name,n,m,k,rng,glyph)
        wr=net.createNode('attribwrangle',name)
        wr.parm('class').set('point')
        wr.parm('snippet').set(source.replace('RF_FIRST',str(lo)))
        wr.setInput(0,seeds);wr.setInput(1,sample)
        if grid is not None:wr.setInput(2,grid)
        wr.setColor(hou.Color([(.28,.55,.6),(.43,.33,.62),(.66,.44,.33),(.48,.57,.25),(.32,.44,.66),(.65,.32,.43)][k]))
        merge.setNextInput(wr)
        seeds.setPosition(hou.Vector2(k*3,3.2))
        wr.setPosition(hou.Vector2(k*3,1.8))
    mid=(len(LAYERS[shot])-1)*1.5
    merge.setPosition(hou.Vector2(mid,0))
    output=net.createNode('null','OUT')
    output.setInput(0,merge)
    output.setPosition(hou.Vector2(mid,-1.3))
    output.setColor(hou.Color((.22,.61,.45)))
    # The viewport does not consistently honour Alpha on open polylines.
    # Cull dead fibres for display only. OUT always keeps stable point IDs.
    display=net.createNode('attribwrangle','VIEW')
    display.setInput(0,output)
    display.parm('class').set('point')
    display.parm('snippet').set('if(f@Alpha<.003) removepoint(0,@ptnum); else { @Cd*=min(1.0,sqrt(f@Alpha*2.)); f@Alpha=min(1.,f@Alpha*1.75); }')
    display.setPosition(hou.Vector2(mid,-2.6))
    display.setColor(hou.Color((.28,.54,.79)))
    display.setDisplayFlag(True)
    output.setRenderFlag(True)
    control.setPosition(hou.Vector2(-2.5,5.1))
    sample.setPosition(hou.Vector2(mid,5.))
    if grid is not None:grid.setPosition(hou.Vector2(mid+3.,5.))
    for parent in (obj,net):
        note=parent.createStickyNote()
        note.setText('RF  /  '+shot.upper()+'     '+str(lo)+' - '+str(hi)+'   |   30 fps\n'+DESCRIPTIONS[shot]+
            '\nAdjust CTRL. VIEW is a display proxy. Use OUT for caches. Film frame numbers are absolute.')
        note.setBounds(hou.BoundingRect(-2.5,6.2,10.7,8.4) if parent==net else hou.BoundingRect(-2.5,2.4,10.7,4.7))
        note.setTextSize(.28)
    net.setPosition(hou.Vector2(0.,1.))
    control.setCurrent(True,True)
    ensure(output)
    ensure(display)
    check_cam(cam,items)
    hou.setFrame(meta['hero'])
    dest.parent.mkdir(parents=True,exist_ok=True)
    hou.hipFile.save(str(dest))
    print('HIP',dest,output.geometry().intrinsicValue('pointcount'),flush=True)
    return output

def check_cam(camera,items):
    error=0.
    for item in items:
        mat=camera.worldTransformAtTime(hou.frameToTime(item['f']))
        focal=camera.parm('focal').evalAtFrame(item['f'])
        fov=math.degrees(2*math.atan(36.*9./32./focal))
        error=max(error,abs(fov-item['fov']),float(np.max(np.abs(np.array(mat.asTuple())-item['camera']))))
    print('CAMERA',len(items),error,flush=True)
    assert error<.0001

def ensure(node):
    node.cook(force=True)
    errors=[(x.path(),x.errors()) for x in node.parent().children() if x.errors()]
    if errors:raise RuntimeError(str(errors)[:2100])
    g=node.geometry()
    assert g is not None and g.findPointAttrib('width') is not None,node.path()
    return g

def cache(out,shot,frames,draft):
    folder=OUT/('test' if draft else 'cache')/shot
    folder.mkdir(exist_ok=True,parents=True)
    expected=sum(n*m for _,n,m in LAYERS[shot])
    for f in frames:
        start=time.monotonic()
        hou.setFrame(f)
        g=ensure(out)
        assert g.intrinsicValue('pointcount')==expected
        def get(key):return np.frombuffer(g.pointFloatAttribValuesAsString(key),np.float32).reshape(expected,-1)
        attrs=np.concatenate([get(key) for key in ['P','Cd','width','Alpha','arc','stream']],axis=1)
        assert attrs.shape==(expected,10) and np.all(np.isfinite(attrs)),f
        assert attrs[:,6:].min()>=-1e-6
        np.save(folder/f'{f:05d}.npy',attrs)
        ctrl=out.parent().node('CTRL')
        ui={p:ctrl.evalParm(p) for p in ['brightness','weight','pass0']+[q[0] for q in CONTROLS[shot]]}
        (folder/f'{f:05d}.json').write_text(json.dumps(ui))
        if not draft:g.saveToFile(str(folder/f'{f:05d}.bgeo.sc'))
        if f%10==0 or f in (frames[0],frames[-1]):
            print('COOK',shot,f,round(time.monotonic()-start,3),'sec',round(float(attrs[:,7].max()),3),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('shots',nargs='+',choices=list(SHOTS))
    p.add_argument('--frames')
    p.add_argument('--step',type=int)
    p.add_argument('--build',action='store_true')
    p.add_argument('--draft',action='store_true')
    p.add_argument('--no-cache',action='store_true')
    args=p.parse_args()
    for shot in args.shots:
        item=SHOTS[shot]
        dest=OUT/('test' if args.draft else 'sets')/('RF_'+shot+'.hip')
        if args.build:output=build(shot,dest)
        else:
            hou.hipFile.load(str(dest),suppress_save_prompt=True,ignore_load_warnings=False)
            output=hou.node('/obj/FX_'+shot.upper()+'/OUT')
        if args.no_cache:continue
        frames=list(range(item['first'],item['last']+1,args.step or 1))
        if args.frames:frames=list(map(int,args.frames.split(',')))
        assert all(item['first']<=f<=item['last'] for f in frames)
        cache(output,shot,frames,args.draft)
