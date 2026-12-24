"""Mux the 240 validated Match PNGs with the original music segment."""
import json
import subprocess
from pathlib import Path

DIRECTORY = Path(__file__).resolve().parent
OUTPUT = DIRECTORY.parent / 'out' / 'reactor_127_135_match_720p.mp4'


def main():
    frames = DIRECTORY / 'frames'
    for frame in range(1, 241):
        path = frames / f'frame_{frame:04d}.png'
        with path.open('rb') as image:
            header = image.read(24)
        if (header[:8] != b'\x89PNG\r\n\x1a\n' or
                tuple(int.from_bytes(header[i:i+4], 'big') for i in (16, 20)) != (1280, 720)):
            raise ValueError(f'Invalid frame {path}')
    OUTPUT.parent.mkdir(exist_ok=True)
    staging = OUTPUT.with_suffix('.partial.mp4')
    subprocess.run([
        'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
        '-framerate', '30', '-start_number', '1', '-i', str(frames / 'frame_%04d.png'),
        '-i', str(DIRECTORY.parent / 'assets' / 'audio' / 'rainbow.mp3'),
        '-map', '0:v:0', '-map', '1:a:0', '-t', '8.000',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        # Sample positions for 127.000 and 135.000 s in the decoded 48 kHz source.
        '-af', 'atrim=start_sample=6096000:end_sample=6480000,asetpts=N/SR/TB',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_trc', 'iec61966-2-1', '-color_primaries', 'bt709',
        '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', str(staging),
    ], check=True)
    raw = subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', str(staging),
    ])
    probe = json.loads(raw)
    video, audio = probe['streams']
    actual = (video['codec_name'], video['width'], video['height'], video['pix_fmt'],
              video['avg_frame_rate'], int(video['nb_read_frames']), float(video['duration']),
              audio['codec_name'], float(audio['duration']), float(audio['start_time']),
              int(audio['sample_rate']), audio['channels'])
    expected = ('h264', 1280, 720, 'yuv420p', '30/1', 240, 8., 'aac', 8., 0., 48000, 2)
    if actual != expected:
        raise RuntimeError(f'Invalid master: {actual}')
    if float(video['start_time']) != 0.0:
        raise RuntimeError(f"Invalid video start: {video['start_time']}")
    staging.replace(OUTPUT)
    probe['format']['filename'] = str(OUTPUT)
    (DIRECTORY / 'master_probe.json').write_text(json.dumps(probe, indent=2), encoding='utf8')
    print(f'{OUTPUT} | {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
