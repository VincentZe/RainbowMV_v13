"""Render the ring once per song frame. Atomic PNGs permit safe restarts."""
import sys, time
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
import ring_white as ring
from build import OUT,film

dst=OUT/'delivery/reactor'
dst.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.open_mainfile(filepath=str(ring.fx/'test/aniso_04138.blend'),load_ui=False,use_scripts=False)
s=bpy.context.scene
film.setup(s,1024,100)
smoke=next(o for o in s.objects if o.type=='VOLUME' and 'Inward smoke' in o.name)
ring.setup(s,smoke.data)
material=smoke.data.materials[0].node_tree
rho=material.nodes['Attribute']
fade=material.nodes.new('ShaderNodeMath')
fade.operation='MULTIPLY'
fade.label='Fade into falling blocks'
fade.location=rho.location.copy()
rho.location.x-=220
for link in list(rho.outputs['Fac'].links):
    material.links.new(fade.outputs[0],link.to_socket)
material.links.new(rho.outputs['Fac'],fade.inputs[0])
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
frames=list(map(int,args)) or list(range(4050,4269))
for f in frames:
    dest=dst/f'{f:05d}.png'
    if dest.is_file():continue
    started=time.monotonic()
    smoke.hide_render=not 4065<=f<=4247
    if smoke.hide_render:
        s.frame_set(f-s['Global first']+1)
        ring.lines(s,f)
    else:
        vol=ring.frame(s,f,'master_mix')
        vol.grids.load()
        assert 'density' in vol.grids and not vol.grids.error_message,(f,vol.grids.error_message)
    u=min(1,max(0,(4248-f)/34))
    fade.inputs[1].default_value=u*u*(3-2*u)
    tmp=dest.with_suffix('.part.png')
    s.render.filepath=str(tmp)
    print('START',f,s.frame_current,smoke.hide_render,s.cycles.samples,flush=True)
    bpy.ops.render.render(write_still=True)
    with tmp.open('rb') as src:assert src.read(26)[24:]==bytes((16,2))
    tmp.replace(dest)
    print('DONE',f,round(time.monotonic()-started,2),dest.stat().st_size,flush=True)
