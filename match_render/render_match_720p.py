"""Use Blender -b --python-exit-code 1 --python this_file -- [--stills | --resume]."""
import argparse
import json
import math
import sys
import time
from pathlib import Path

import bpy

DIRECTORY = Path(__file__).resolve().parent
sys.path.insert(0, str(DIRECTORY))
from match_settings import configure, enable_match

enable_match()


def render(scene, frame, destination):
    integer = math.floor(frame)
    scene.frame_set(integer, subframe=frame - integer)
    staging = destination.with_name(destination.stem + '.partial.png')
    scene.render.filepath = str(staging)
    started = time.perf_counter()
    result = bpy.ops.render.render(write_still=True)
    if 'FINISHED' not in result or not staging.is_file() or staging.stat().st_size < 1024:
        raise RuntimeError(f'Match did not deliver frame {frame}')
    with staging.open('rb') as png:
        header = png.read(24)
    dimensions = tuple(int.from_bytes(header[i:i+4], 'big') for i in (16, 20))
    if header[:8] != b'\x89PNG\r\n\x1a\n' or dimensions != (scene.render.resolution_x, scene.render.resolution_y):
        raise RuntimeError(f'Invalid Match PNG at frame {frame}: {dimensions}')
    staging.replace(destination)
    duration = time.perf_counter() - started
    print(f'REACTOR_RENDER frame={frame:g} seconds={duration:.3f} path={destination.name}', flush=True)
    return duration


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--stills', action='store_true')
    parser.add_argument('--resume', action='store_true')
    parser.add_argument('--lookdev', action='store_true')
    parser.add_argument('--preview', choices=['a','b','c'])
    parser.add_argument('--samples', type=int)
    parser.add_argument('--first', type=int, default=1)
    parser.add_argument('--last', type=int, default=240)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    args = parser.parse_args(argv)
    if args.preview:
        args.lookdev = args.stills = True
    if args.samples is None:
        args.samples = 24 if args.preview else 128 if args.lookdev else 32
    if not 1 <= args.first <= args.last <= 240 or args.samples < 1:
        parser.error('Use an inclusive frame range within 1–240 and positive samples.')
    filename = 'reactor_127_135_lookdev.blend' if args.lookdev else 'reactor_127_135.blend'
    bpy.ops.wm.open_mainfile(filepath=str(DIRECTORY / filename))
    scene = bpy.context.scene
    configure(scene,args.samples,10 if args.lookdev else 8)
    if args.lookdev:
        scene.render.resolution_x,scene.render.resolution_y = (800,450) if args.preview else (1920,1080)
    folder = DIRECTORY / ('comparisons' if args.stills else 'frames')
    times = (128.45,132.345,134.12)
    if args.lookdev:
        times = (128.45,130.68,132.345,134.12,134.85)
        folder = DIRECTORY / ('lookdev_stills' if args.stills else 'lookdev_frames')
        if args.preview:
            folder = DIRECTORY / 'lookdev_tests' / args.preview
    folder.mkdir(parents=True,exist_ok=True)
    if args.stills:
        jobs = [(round(1 + (t - 127) * 30, 6), folder / f'match_{t}.png')
                for t in times]
    else:
        jobs = [(frame, folder / f'frame_{frame:04d}.png') for frame in range(args.first, args.last + 1)]
    if args.lookdev:
        from lookdev_oidn import install
        close = install(scene)
    started = time.perf_counter()
    timings = {}
    for frame, path in jobs:
        if args.resume and path.is_file():
            continue
        timings[str(frame)] = round(render(scene, frame, path), 3)
    if args.lookdev:
        close()
    elapsed = time.perf_counter() - started
    report = dict(samples=args.samples, frames=timings, elapsed_seconds=round(elapsed, 3))
    report_file = 'still_timings.json' if args.stills else f'render_timings_{args.first:04d}_{args.last:04d}.json'
    if args.lookdev:
        report_file = 'lookdev_' + (args.preview or 'final') + '_' + report_file
    (DIRECTORY / report_file).write_text(json.dumps(report, indent=2), encoding='utf8')
    print(f'REACTOR_BATCH frames={len(timings)} seconds={elapsed:.3f}', flush=True)


if __name__ == '__main__':
    main()
