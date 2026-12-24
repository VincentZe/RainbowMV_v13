"""Blender background process. Isolate the close-up assets without changing the artist's .blend."""
import bpy
from pathlib import Path
base=Path(__file__).resolve().parents[2]/'out/cover'
folder=base/'psd_passes'
folder.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(base/'delivery/Close_Plate.blend'),load_ui=False,use_scripts=False)
scene=bpy.context.scene
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.refresh_devices()
for d in prefs.devices:d.use=d.type=='OPTIX'
assert any(d.use for d in prefs.devices)
cols={c.name[:2]:c for c in scene.collection.children}
def shot(label):
    out=folder/(label+'.png')
    if out.exists():return
    scene.render.filepath=str(out)
    print('Rendering',label,flush=True)
    bpy.ops.render.render(write_still=True)
for o in cols['03'].objects:print(o.name,o.type,flush=True)
for o in cols['05'].objects:print(o.name,o.type,flush=True)
cols['03'].hide_render=True
shot('Hardware')
cols['03'].hide_render=False
for ob in cols['03'].objects:
    if ob.type=='VOLUME':ob.hide_render=True
shot('Intake')
for c in scene.collection.children:c.hide_viewport=c.hide_render=c.name[:2] not in ('01','05')
scene.render.use_compositing=False
scene.render.film_transparent=True
scene.render.image_settings.color_mode='RGBA'
scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=False
scene.cycles.samples=36
for title,prefix in [('Star','Pilot'),('Ribbon','Fast current'),('Sparks','Star dust'),('Flyaways','Centrifugal')]:
    for ob in cols['05'].objects:ob.hide_render=not ob.name.startswith(prefix)
    assert any(not o.hide_render for o in cols['05'].objects)
    shot(title)
