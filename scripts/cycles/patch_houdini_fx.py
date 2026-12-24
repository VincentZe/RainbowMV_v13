"""Insert the approved Houdini FACTORY and lens passes into delivery reels."""
from pathlib import Path
from io import BytesIO
import subprocess
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/cycles'
DELIVERY = OUT / 'delivery/reels'
FX = OUT / 'houdini/frames'
W, H = 1920, 1080
BYTES = W * H * 3


def png_frame(data):
    with Image.open(BytesIO(data)) as image:
        image.load()
        assert image.size == (W, H) and image.mode == 'RGB', image.mode
    return data


def encode_reel(first, last, fx_first, fx_last):
    source = DELIVERY / f'{first:05d}-{last:05d}.mp4'
    target = source.with_suffix('.part.mp4')
    assert source.is_file(), source
    fx = {
        f: png_frame((FX / f'{f:05d}.png').read_bytes())
        for f in range(fx_first, fx_last + 1)
    }
    assert len(fx) == fx_last - fx_first + 1
    decoder = subprocess.Popen([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(source),
        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-vsync', '0', '-'
    ], stdout=subprocess.PIPE)
    encoder = subprocess.Popen([
        'ffmpeg', '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-y',
        '-f', 'image2pipe', '-framerate', '30', '-vcodec', 'png', '-i', 'pipe:0',
        '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'medium', '-threads', '8', '-crf', '13',
        '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709',
        '-color_trc', 'bt709', '-color_range', 'tv',
        '-x264-params', 'keyint=60:min-keyint=15:scenecut=35',
        '-movflags', '+faststart', str(target)
    ], stdin=subprocess.PIPE)
    try:
        for index, frame in enumerate(range(first, last + 1)):
            raw = decoder.stdout.read(BYTES)
            assert len(raw) == BYTES, (source, frame, len(raw))
            if frame in fx:
                encoded = fx[frame]
            else:
                image = np.frombuffer(raw, np.uint8).reshape(H, W, 3)
                ok, buf = cv2.imencode('.png', cv2.cvtColor(image, cv2.COLOR_RGB2BGR),
                                       [cv2.IMWRITE_PNG_COMPRESSION, 2])
                assert ok
                encoded = buf.tobytes()
            encoder.stdin.write(encoded)
        encoder.stdin.close()
        assert encoder.wait() == 0
        assert decoder.wait() == 0
    except Exception:
        encoder.kill()
        decoder.kill()
        encoder.wait()
        decoder.wait()
        target.unlink(missing_ok=True)
        raise
    probe = subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_frames', '-show_entries',
        'stream=codec_type,nb_read_frames,width,height,avg_frame_rate,pix_fmt',
        '-of', 'json', str(target)
    ])
    print(target.name, probe.decode().strip(), flush=True)
    target.replace(source)
    print('PATCHED', source, 'frames', last - first + 1,
          'fx', fx_first, fx_last, flush=True)


if __name__ == '__main__':
    encode_reel(5266, 5593, 5281, 5323)
    encode_reel(5594, 6171, 5635, 5658)
