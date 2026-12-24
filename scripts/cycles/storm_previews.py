"""Compose revision reels in song time, publishing each checked excerpt independently."""
import argparse
import json
import subprocess

import audit
import mux


ROOT = mux.OUT / 'storm'
REELS = ROOT / 'reels'
OUT = ROOT / 'previews'
INDEX = OUT / 'clips.json'

# Include handles on short pickups. A shared reel is encoded only once.
ARC = (3900, 4049)
REACTOR = [(3664, 3899), ARC]
PRINT = [(3486, 3663), *REACTOR]
LIGHTLINES = [(5010, 5114), (5115, 5414), (5415, 5699)]
FINALE = [(5850, 6171), (6172, 6404), (6405, 6640), (6641, 6997)]
CUTS = {
    'Discharge-v2': ('六罐电弧与主彩虹 · 二版', [ARC]),
    'Reactor': ('回收线至六罐供能', REACTOR),
    'Print-Reactor': ('印刷、质检与反应堆', PRINT),
    'Title': ('片头机械字', [(432, 569)]),
    'Forge': ('锻造车间与变形字', [(3195, 3314)]),
    'Dive': ('仿星器第二次俯冲', [(5010, 5114)]),
    'Tower': ('长滚轴与机械光圈', [(1350, 1619), (1620, 1959)]),
    'Wafer': ('晶圆与裸片', [(5850, 6171)]),
    'Compute': ('服务器、机房与神庙', [(6172, 6404), (6405, 6640)]),
    'Ending': ('神庙转白至片尾', [(6641, 6997)]),
    'Finale': ('晶圆至片尾', FINALE),
    'Story': ('浮空城与童话书', [(630, 863), (864, 1109)]),
    'Lightlines': ('仿星器、光束与透镜撞击', LIGHTLINES),
    'Beam-Finale': ('仿星器至片尾 · 连续预览', [*LIGHTLINES, (5700, 5849), *FINALE]),
}


def reel(cut):
    return REELS / ('%05d-%05d.mp4' % cut)


def publish():
    clips = []
    for name, (title, cuts) in CUTS.items():
        sources = [reel(cut) for cut in cuts]
        if not all(p.is_file() for p in sources):
            continue
        dest = OUT / (name + '.mp4')
        report = audit.QC / (name + '.json')
        if not (report.exists() and dest.exists() and
                report.stat().st_mtime_ns >= dest.stat().st_mtime_ns >=
                max(p.stat().st_mtime_ns for p in [*sources, mux.MUSIC])):
            mux.join(cuts, name)
            stats = audit.video_report(dest)
        else:
            stats = json.loads(report.read_text())
        start, end = cuts[0][0], cuts[-1][1]
        assert stats['frames'] == end - start + 1 and stats['sync'], name
        clips.append(dict(file=dest.name, title=title, first=start, last=end,
                          version=stats['sha256'][:12]))
    # Only publish finished, decoded and audio-checked renders. Keep the
    # original grade accessible while preferring the new cut in the player.
    full = mux.ALL[-1][1]
    for name,title,start,end,flags in [
        ('Ignition','燃料棒螺旋升起',4110,4239,dict(ignition=True)),
        ('Breakthrough','FACTORY · 穿过字孔',5210,5399,{}),
        ('Rainbow_Factory_Clean_1080p30','全片调色版 · 童话去底纹与计数盘修正',0,full,dict(graded=True,clean=True,breakthrough=True)),
        ('Rainbow_Factory_Breakthrough_1080p30','全片调色版 · 燃料棒与 FACTORY 更新',0,full,dict(graded=True,breakthrough=True)),
        ('Rainbow_Factory_Graded_1080p30','全片调色版 · Rainbow Factory',0,full,dict(graded=True))
    ]:
        movie = OUT / (name+'.mp4')
        report = audit.QC / (name+'.json')
        if not (movie.is_file() and report.is_file() and report.stat().st_mtime_ns >= movie.stat().st_mtime_ns):
            continue
        stats = json.loads(report.read_text())
        if stats['frames']==end-start+1 and stats['sync'] and stats['sha256']==audit.digest(movie):
            clips.append(dict(file=movie.name,title=title,first=start,last=end,
                              version=stats['sha256'][:12],**flags))
    tmp = INDEX.with_suffix('.tmp')
    tmp.write_text(json.dumps(dict(clips=clips), ensure_ascii=False, indent=2), encoding='utf8')
    tmp.replace(INDEX)
    print('PUBLISHED', len(clips), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--publish-only', action='store_true')
    args = parser.parse_args()
    mux.OUT = OUT
    mux.REELS = audit.REELS = REELS
    audit.QC = OUT / 'qc'
    audit.QC.mkdir(parents=True, exist_ok=True)
    REELS.mkdir(exist_ok=True)
    publish()
    if args.publish_only:
        return
    missing = list(dict.fromkeys(c for _, cuts in CUTS.values() for c in cuts if not reel(c).exists()))
    if not missing:
        return
    ranges = ','.join('%d-%d' % c for c in missing)
    cmd = ['node', 'scripts/cycles/composite.mjs', '--storm', '--name', 'storm',
           '--crf', '13', '--list', ranges]
    with subprocess.Popen(cmd, cwd=mux.ROOT, stdout=subprocess.PIPE, text=True,
                          encoding='utf8', errors='replace') as worker:
        for line in worker.stdout:
            print(line, end='', flush=True)
            if line.startswith('WROTE '):
                publish()
        if worker.wait():
            raise subprocess.CalledProcessError(worker.returncode, cmd)
    publish()


if __name__ == '__main__':
    main()
