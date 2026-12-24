"""Author a standalone editable native Houdini shot with SOP geometry and COP light."""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
import argparse,json,subprocess,time
import numpy as np,hou
from PIL import Image
if hou.isUIAvailable():raise RuntimeError('Use the separate hython authoring process')
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]/'out/cycles/houdini'
STUDY=ROOT/'test/line'
WORDS=['IN','THE','RAINBOW','FACTORY']
START=5246
END=5337
HERO=5301
FILM=ROOT/'sets'/'RF_In_The_Rainbow_Factory.hip'
AQUA=(.16,.54,.58)
CORAL=(.73,.29,.19)
GOLD=(.82,.56,.13)
LILAC=(.42,.31,.63)
SLATE=(.22,.28,.36)

def node(net,kind,title,x,y,color=SLATE):
    n=net.createNode(kind,title)
    n.setPosition(hou.Vector2(x,y))
    n.setColor(hou.Color(color))
    return n
def note(net,txt,box,size=.28):
    memo=net.createStickyNote()
    memo.setText(txt)
    memo.setBounds(hou.BoundingRect(*box))
    memo.setTextSize(size)
def points(net,name,attrs,x,y,polys=None):
    count=len(next(iter(attrs.values())))
    g=hou.Geometry()
    g.createPoints([(0,0,0)]*count)
    if polys is not None:g.createPolygons(polys,True)
    for field,values in attrs.items():
        a=np.ascontiguousarray(values,dtype=np.float32)
        if field!='P':g.addAttrib(hou.attribType.Point,field,(0.,)*a.shape[-1] if a.ndim>1 else 0.)
        g.setPointFloatAttribValuesFromString(field,a.tobytes())
    m=node(net,'stash',name,x,y)
    m.parm('stash').set(g)
    return m
def sheet(net,name,n,r,c,x,y,attribs):
    count=n*c*r
    p=np.arange(count)
    start=p[((p%c)<c-1)&((p//c%r)<r-1)]
    faces=np.stack([start,start+c,start+c+1,start+1],axis=1)
    a={'local':np.column_stack([(p%c)/(c-1),(p//c%r)/(r-1),p//(c*r)])}
    for k,v in attribs.items():a[k]=np.asarray(v).repeat(c*r,axis=0)
    return points(net,name,a,x,y,faces.tolist())
def timed(cam,net,seq):
    meta={'P':[[s['ox'],s['oy'],0] for s in seq]}
    for tag in ['focal','kick','hat','snare','flow','focus','roll','turn','wash','spread']:meta[tag]=[s[tag] for s in seq]
    for i,w in enumerate(WORDS):
        for key,alias in [('alpha','opacity'),('age','age'),('exit','exit'),('trail','trail')]:
            meta[alias+str(i)]=[s['slots'].get(w,{}).get(key,0.) for s in seq]
    grids=[]
    keys=[]
    for item in seq:
        eye=item['focal']
        for w in WORDS:
            pts=np.zeros((909,3))
            if w in item['slots']:
                pts=np.asarray(item['slots'][w]['grid']).reshape(-1,3)
                pts[:,:2]=pts[:,:2]*[1.,-1.]*(-eye/pts[:,2,None])+[960.,540.]
            grids.append(pts)
        k=hou.Keyframe()
        k.setFrame(item['f']);k.setValue(36.*eye/1920.)
        k.setExpression('linear()',hou.exprLanguage.Hscript)
        keys.append(k)
    cam.parm('focal').setKeyframes(keys)
    return (points(net,'Cues_30FPS',meta,4.,6.),points(net,'Lyric_surfaces',dict(P=np.concatenate(grids)),8.,6.))
def logic(net,title,seed,clocks,program,x,y,color=AQUA,source=None):
    n=node(net,'attribwrangle',title,x,y,color)
    n.parm('class').set('point')
    data=(HERE/'common.vfl').read_text()+'\n'+(source or (HERE/(program+'.vfl')).read_text())
    n.parm('snippet').set(data)
    n.setInput(0,seed)
    for i,k in enumerate(clocks):n.setInput(i+1,k)
    return n
def knobs(net):
    c=node(net,'null','CTRL',0.,6.,GOLD)
    g=c.parmTemplateGroup()
    for k,label,v in [('echo','Trailing offsets',1),('depth','Distance between plates',1),('ribbon','Rainbow span',1),('speed','Flow speed',1),('bars','Beam width',1),('length','Beam reach',1),('power','Ray energy',1),('glint','Sparkle',1),('dust','Air traces',1),('shell','Tunnel light',1),('glow','Glow',1)]:
        g.append(hou.FloatParmTemplate(k,label,1,default_value=(float(v),),min=0,max=2.))
    g.append(hou.FloatParmTemplate('mouth','Vanishing point trim',1,default_value=(.63,),min=0,max=1.24))
    g.append(hou.IntParmTemplate('layers','Trailing plates',1,default_value=(6,),min=0,max=6,min_is_strict=True,max_is_strict=True))
    listen=hou.ButtonParmTemplate('listen','Use embedded audio on timeline')
    listen.setScriptCallback('audiopanel -m 0 -s o /obj/SOUND/CUE -o d 1')
    listen.setScriptCallbackLanguage(hou.scriptLanguage.Hscript)
    g.append(listen)
    c.setParmTemplateGroup(g)
    c.setUserData('nodeshape','circle')
    return c
def soundtrack(obj):
    # The edit indexes the MP3 at F/30. Houdini's F1 is time zero.
    # Store the decoded excerpt and its offset, then discard all readers.
    rate=48000
    count=rate//30
    path=STUDY/'cue.wav'
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(HERE.parents[2]/'assets/audio/rainbow.mp3'),
        '-af',f'aresample={rate},atrim=start_sample={START*count}:end_sample={(END+1)*count},asetpts=PTS-STARTPTS',
        '-ac','2','-c:a','pcm_s16le',str(path)],check=True)
    net=node(obj,'chopnet','SOUND',8.5,0.,LILAC)
    reader=net.createNode('file')
    reader.parm('file').set(path.as_posix())
    shift=net.createNode('shift')
    shift.setInput(0,reader)
    shift.parm('units').set('samples')
    shift.parm('start').set((START-1)*count)
    cue=node(net,'stash','CUE',0.,0.,LILAC)
    cue.setInput(0,shift)
    cue.parm('stashinput').pressButton()
    cue.setInput(0,None)
    shift.destroy()
    reader.destroy()
    assert cue.sampleRange()==((START-1)*count,END*count-1)
    assert cue.sampleRate()==rate and len(cue.tracks())==2
    cue.setDisplayFlag(True)
    note(net,'48 kHz stereo   /   F5246 – 5337\nUse the audio button on STAGE → CTRL for timeline playback.',(-.5,1.5,12.,3.5))
def letters(net,clock):
    nodes=[]
    for i,word in enumerate(WORDS):
        data=np.load(STUDY/(word+'.npz'))
        pts,tri=data['pts'],data['tri']
        # The outline and fill use independent, parallel planes. Reuse only
        # the silhouettes for the echo stack so the counters stay punched.
        outline=pts[:,3]==1
        profile=pts[outline]
        reindex=np.cumsum(outline)-1
        echo=reindex[tri[outline[tri[:,0]]]]
        layers=np.concatenate([pts,np.tile(profile,(6,1))])
        ids=np.concatenate([np.zeros(len(pts)),np.repeat(np.arange(1,7),len(profile))])
        alltris=np.concatenate([tri]+[echo+len(pts)+len(profile)*j for j in range(6)])
        attrs=dict(local=np.column_stack([layers[:,:2],np.zeros(len(layers))]),copyid=ids,word=np.full(len(layers),i),letter=layers[:,2],plate=layers[:,3])
        x=i*3.1
        base=points(net,'Outlines_'+word,attrs,x,3.6,alltris.tolist())
        posed=logic(net,word+'_PLATES',base,clock,'type',x,2.)
        nodes.append(posed)
    combined=node(net,'merge','LYRICS',4.65,.4,AQUA)
    for n in nodes:combined.setNextInput(n)
    return combined
def rainbow(net,clock):
    rng=np.random.default_rng(2101)
    merge=node(net,'merge','SPECTRUM',13.,.4,AQUA)
    stops=[0.,.012,.024,.07,.104,.256,.31,.359,.521,.54,.76,.939,.98,1.]
    values=[2.13,.45,.88,1.41,.67,.87,.44,.69,1.36,1.,.85,.31,.63]
    for k,(n,m,title) in enumerate([(len(values),78,'Six_tracks'),(48,11,'Moving_ink'),(118,4,'Fine_strands')]):
        lanes=6*n
        channel=np.repeat(np.arange(6),n)
        spans=np.tile(np.diff(stops),6) if k==0 else (.002+.006*rng.random(lanes)**2)*(1. if k==1 else .52)
        offsets=np.tile(stops[:-1],6) if k==0 else rng.random(lanes)*(1-spans)
        a=dict(channel=channel,kind=np.full(lanes,k),offset=offsets,span=spans,dice=rng.random((lanes,3)),
            value=np.tile(values,6) if k==0 else np.ones(lanes))
        x=10.8+k*2.7
        g=sheet(net,'Strips_'+str(k+1),lanes,2,m,x,3.6,a)
        merge.setNextInput(logic(net,title,g,clock[:1],'ribbon',x,2.))
    return merge
def tunnel(net,clock):
    layers=[(.035,1.86,.13),(.05,.05,.13),(.14,.41,.035),(.62,.67,.02),(.052,.128,.026),(.91,1.07,0.),(.0,.0,.04)]
    data=np.array([[slot,j,k,*ranges] for slot in range(12) for j in range(81) for k,ranges in enumerate(layers)])
    params=dict(zip(['bay','segment','kind','start','end','z'],data.T))
    g=sheet(net,'Inductor_sectors',len(data),2,2,19.,3.6,params)
    return logic(net,'Gate_array',g,clock[:1],'tunnel',19.,2.,LILAC)
def jets(net,clock):
    from flights import CUES
    rng=np.random.default_rng(713)
    sites=[np.load(STUDY/(w+'.npz'))['sites'] for w in WORDS]
    slots=[]
    for word,letter,x,y,t,energy,angle in CUES:
        contours=sites[word]
        candidates=contours[(contours[:,2]==letter)&(contours[:,3]==0)]
        pos=candidates[np.argmin((((candidates[:,:2]-[x,y])*[.688*len(WORDS[word]),1.])**2).sum(axis=1))]
        slots.append([*pos[:2],0.,word,t,energy,angle])
    group=node(net,'merge','LIGHT_BARS',24.,.4,CORAL)
    for kind,(name,cnt,rows,cols) in enumerate([('Faceted_beams',1,11,13),('Spectral_splits',6,2,9),('Star_glints',8,2,17)]):
        a=np.repeat(slots,cnt,axis=0)
        x=21.5+kind*3.
        geo=sheet(net,'Contacts_'+str(kind+1),len(a),rows,cols,x,3.6,dict(
            kind=np.full(len(a),kind),ray=np.tile(np.arange(cnt),len(slots)),dice=rng.random((len(a),3)),
            site=a[:,:3],word=a[:,3],onset=a[:,4],energy=a[:,5],angle=a[:,6]))
        group.setNextInput(logic(net,name,geo,clock,'rays',x,2.,CORAL))
    return group
def spray(net,clock):
    rng=np.random.default_rng(1248)
    group=node(net,'merge','INK_SPRAY',34.,.4,CORAL)
    tables=[np.load(STUDY/(word+'.npz'))['sites'] for word in WORDS]
    for kind,(title,n,m) in enumerate([('Frayed_lip',1970,3),('Scour',1210,2),('Skipping_sparks',1683,2),('Air',485,2),('Rush',1520,2)]):
        word=rng.choice(4,n,p=[.04,.04,.18,.74])
        sites=np.zeros((n,4))
        for i,t in enumerate(tables):
            mask=word==i
            sites[mask]=t[rng.integers(len(t),size=mask.sum())]
        x=29.8+2.53*kind
        geo=sheet(net,'Seeds_'+str(kind+1),n,2,m,x,3.6,dict(word=word,kind=np.full(n,kind),
            site=sites[:,:3],letter=sites[:,2],counter=sites[:,3],dice=rng.random((n,3)),noise=rng.random((n,3))))
        group.setNextInput(logic(net,title,geo,clock,'spray',x,2.,CORAL))
    return group
def copnet(obj,render,cam,ctrl):
    net=node(obj,'copnet','LOOK',5.,0.,GOLD)
    ca=node(net,'cameraimport','Framing',0,5)
    ca.parm('camera').set(cam.path());ca.parm('timesample').set('animated')
    so=node(net,'sopimport','Scene',3,5)
    so.parm('usesoppath').set(1);so.parm('soppath').set(render.path())
    ra=node(net,'rasterizegeo','Ink_and_light',1.5,3.5,AQUA)
    ra.setInput(0,ca);ra.setInput(1,so)
    ra.parm('outtype1').set('vector3');ra.parm('name1').set('Cd')
    ra.parmTuple('f3_def1').set((.002,.0025,.01))
    rs=node(net,'resample','Full_HD',1.5,2,AQUA)
    rs.setInput(0,ra);rs.parm('filter').set('box');rs.parm('basesize').set('parm')
    rs.parmTuple('resolution').set((1920,1080))
    prev=rs
    for i,(title,gain,threshold,radius) in enumerate([('Hot_core',.54,1.,4.),('Scattered_light',.72,1.08,23.)]):
        bloom=node(net,'glow',title,1.5,.5-1.5*i,CORAL)
        bloom.setInput(0,prev)
        bloom.parm('units').set(0);bloom.parm('size_pixel').set(radius)
        bloom.parm('size').set(radius/960)
        bloom.parm('bright').setExpression('ch("/obj/STAGE/CTRL/glow")*'+str(gain))
        bloom.parm('threshold').set(threshold)
        prev=bloom
    cache=node(net,'cache','Loop_frames',1.5,-2.5,AQUA)
    cache.parm('maxframes').set(END-START+1)
    cache.setInput(0,prev)
    out=node(net,'null','OUT_FILM',1.5,-4.1,GOLD)
    out.setInput(0,cache);out.setDisplayFlag(True)
    rop=node(net,'rop_image','PLAY_IN_MPLAY',1.5,-5.8,SLATE)
    rop.setInput(0,out);rop.parm('copoutput').set('ip')
    rop.parm('trange').set('normal')
    note(net,'1920 × 1080    /    30 fps\nOUT_FILM is the live image.\nChange the geometry at /obj/STAGE/CTRL.\nPLAY_IN_MPLAY sends the frame range to MPlay.',(5.,.4,14.,3.))
    return out
def build():
    hou.hipFile.clear(suppress_save_prompt=True)
    hou.setFps(30)
    hou.playbar.setFrameRange(START,END);hou.playbar.setPlaybackRange(START,END)
    hou.setFrame(HERO)
    seq=json.loads((STUDY/'motion.json').read_text())
    obj=hou.node('/obj')
    cam=node(obj,'cam','CAM',-4,0.,AQUA)
    for k,v in dict(resx=3840,resy=2160,aperture=36.,near=.045,far=640.).items():cam.parm(k).set(v)
    cam.setDisplayFlag(False)
    net=node(obj,'geo','STAGE',0,0.,CORAL)
    ctrl=knobs(net)
    soundtrack(obj)
    clock=timed(cam,net,seq)
    elements=[letters(net,clock),rainbow(net,clock),tunnel(net,clock),jets(net,clock),spray(net,clock)]
    sky=points(net,'Midnight',dict(P=[[-1280,-760,-560],[1280,-760,-560],[1280,760,-560],[-1280,760,-560]],
        Cd=[[.002,.003,.011],[.002,.003,.012],[.005,.005,.021],[.005,.005,.021]]),20.,.4,[(0,1,2,3)])
    elements.append(sky)
    merge=node(net,'merge','ASSEMBLE',19.,-2.1,GOLD)
    for geo in elements:merge.setNextInput(geo)
    output=node(net,'null','OUT_STAGE',19.,-3.65,AQUA)
    output.setInput(0,merge)
    output.setDisplayFlag(True);output.setRenderFlag(True)
    note(obj,'RAINBOW FACTORY     /     174.87  –  177.90     •     30 fps\nView LOOK  →  OUT_FILM for the lit shot.   STAGE  →  CTRL for the rig.\nChoose CAM in the scene viewer for the perspective cutouts.\nUse the audio button on CTRL for the embedded stereo cue.',(-4.5,1.6,10.,4.7),.33)
    note(net,'01   /   Letters     •     19 glyphs, 6 trailing plates\nCTRL controls the entire shot.',(-.5,7.3,10.3,8.9))
    note(net,'02   /   Six dye channels and receding gates\nThe camera and the spectral field share a vanishing point.',(10.6,7.3,21.,8.9))
    note(net,'03   /   Emission     •     F5308\nBeam, secondary ray and glint.',(21.4,7.3,29.2,8.9))
    note(net,'04   /   Splinters and specks\nUse Air traces to reduce the density of secondary light.',(29.7,7.3,42.,8.9))
    out=copnet(obj,output,cam,ctrl)
    return out
def check():
    errs=[]
    for n in hou.node('/obj').allSubChildren():
        if n.errors():errs.append((n.path(),n.errors()))
    if errs:raise RuntimeError(str(errs)[:1840])
def view(out,f,dest):
    start=time.monotonic()
    hou.setFrame(f)
    g=hou.node('/obj/STAGE/OUT_STAGE').geometry()
    check()
    im=out.layer()
    check()
    width,height=im.bufferResolution()
    a=np.frombuffer(im.allBufferElements(hou.imageLayerStorageType.Float32,3),np.float32).reshape(height,width,3)[::-1]
    assert np.isfinite(a).all()
    a=np.clip(a,0,1)
    pic=np.rint(255.*np.where(a<.0031308,a*12.92,1.055*a**(1./2.4)-.055)).astype('uint8')
    Image.fromarray(pic).save(dest/f'{f:05d}.png',compress_level=2)
    print('FRAME',f,(width,height),g.intrinsicValue('pointcount'),round(a.mean().item(),4),round(time.monotonic()-start,3),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--frames',nargs='+',type=int,default=[HERO])
    p.add_argument('--label',default='design')
    p.add_argument('--save',action='store_true')
    p.add_argument('--load',action='store_true')
    args=p.parse_args()
    if args.load:
        hou.hipFile.load(str(FILM),suppress_save_prompt=True)
        film=hou.node('/obj/LOOK/OUT_FILM')
    else:film=build()
    dest=STUDY/args.label
    dest.mkdir(exist_ok=True,parents=True)
    for frame in args.frames:view(film,frame,dest)
    if args.save:
        hou.setFrame(HERO);film.setCurrent(True,True)
        hou.hipFile.save(str(FILM))
        print(FILM,flush=True)
