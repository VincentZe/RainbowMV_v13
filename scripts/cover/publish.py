"""Upload copy downsampled from the 16-bit, display-referred master."""
from pathlib import Path
import cv2, numpy as np
out=Path(__file__).resolve().parents[2]/'out/cover/delivery'
master=cv2.imread(str(out/'Rainbow_Factory_Cover_4K.png'),cv2.IMREAD_UNCHANGED)
assert master.dtype==np.uint16 and master.shape==(2160,3840,3)
sm=cv2.resize(master,(1920,1080),interpolation=cv2.INTER_LANCZOS4)
dst=out/'Rainbow_Factory_Cover_1080p.jpg'
assert cv2.imwrite(str(dst),np.round(sm/257).astype('uint8'),[cv2.IMWRITE_JPEG_QUALITY,96,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
assert cv2.imread(str(dst)).shape==(1080,1920,3)
print(dst,dst.stat().st_size)
