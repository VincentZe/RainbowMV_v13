"""Update only the six latch actions and the new ring light in the Storm copy."""
import sys
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from storm_scene import ROOT,BLEND,HERO,DYE,WHITE,fingerprint
import json

def synchronize():
    bpy.ops.wm.open_mainfile(filepath=str(BLEND),load_ui=False,use_scripts=False)
    s=bpy.context.scene
    if s.get('Hatch synced'): return
    refs=json.loads((ROOT/'scene.json').read_text())
    assert s['Source SHA256']==refs['source']
    signal_name='reactor/hatch | 1980'
    bolts=[f'RF_Bolt_{i:02d}' for i in range(1,7)]
    with bpy.data.libraries.load(str(ROOT/'sets/reactor.blend'),link=False) as (src,dst):
        assert signal_name in src.objects and all(name in src.objects for name in bolts)
        dst.objects=[signal_name]+bolts
    signal,*refs_bolt=dst.objects
    signal.parent=s.objects[signal.parent.name.rsplit('.',1)[0]]
    s.collection.objects.link(signal)
    signal.name='Hatch | unlock pulse'
    for name,ref in zip(bolts,refs_bolt):
        obj=s.objects[name]
        obj.animation_data_clear()
        obj.animation_data_create()
        obj.animation_data.action=ref.animation_data.action
        obj.animation_data.action_slot=ref.animation_data.action_slot
        bpy.data.objects.remove(ref,do_unlink=True)
    s['Hatch synced']=True
    for f in [4057,4063,4069,4120,HERO]:
        s.frame_set(f-s['Song offset'])
        print(f,[round(s.objects[name].location.y,4) for name in bolts],signal.hide_render,flush=True)
        if f==4069:assert not signal.hide_render
        if f==4057:assert s.objects[bolts[0]].location.y < s.objects[bolts[1]].location.y
    for name in (DYE,WHITE):
        assert fingerprint(s.objects[name].active_material)==refs['materials'][name]
    tmp=BLEND.with_suffix('.sync.blend')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(tmp),compress=True,relative_remap=True,copy=True)
    tmp.replace(BLEND)
    print('Updated latches',BLEND,flush=True)

if __name__=='__main__':synchronize()
