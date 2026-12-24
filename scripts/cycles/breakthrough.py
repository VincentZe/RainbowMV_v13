"""Grade the two pickups. Keep the previous movie, negatives and reels independent."""
import argparse
import os
import audit
import finish as grade
import mux

BASE = grade.ROOT / 'breakthrough'
FIRST = 'Ignition'
SECOND = 'Breakthrough'
MASTER = 'Rainbow_Factory_Breakthrough_1080p30'
CLIPS = {FIRST: (4110,4239), SECOND: (5210,5399)}
PICKUPS = {FIRST: (4170,4190), SECOND: (5267,5334)}
ORIGINAL = grade.SOURCE
REELS = grade.GRADED
CLEAN = grade.ROOT / 'clean'
COUNTER = (4538,4731)
CLEAN_MASTER = 'Rainbow_Factory_Clean_1080p30'


class Negative:
    """Use song frame numbers for both sources. Never silently revert a missing pickup."""
    def __init__(self, clean=False):
        self.clean=clean

    def __truediv__(self, file):
        f = int(file.split('.')[0])
        if self.clean and COUNTER[0]<=f<=COUNTER[1]:
            return CLEAN/'negative'/file
        pickup = any(a <= f <= b for a,b in PICKUPS.values())
        return (BASE/'negative' if pickup else ORIGINAL) / file


def check(cuts, name):
    for a,b in cuts:
        if not grade.current(*grade.filenames(a,b), grade.inputs(a,b)):
            raise ValueError(f'Stale reel {a}-{b}')
    stats = audit.video_report(mux.join(cuts, name))
    if stats['frames'] != cuts[-1][1]+1-cuts[0][0] or not stats['sync']:
        raise RuntimeError(f'Invalid output {name}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--clip',choices=CLIPS)
    parser.add_argument('--master',action='store_true')
    parser.add_argument('--clean',action='store_true',help='Clean storybook grade and occluded arena counter')
    opt = parser.parse_args()
    grade.SOURCE = Negative(opt.clean)
    grade.ROOT = CLEAN if opt.clean else BASE
    grade.GRADED = mux.REELS = audit.REELS = grade.ROOT/'graded'
    if opt.clean:
        # Last two controls are animated grain and fixed paper texture.
        # Grade interpolation handles the transition to factory film grain.
        for name in ('paper','cloud'):
            grade.TABLES[name][-2:] = 0.
    grade.GRADED.mkdir(parents=True, exist_ok=True)
    mux.OUT = grade.OUT/'storm/previews'
    audit.QC = mux.OUT/'qc'
    audit.QC.mkdir(parents=True, exist_ok=True)
    lab = grade.Lab()
    if opt.clip or not opt.master:
        for name in ([opt.clip] if opt.clip else CLIPS):
            a,b = CLIPS[name]
            grade.encode(lab,a,b,False)
            check([(a,b)],name)
    if not opt.master:
        return
    def changes_look(cut):
        a,b=cut
        return any(a < end*grade.FPS and b > start*grade.FPS for start,end in
                   [(21.9,36.33),(62.7,72.97),(219.67,224.)])
    # Grade storybook windows first while the tunnel plates are being composited.
    for a,b in sorted(grade.ALL,key=lambda c: opt.clean and not changes_look(c)):
        dest,key = grade.filenames(a,b)
        original = (BASE/'graded' if opt.clean else REELS)/dest.name
        stamp = grade.inputs(a,b)
        if grade.current(dest,key,stamp):
            continue
        if not (opt.clean and changes_look((a,b))) and grade.current(original,original.with_suffix('.key'),stamp):
            # A shared, immutable reel is safe here: encode() always publishes by rename.
            tmp = dest.with_suffix('.link')
            tmp.unlink(missing_ok=True)
            os.link(original,tmp)
            tmp.replace(dest)
            key.write_text(stamp)
        else:
            grade.encode(lab,a,b,False)
    grade.proof(lab)
    check(grade.ALL,CLEAN_MASTER if opt.clean else MASTER)


if __name__=='__main__':
    main()
