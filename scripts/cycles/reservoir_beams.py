"""Bake the six tank feeds and their common flared outlet, in song time."""
import math
import json
import sys
from pathlib import Path
import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
GROUP='FX | reservoir beams'
FOCUS='FX | convergence glow'
NAMES=[f'{key} {i:02d}' for key in ('Reservoir','Spectrum') for i in range(1,7)]
HUB=Vector((0,0,-16.62))
WIDTH=3.2
SIDES=32
CUE=json.loads((Path(__file__).resolve().parents[2]/'src/reactor/launch.json').read_text())
STRIKE=CUE['strike']
colors=[(1,.018,.036),(1,.166,.015),(1,.693,.024),(.004,.69,.34),(.009,.168,1),(.39,.046,1)]


def material(name):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    tree.animation_data_clear()
    tree.nodes.clear()
    def add(kind,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=x,y
        return n
    return m,add,tree.links.new,add('OutputMaterial',500,0)


def ease(a,b,t):
    q=max(0,min(1,(t-a)/(b-a)))
    return q*q*(3-2*q)


def linear(target):
    anim=target.animation_data
    for layer in anim.action.layers:
        for strip in layer.strips:
            for curve in strip.channelbag(anim.action_slot).fcurves:
                for k in curve.keyframe_points:
                    k.interpolation='LINEAR'


def focus_power(f):
    t=f/30-STRIKE
    return ease(-.062,0,t)*(1+.062*math.cos(t*16.34)+1.54*math.exp(-((t-.013)*15)**2))


def focus(s):
    import bmesh
    # The existing Heart light handles illumination. Add a small, transparent
    # emissive envelope over the focus, without resampling it as a second lamp.
    assert FOCUS not in s.objects
    mesh=bpy.data.meshes.new(FOCUS)
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=4,radius=2)
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(FOCUS,mesh)
    s.collection.objects.link(obj)
    obj.location=HUB
    obj.display_type='WIRE'
    obj.visible_diffuse=obj.visible_glossy=obj.visible_transmission=False
    obj.visible_volume_scatter=obj.visible_shadow=False
    m,add,link,out=material(FOCUS)
    mesh.materials.append(m)
    m.cycles.emission_sampling='NONE'
    # Distance from the centre to the view ray, independent of camera angle.
    coords=add('TexCoord',-1290,320)
    geo=add('NewGeometry',-1290,-70)
    cross=add('VectorMath',-1040,310)
    cross.operation='CROSS_PRODUCT'
    link(coords.outputs['Object'],cross.inputs[0])
    link(geo.outputs['Incoming'],cross.inputs[1])
    radius=add('VectorMath',-840,310)
    radius.operation='LENGTH'
    link(cross.outputs[0],radius.inputs[0])
    norm=add('Math',-650,310)
    norm.operation='MULTIPLY'
    norm.inputs[1].default_value=.5
    link(radius.outputs['Value'],norm.inputs[0])
    halo=add('ValToRGB',-440,310)
    halo.label='Hot centre / ice / violet falloff'
    ramp=halo.color_ramp
    ramp.elements[0].color=(1,.96,.84,1)
    ramp.elements[1].color=(0,0,0,1)
    for pos,rgb in [(.035,(.85,.86,.83)),(.072,(.38,.47,.55)),
                    (.117,(.09,.15,.21)),(.19,(.021,.041,.067)),
                    (.31,(.005,.012,.025)),(.5,(.0026,.0029,.008)),(.79,(.0004,.0003,.001))]:
        ramp.elements.new(pos).color=(*rgb,1)
    link(norm.outputs[0],halo.inputs[0])
    power=add('Value',-440,-90)
    power.label='Ignition / sustain'
    offset=s['Global first']-1
    for f in range(3968,4501):
        power.outputs[0].default_value=focus_power(f)
        power.outputs[0].keyframe_insert(data_path='default_value',frame=f-offset)
    linear(m.node_tree)
    peak=add('Math',-210,-65)
    peak.operation='MULTIPLY'
    peak.label='Glow intensity'
    peak.inputs[1].default_value=42
    link(power.outputs[0],peak.inputs[0])
    front=add('Math',-440,-260)
    front.operation='SUBTRACT'
    front.inputs[0].default_value=1
    link(geo.outputs['Backfacing'],front.inputs[1])
    intensity=add('Math',-22,-90)
    intensity.operation='MULTIPLY'
    link(front.outputs[0],intensity.inputs[0])
    link(peak.outputs[0],intensity.inputs[1])
    hot=add('Emission',155,240)
    link(halo.outputs[0],hot.inputs[0])
    link(intensity.outputs[0],hot.inputs[1])
    transparent=add('BsdfTransparent',155,-90)
    mix=add('AddShader',370,150)
    link(hot.outputs[0],mix.inputs[0])
    link(transparent.outputs[0],mix.inputs[1])
    out.location=(590,150)
    link(mix.outputs[0],out.inputs['Surface'])
    for f,hidden in [(3968,True),(3969,False)]:
        for prop in ('hide_render','hide_viewport'):
            setattr(obj,prop,hidden)
            obj.keyframe_insert(data_path=prop,frame=f-offset)


def check_focus(s,f):
    obj=s.objects[FOCUS]
    assert obj.hide_render==obj.hide_viewport==(f<3969)
    assert (obj.location-HUB).length<.0001 and obj.visible_camera and not obj.visible_shadow
    nodes=obj.active_material.node_tree.nodes
    gain=next(n for n in nodes if n.label=='Ignition / sustain')
    assert abs(gain.outputs[0].default_value-focus_power(f))<.0001,(f,gain.outputs[0].default_value)


def tank_pulse(i,t):
    # Same attack, stagger and final rush as src/reactor/launch.ts.
    age=t-CUE['pairs'][i%3]
    gain=ease(-.036,.043,age)
    stagger=.38*ease(-.036,.135,age)+.18*ease(.08,.76,age)
    reach=stagger+(1-stagger)*ease(CUE['rush'],STRIKE-.017,t)
    return gain,reach,math.exp(-((age*17)**2))


def beam(group,m,i,axial,base):
    # Width is measured across the entire bundle. Contract the lane
    # centres as well as the radii to form one continuous pointed inlet.
    name=('Spectrum' if axial else 'Reservoir')+' %02d'%(i+1)
    center=(2.5-i)/6 if axial else 0
    radius=1/12 if axial else .5
    verts=[]
    faces=[]
    for z,gain in [(0,.055),(.02,1),(.98,1),(1,.055)]:
        for j in range(SIDES):
            a=math.tau*j/SIDES
            verts.append(((center+radius*math.cos(a))*gain,radius*math.sin(a)*gain,z))
    for k in range(3):
        for j in range(SIDES):
            u=k*SIDES+j
            v=k*SIDES+(j+1)%SIDES
            faces.append((u,v,v+SIDES,u+SIDES))
    faces.extend([tuple(reversed(range(SIDES))),tuple(range(3*SIDES,4*SIDES))])
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(m)
    for face in mesh.polygons:face.use_smooth=len(face.vertices)==4
    for edge in mesh.edges:
        u,v=edge.vertices
        edge.use_edge_sharp=u//SIDES==v//SIDES
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    group.objects.link(obj)
    obj.color=(*colors[i],1)
    # Compress only the straight run on launch. Once both shoulders
    # fit, their length is fixed in world space as the head advances.
    obj.shape_key_add(name='Basis')
    flare=obj.shape_key_add(name='Launch shoulders')
    for j in range(SIDES):
        flare.data[SIDES+j].co.z=.499
        flare.data[2*SIDES+j].co.z=.501
    if axial:
        obj.location=HUB
        span=45+HUB.z
        for f in [3945,4500]:
            obj.rotation_euler=(math.pi,0,(f/30-STRIKE)*1.64)
            obj.keyframe_insert(data_path='rotation_euler',index=2,frame=f-base)
    else:
        a=math.pi/6+i*math.pi/3
        obj.location=(20.86*math.sin(a),-20.86*math.cos(a),-8.34)
        delta=HUB-obj.location
        span=delta.length
        obj.rotation_mode='QUATERNION'
        obj.rotation_quaternion=delta.to_track_quat('Z','Y')
    prev=None
    for f in range(3939,3991):
        t=f/30
        hit=math.exp(-((t-STRIKE)*9)**2)
        if axial:
            length=span*ease(STRIKE,CUE['full'],t)
            width=WIDTH+.42*hit
        else:
            gain,reach,pulse=tank_pulse(i,t)
            length=span*reach
            width=gain*(1.32+.21*hit+.23*pulse)
        hidden=length<.001 or width<.001
        if hidden!=prev:
            for prop in ['hide_render','hide_viewport']:
                setattr(obj,prop,hidden)
                obj.keyframe_insert(data_path=prop,frame=f-base)
            prev=hidden
        obj.scale=(max(.0001,width),)*2+(max(.0001,length),)
        obj.keyframe_insert(data_path='scale',frame=f-base)
        shoulder=width*.5*(1.42 if axial else 1.15)
        flare.value=max(0,min(1,(shoulder/max(length,.0001)-.02)/.479))
        flare.keyframe_insert(data_path='value',frame=f-base)
    linear(obj)
    linear(mesh.shape_keys)


def install(s):
    base=s['Global first']-1
    if FOCUS not in s.objects:focus(s)
    group=bpy.data.collections.get(GROUP)
    if group is None:
        group=bpy.data.collections.new(GROUP)
        s.collection.children.link(group)
    for name in NAMES:
        obj=s.objects.get(name)
        if obj:
            assert obj.active_material.name.startswith('Laser ')
            bpy.data.objects.remove(obj,do_unlink=True)
    for i in range(6):
        name='Laser %02d'%(i+1)
        m,add,link,out=material(name)
        emission=add('Emission',210,0)
        link(emission.outputs[0],out.inputs['Surface'])
        emission.inputs[0].default_value=(*colors[i],1)
        edge=add('LayerWeight',-500,90)
        strength=add('Math',-80,20)
        strength.operation='MULTIPLY_ADD'
        strength.inputs[1].default_value=4.6
        strength.inputs[2].default_value=1.35
        link(edge.outputs['Facing'],strength.inputs[0])
        wave=add('TexWave',-750,-180)
        wave.bands_direction='Z'
        wave.inputs['Scale'].default_value=2.75
        wave.inputs['Distortion'].default_value=.38
        for gf,value in [(3945,i),(4500,i-555*89/62)]:
            wave.inputs['Phase Offset'].default_value=value
            wave.inputs['Phase Offset'].keyframe_insert('default_value',frame=gf-base)
        peaks=add('Math',-470,-180)
        peaks.operation='POWER'
        peaks.inputs[1].default_value=16
        link(wave.outputs['Fac'],peaks.inputs[0])
        pulse=add('Math',-50,-190)
        pulse.operation='MULTIPLY_ADD'
        pulse.inputs[1].default_value=3.5
        link(peaks.outputs[0],pulse.inputs[0])
        link(strength.outputs[0],pulse.inputs[2])
        link(pulse.outputs[0],emission.inputs[1])
        linear(m.node_tree)
        for axial in [False,True]:
            beam(group,m,i,axial,base)


def check(s,f):
    check_focus(s,f)
    group=bpy.data.collections[GROUP]
    assert len(group.objects)==12 and not group.hide_render and not group.hide_viewport
    for i,name in enumerate(NAMES):
        obj=group.objects[name]
        if i<6:
            gain,reach,pulse=tank_pulse(i,f/30)
            length=reach*(HUB-obj.location).length
            hidden=length<.001 or gain*1.32<.001
        else:
            length=(45+HUB.z)*ease(STRIKE,CUE['full'],f/30)
            hidden=length<.001
        assert obj.hide_render==obj.hide_viewport==hidden,(name,f)
        assert abs(obj.scale.z-length)<.001,(name,f,obj.scale.z,length)
        if f>=3975:assert obj.scale.x>=(3.19 if i>=6 else 1.31)
    if f not in [3975,3990,4007,4049,4050,4138,4268]:return
    graph=bpy.context.evaluated_depsgraph_get()
    for i in range(6):
        for axial in (False,True):
            obj=group.objects[NAMES[i+6*int(axial)]].evaluated_get(graph)
            p=obj.matrix_world
            verts=obj.data.vertices
            assert len(verts)==SIDES*4
            def mid(j):
                return p@((verts[j*SIDES].co+verts[j*SIDES+SIDES//2].co)*.5)
            assert (mid(0 if axial else 3)-HUB).length<.09
            shoulder=(verts[SIDES].co.z*obj.scale.z)
            assert abs(shoulder-obj.scale.x*.5*(1.42 if axial else 1.15))<.0001
            assert abs((mid(2)-mid(1)).length-(obj.scale.z-2*shoulder))<.0001
            wave=next(n for n in obj.active_material.node_tree.nodes if n.type=='TEX_WAVE')
            assert abs(wave.inputs['Phase Offset'].default_value-(i-(f-3945)*89/62))<.001
            if axial:
                v=Vector((math.cos((f/30-STRIKE)*1.64),math.sin((f/30-STRIKE)*1.64),0))
                assert (mid(1)-(HUB+v*((2.5-i)*obj.scale.x/6)-Vector((0,0,shoulder)))).length<.0001


def update_prepared():
    import json,shutil
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from storm_scene import BLEND,ROOT,HERO,WHITE,DYE,digest,fingerprint
    pending=[]
    backup=ROOT/'backup'/'before-feed'
    backup.mkdir(parents=True,exist_ok=True)
    for shot,path in [('reactor',ROOT/'sets/reactor.blend'),('storm',BLEND)]:
        ref=json.loads((ROOT/'logs'/f'{shot}-check.json').read_text())
        assert digest(path)==ref['sha256'],f'Unchecked edits in {path}'
        original=backup/path.name
        if not original.exists(): shutil.copy2(path,original)
        assert digest(original)==ref['sha256']
        bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
        s=bpy.context.scene
        assert s['Global first']==3664
        install(s)
        for f in [3945,3975,3990,4007,4049,4050,HERO,4268]:
            if s.frame_start<=f-3663<=s.frame_end:
                s.frame_set(f-3663)
                check(s,f)
        if shot=='storm':
            s.frame_set(HERO-3663)
            materials=json.loads((ROOT/'scene.json').read_text())['materials']
            for name in (DYE,WHITE):
                assert fingerprint(s.objects[name].active_material)==materials[name]
        else:
            s.frame_set(3992-3663)
            for name,f in [('Tank feed',3947),('Convergence',3971),('Full beam',3992)]:
                s.timeline_markers.new(name,frame=f-3663)
        tmp=path.with_suffix('.feed.blend')
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(tmp),copy=True,relative_remap=True,compress=True)
        pending.append((tmp,path,ref['sha256']))
    for tmp,path,old in pending:
        assert digest(path)==old and tmp.stat().st_size>0
    for tmp,path,old in pending:
        tmp.replace(path)
        print('Updated beams',path,digest(path),flush=True)


if __name__=='__main__':
    update_prepared()
