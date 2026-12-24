"""Decode both half float passes and reproduce all delivery PNGs independently."""
import os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
from pathlib import Path
import hashlib,json
import cv2,numpy as np
from expose import ROOT,SHOTS,lin,encode
cv2.setNumThreads(3)
def check(shot,meta):
    lo,hi=meta['first'],meta['last']
    stats=[]
    for f in range(lo,hi+1):
        token=f'{f:05d}'
        original=cv2.imread(str(ROOT/'refs'/shot/(token+'-original.png')))
        rendered=cv2.imread(str(ROOT/'frames'/(token+'.png')))
        def read(layer):
            path=ROOT/'exr'/shot/layer/(token+'.exr')
            part=cv2.imread(str(path),cv2.IMREAD_UNCHANGED)
            assert part.dtype==np.float32 and part.shape==(1080,1920,3) and np.isfinite(part).all(),path
            return part
        light=read('light')
        diff=read('correction')
        assert light.min()>=0
        assert original.shape==rendered.shape==light.shape
        assert (ROOT/'cache'/shot/(token+'.bgeo.sc')).stat().st_size>60000
        # A half can round a signed correction against a dark background.
        # Allow the smallest 8-bit discrepancies and count every exception.
        plate=lin(original.astype('f')/255.)+diff
        pixels=encode(1.-(1.-plate)*np.exp(-light))
        error=cv2.absdiff(pixels,rendered)
        delta=cv2.absdiff(original,rendered)
        stats.append(dict(frame=f,meanError=float(error.mean()),maxError=int(error.max()),
            effect=float(delta.mean()),coverage=float((delta.max(axis=2)>6).mean()),peak=float(light.max())))
        assert error.max()<=2 and error.mean()<.012,(shot,stats[-1])
        if f%40==0:print('HALF',f,stats[-1],flush=True)
    (ROOT/'setup'/(shot+'-exr.json')).write_text(json.dumps(stats,indent=2))
    result=dict(count=len(stats),maxCodeError=max(i['maxError'] for i in stats),worstMean=max(i['meanError'] for i in stats),
        startDelta=stats[0]['effect'],endDelta=stats[-1]['effect'],peakCoverage=max(i['coverage'] for i in stats))
    assert 0.01<result['peakCoverage']<.96 and max(result['startDelta'],result['endDelta'])<1.,result
    print('EXR',shot,result,flush=True)
    return result
if __name__=='__main__':
    records={k:check(k,v) for k,v in SHOTS.items()}
    assert sum(i['count'] for i in records.values())==286
    (ROOT/'setup'/'passes.json').write_text(json.dumps(records,indent=2))
