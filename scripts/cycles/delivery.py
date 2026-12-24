"""Validate and join the 30 fps edition with the new reactor plates."""
import argparse
import json
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
import audit
import contact
import mux
import preview

ROOT = mux.OUT / 'delivery'
REELS = ROOT / 'reels'
# The two Houdini passes are also fresh delivery reels. Keep them from being
# replaced by the older copies in out/cycles/reels during preflight.
NEW = {'reactor', 'strings', 'arena', 'optics', 'beam'}
MASTER = 'Rainbow_Factory_Final_1080p30'
CLIP = 'Rainbow_Factory_Reactor_1080p30'


def check_cut(item):
    group, start, stop = item
    dest = REELS / f'{start:05d}-{stop:05d}.mp4'
    if group not in NEW:
        source = mux.OUT / 'reels' / dest.name
        if not dest.exists() or audit.digest(dest) != audit.digest(source):
            tmp = dest.with_suffix('.part.mp4')
            shutil.copy2(source, tmp)
            tmp.replace(dest)
    video = mux.probe(dest, count=True)['video']
    assert int(video['nb_read_frames']) == stop - start + 1, dest
    assert (video['width'], video['height'], video['avg_frame_rate']) == (1920, 1080, '30/1'), dest
    assert video['color_space'] == 'bt709', dest
    print('VERIFIED', dest.name, video['nb_read_frames'], flush=True)
    return dict(file=dest.name, start=start, last=stop, fresh=group in NEW, sha256=audit.digest(dest))


def validate_plates(folder, first, last, manifest):
    rows = []
    with ThreadPoolExecutor(3) as pool:
        plates = [folder / f'{f:05d}.png' for f in range(first, last+1)]
        for row in pool.map(audit.read, plates):
            assert row['peak'] > .005 and not row['alpha'], row
            rows.append(row)
    assert len({r['sha256'] for r in rows}) == len(plates)
    (ROOT / manifest).write_text(json.dumps(rows,indent=2))
    print('VERIFIED',len(rows),'unique frames in',folder,flush=True)


def check_excerpt():
    """Check every decoded picture, including the two cut points into new material."""
    start, end = mux.SECTIONS['reactor'][0][0], mux.SECTIONS['strings'][-1][1]

    def hashes(name, offset):
        out = subprocess.check_output([
            'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-ss', f'{offset/mux.FPS:.9f}',
            '-i', str(mux.OUT / (name + '.mp4')), '-map', '0:v:0',
            '-frames:v', str(end-start+1), '-f', 'framemd5', '-'
        ])
        return [line.rsplit(b',', 1)[1].strip() for line in out.splitlines() if line and line[:1] != b'#']

    clip = hashes(CLIP, 0)
    film = hashes(MASTER, start)
    assert len(clip) == len(film) == end-start+1
    for f, (a, b) in enumerate(zip(clip, film), start):
        assert a == b, f'Excerpt mismatch at {f}'
    print('VERIFIED',len(clip),'decoded pictures match the master',flush=True)
    contact.make(mux.OUT / (MASTER + '.mp4'), 0, [round(t*mux.FPS) for t in contact.PICKS],
                 ROOT / 'overview.jpg', 480, 4)
    contact.make(mux.OUT / (CLIP + '.mp4'), start,
                 [3902, 3970, 3990, 4080, 4101, 4138, 4172, 4202, 4235, 4269, 4387, 4500],
                 ROOT / 'reactor.jpg', 480, 3)


def publish(name, cuts):
    path = mux.join(cuts,name)
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-xerror','-i',str(path),
                    '-map','0:v','-map','0:a','-f','null','-'],check=True)
    report = audit.video_report(path)
    assert report['sync'] and report['frames'] == cuts[-1][1]-cuts[0][0]+1
    print('VERIFIED',path,report['sha256'],flush=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--preflight',action='store_true')
    parser.add_argument('--plates',action='store_true')
    parser.add_argument('--publish',action='store_true')
    parser.add_argument('--review',action='store_true',help='Rebuild only the player and stills for an audited movie')
    args=parser.parse_args()
    REELS.mkdir(parents=True,exist_ok=True)
    if args.plates:
        validate_plates(mux.OUT/'revised/reactor_siphon', 3946, 4004, 'laser_plates.json')
        validate_plates(ROOT/'reactor', 4050, 4268, 'reactor_plates.json')
    if args.preflight or args.publish:
        cuts=[(k,a,b) for k,ranges in mux.SECTIONS.items() for a,b in ranges
              if args.publish or (a,b)!=(4035,4477)]
        packages=[check_cut(item) for item in cuts]
        (ROOT/'reels.json').write_text(json.dumps(packages,indent=2))
    if args.publish:
        mux.REELS=audit.REELS=preview.REELS=REELS
        publish(CLIP, mux.SECTIONS['reactor']+mux.SECTIONS['strings'])
        publish(MASTER,mux.ALL)
        check_excerpt()
    if args.publish or args.review:
        report=json.loads((audit.QC / (MASTER+'.json')).read_text())
        assert audit.digest(mux.OUT/(MASTER+'.mp4')) == report['sha256']
        preview.REELS=REELS
        preview.master=MASTER
        preview.names={MASTER:'完整影片 · 反应堆新版'}
        preview.gallery['reactor']=('反应堆与彩虹旋涡',[3946,3970,4065,4092,4116,4138,4162,4181,4202,4224,4240,4260])
        # Older stills may be open in other applications. Keep each cut independent.
        preview.write(ROOT / 'gallery' / report['sha256'][:12])
