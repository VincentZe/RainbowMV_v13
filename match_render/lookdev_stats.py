from pathlib import Path
import numpy as np,cv2,sys
for p in sorted(Path(sys.argv[1]).glob('match_*.png')):
    data=cv2.imread(str(p),-1)
    y=data[:,:,:3]@np.array([.0722,.7152,.2126])*(255./np.iinfo(data.dtype).max)
    print(p.name,y.shape,data.dtype, 'mean/std/p01/p10/p50/p90/p99/dark<10%/hi>245%/white%/black%', ' '.join('%.3f'%v for v in [y.mean(),y.std(),*np.percentile(y,[1,10,50,90,99]),100*(y<10).mean(),100*(y>245).mean(),100*(y>=254.99).mean(),100*(y==0).mean()]))
