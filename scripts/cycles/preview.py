"""Index available, finished cuts for the local player. Publish the manifest last."""
import json
from subprocess import run
from tempfile import TemporaryDirectory
from pathlib import Path
import cv2
from mux import OUT,REELS,FPS,ALL,probe

master='Rainbow_Factory_Cycles_1080p30'
names={master:'完整影片','opening':'片头与童话书','tower':'滚轴与光圈','workshop-v2':'浮空城至质检','workshop':'浮空城至质检',
       'reactor':'反应堆与彩虹弦','reactor-entry':'回收线至下潜','arena-v2':'仿星器与光束','arena':'仿星器与光束',
       'optics':'光刻机与晶圆','finale':'光刻机至片尾','hall':'舱门'}
# A representative frame within each passage, not the incoming transition.
picks=[
    (2.83,'星星与彩虹'),(16.6,'片头机械字'),(32.4,'童话书'),(52.53,'长滚轴'),(60.82,'机械光圈'),
    (79.8,'浮空城'),(89.57,'歌词舱门'),(98.53,'锻造车间'),(108.4333,'变形机械字'),(111.4,'落锤'),
    (113.5,'印刷进料'),(120.33,'质检'),(122.43,'纸面开孔'),(127.93,'换料设施'),(132.345,'反应堆下潜'),
    (137.9,'堆芯旋涡'),(146.5,'色块回收'),(158.4,'仿星器'),(161.2,'红弦'),(166.467,'外场与滚筒'),(171.44,'重获颜色'),
    (178.7,'彩虹光束'),(187.87,'撞击透镜'),(191.5,'光刻机'),(198.47,'晶圆'),(206.9,'芯片'),
    (208.1,'水冷头装配'),(209.53,'服务器'),(211.967,'插入机柜'),(213.55,'机房'),(217.63,'黑色神庙'),(228.7,'Claudsdale')
]

# Only publish revised shots when a reviewed cut covers them. Keep the gallery
# on the edit clock so existing ?f= links survive the switch to the master.
gallery={
    'reactor':('反应堆',[3673,3708,3760,3902,3970,4090,4101,4103,4136,4211,4236,4288,4338,4350,4401,4464,4474]),
    'arena':('仿星器',[4556,4572,4610,4651,4653,4693,4752,4788,4803,4854,4881,4917,4952,4978,4994,5017,5028,5076,5143,5208,5244,5261]),
    'optics':('光刻机与晶圆',[5594,5615,5633,5636,5649,5674,5694,5698,5745,5784,5808,5857,5954,6003,6048,6060,6108,6109,6142,6168]),
    'compute':('服务器与神庙',[6172,6184,6207,6232,6243,6252,6261,6266,6271,6286,6308,6332,6359,6367,6406,6441,6461,6489,6529,6549,6585,6627]),
    'forge':('锻造车间',[2979,2980,2998,3234,3253,3275,3357]),
    'city':('浮空城试片',[2189,2285,2394,2445,2528,2593])
}
def stills(qc,clips,target=None):
    if target is None:target=qc/'gallery'
    target.mkdir(parents=True,exist_ok=True)
    rows=[]
    for key,(label,frames) in gallery.items():
        clip=next((c for c in clips if c['first']<=frames[0] and c['last']>=frames[-1]
                   and c['file'] not in ('arena','workshop')),None)
        samples=[]
        if key=='city' or not clip:
            for f in frames:
                src=(OUT/'composite/city-demo'/f'{f:05d}.jpg' if key=='city' else
                     OUT/'revision-previews'/key/f'{f:05d}.png')
                if src.is_file() and (key=='city' or src.stat().st_mtime>=(OUT/'sets'/(key+'.blend')).stat().st_mtime):
                    samples.append((f,src))
            kind='city' if key=='city' else 'proof'
        else:
            kind='movie'
            # These reels are stream-copied into the film. Use their dates
            # instead of refreshing every still when the reels are joined.
            for f in frames:
                samples.append((f,target/f'{f:05d}.png'))
            for a,b in ALL:
                group=[(f,p) for f,p in samples if a<=f<=b]
                if not group:continue
                src=REELS/f'{a:05d}-{b:05d}.mp4'
                if not src.exists():
                    src=OUT/(clip['file']+'.mp4')
                    a=clip['first']
                newer=[(f,p) for f,p in group if not p.exists() or p.stat().st_mtime<src.stat().st_mtime]
                if not newer:continue
                select='+'.join(f'eq(n\\,{f-a})' for f,_ in newer)
                with TemporaryDirectory(dir=target) as tmp:
                    run(['ffmpeg','-nostdin','-loglevel','error','-xerror','-i',str(src),
                         '-vf',f'select={select},scale=in_color_matrix=bt709:in_range=tv:out_range=full,format=rgb24',
                         '-fps_mode','passthrough','-frames:v',str(len(newer)),'-compression_level','2',
                         str(Path(tmp)/'%03d.png')],check=True)
                    for i,(_,dest) in enumerate(newer,1):
                        (Path(tmp)/f'{i:03d}.png').replace(dest)
        images=[]
        for f,path in samples:
            thumb=target/f'{f:05d}.jpg'
            if not thumb.exists() or thumb.stat().st_mtime<path.stat().st_mtime:
                pixels=cv2.imread(str(path))
                assert pixels is not None,path
                assert cv2.imwrite(str(thumb),cv2.resize(pixels,(240,135),interpolation=cv2.INTER_AREA))
            images.append(dict(f=f,src=path.relative_to(OUT).as_posix(),thumb=thumb.relative_to(OUT).as_posix()))
        if images:rows.append(dict(id=key,label=label,kind=kind,images=images))
    return rows
def write(gallery_dir=None):
    qc=OUT/'qc'
    folder=qc/'thumbnails'
    folder.mkdir(exist_ok=True,parents=True)
    clips=[]
    cards=[dict(frame=round(t*FPS),name=name) for t,name in picks]
    for file,label in names.items():
        if file=='workshop' and any(c['file']=='workshop-v2' for c in clips):continue
        if file=='arena' and any(c['file']=='arena-v2' for c in clips):continue
        if file=='optics' and (OUT/'finale.mp4').is_file():continue
        if file=='reactor-entry' and any(c['file']=='reactor' for c in clips):continue
        recipe=REELS/(file+'.ffconcat')
        src=OUT/(file+'.mp4')
        if not (src.is_file() and recipe.is_file()): continue
        entries=[line.split("'")[1] for line in recipe.read_text().splitlines() if line.startswith('file ')]
        first=int(entries[0].split('-')[0])
        last=int(entries[-1].split('-')[1].split('.')[0])
        streams=probe(src)
        assert int(streams['video']['nb_frames'])==last-first+1
        if file in ('arena','workshop'):label+='（上一版）'
        clips.append(dict(file=file,title=label,first=first,last=last))
        cap=cv2.VideoCapture(str(src))
        for item in cards:
            f=item['frame']
            if not first<=f<=last:continue
            thumb=folder/f'{f:05d}.jpg'
            if thumb.exists() and thumb.stat().st_mtime >= src.stat().st_mtime:continue
            assert cap.set(cv2.CAP_PROP_POS_FRAMES,f-first)
            ok,frame=cap.read()
            assert ok
            assert cv2.imwrite(str(thumb),cv2.resize(frame,(208,117),interpolation=cv2.INTER_AREA),
                               [cv2.IMWRITE_JPEG_QUALITY,92])
        cap.release()
        if file==master:break
    meta=qc/'review.json'
    tmp=qc/'review.tmp'
    tmp.write_text(json.dumps(dict(clips=clips,cards=cards,stills=stills(qc,clips,gallery_dir)),ensure_ascii=False,indent=2),encoding='utf8')
    tmp.replace(meta)
    print('REVIEW',len(clips),meta)

if __name__=='__main__':
    write()
