"""Validate W19 full frames. Prepare seekable preview JPEGs + linear camera range for web FX."""
import json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]/'out/match/w19'
cv2.setNumThreads(1)


def publish(shot):
    folder = ROOT/shot
    web = folder/'web'
    web.mkdir(exist_ok=True)
    meta = json.loads((folder/'settings.json').read_text())
    def pack(n):
        cam = json.loads((folder/f'cam_{n:04}.json').read_text())
        frame = cv2.imread(str(folder/f'frame_{n:04}.png'), cv2.IMREAD_UNCHANGED)
        z = np.load(folder/f'z_{n:04}.npy')
        assert frame.shape==(1080,1920,3) and frame.dtype==np.uint16 and cam['frame']==n
        assert z.shape==(1080,1920) and np.isfinite(z).all() and z.max()>z.min(), (shot,n)
        # The Z pass is camera-ray length. Retain small foreground objects
        # without smearing across the silhouette of the bright machinery.
        ranges = np.clip(np.where(z>0,z,819)*80+.5,1,65535).astype('<u2')
        ranges[2::4,2::4].tofile(web/f'{n:04}.bin')
        preview = (frame>>8).astype(np.uint8)
        assert cv2.imwrite(str(web/f'{n:04}.jpg'),preview,[cv2.IMWRITE_JPEG_QUALITY,95])
        small = cv2.resize(preview,(128,72),interpolation=cv2.INTER_AREA)
        return cam,small
    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(pack,range(1,meta['count']+1)))
    cameras,frames = zip(*results)
    frames=np.array(frames,dtype=np.float32)
    brightness = frames.mean(axis=(1,2,3))
    delta = np.abs(np.diff(frames,axis=0)).mean(axis=(1,2,3))
    print(shot,len(cameras),'luma range',brightness.min(),brightness.max(),'biggest cut at',delta.argmax()+2,delta.max(),'duplicate frames',np.flatnonzero(delta==0)+2,flush=True)
    (web/'cameras.json').write_text(json.dumps(cameras,separators=(',',':')))


if __name__=='__main__':
    for name in ('forge','reactor','compute'):
        publish(name)
