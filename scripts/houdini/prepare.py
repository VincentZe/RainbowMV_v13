"""Prepare glyph attachments and verify the camera/occlusion plates. Run with Python."""
from pathlib import Path
import argparse, json, gzip
import cv2
import numpy as np

BASE=Path(__file__).resolve().parents[2]/'out/cycles'
ROOT=BASE/'houdini'
SHOTS=json.loads(Path(__file__).with_name('shots.json').read_text())

def anchors():
    # Work with the fill, keeping the counters in A, O and R as collision boundaries.
    image=cv2.imread(str(ROOT/'refs/factory/ink.png'),cv2.IMREAD_UNCHANGED)
    mask=(image[:,:,0].astype(np.float32)*image[:,:,3].astype(np.float32)/255.>126).astype(np.uint8)
    contours,hierarchy=cv2.findContours(mask,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
    outer=[i for i,c in enumerate(contours) if hierarchy[0,i,-1]<0 and cv2.contourArea(c)>80]
    outer.sort(key=lambda i:cv2.boundingRect(contours[i])[0])
    assert len(outer)==7,outer
    normal=cv2.GaussianBlur(mask.astype(np.float32),(13,13),2.2)
    gy,gx=np.gradient(-normal)
    data=[]
    for i,c in enumerate(contours):
        par=hierarchy[0,i,-1]
        if (par if par>=0 else i) not in outer:continue
        letter=outer.index(par if par>=0 else i)
        xy=c[:,0,:]
        x,y=xy.T
        n=np.stack([gx[y,x],gy[y,x]],axis=1)
        n/=np.maximum(1.e-6,np.linalg.norm(n,axis=1,keepdims=True))
        p=(xy-20.)/[mask.shape[1]-40.,314.]
        data.append(np.column_stack([p,n,np.full(len(c),letter),np.full(len(c),float(par>=0))]))
    buf=np.concatenate(data)
    np.save(ROOT/'setup'/'glyph.npy',buf.astype('f'))
    print('INK',len(outer),'letters,',len(buf),'edge sites,',int(buf[:,5].sum()),'inside counters')

def check(shot):
    s=SHOTS[shot]
    path=ROOT/'refs'/shot
    seq=range(s['first'],s['last']+1)
    cam=[]
    if shot!='factory':
        with gzip.open(BASE/'capture'/(s['source']+'.json.gz'),'rt',encoding='utf8') as f:
            d=json.load(f)
            cam={round(row['time']*30):row for row in d['frames']}
    errors=[]
    areas=[]
    for n in seq:
        item=json.loads((path/f'{n:05d}.json').read_text())
        assert item['f']==n
        for kind in (['original','clean','mask'] if shot=='factory' else ['original','clean','depth'] if shot=='lens' else ['original','depth']):
            p=path/f'{n:05d}-{kind}.png'
            assert p.is_file() and p.stat().st_size>1000,p
        if cam:
            c=cam[n]
            matrix=np.array(item['camera']).reshape(4,4).T
            x,y,z,w=c['quaternion']
            rot=np.array([[1-2*(z*z+y*y),2*(x*y-w*z),2*(x*z+y*w)],
                          [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],
                          [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
            errors.append(max(abs(c['fov']-item['fov']),np.max(abs(matrix[:3,3]-c['position'])),np.max(abs(matrix[:3,:3]-rot))))
        if shot=='factory':
            assert len(item['grid'])==3*101*9
            assert item['amount']>0
        if shot=='vortex':
            assert abs(item['clock']-n/30)<1e-5
            d=cv2.imread(str(path/f'{n:05d}-depth.png'))
            areas.append(float(np.mean(d[:,:,0]>128)))
    assert max(errors or [0])<.0001,(shot,max(errors),seq[np.argmax(errors)])
    return dict(count=len(seq),first=seq[0],last=seq[-1],cameraMax=max(errors) if cam else None,
        visibleRange=[min(areas),max(areas)] if areas else None)

if __name__=='__main__':
    (ROOT/'setup').mkdir(exist_ok=True,parents=True)
    anchors()
    report={k:check(k) for k in SHOTS}
    (ROOT/'setup/capture.json').write_text(json.dumps(report,indent=2))
    print(report)
