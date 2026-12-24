"""Static Cycles lighting tests on copies of the packed 5eVMat takes."""
import argparse
import math
import random
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector
from math import cos, sin, pi

ROOT = Path(__file__).resolve().parents[2] / 'out' / 'match'
OUT = ROOT / 'cycles-fx'
SHOTS = {'forge': ('forge_107_112.2', 107, 111.4), 'reactor': ('reactor_127_135', 127, 132.345)}


class Effects:
    """One beveled curve per spectral band, with tapered open-shutter paths."""
    def __init__(self, scene, shot, t):
        self.col = bpy.data.collections.new(f'FX | {shot} | still {t:g}s')
        scene.collection.children.link(self.col)
        self.batches = {}

    def emit(self, name, color, power, points, radii):
        if name not in self.batches:
            data = bpy.data.curves.new(name, 'CURVE')
            data.dimensions = '3D'
            data.bevel_depth = 1
            data.bevel_resolution = 1
            data.use_fill_caps = True
            mat = bpy.data.materials.new(name)
            mat.use_nodes = True
            g = mat.node_tree
            e = g.nodes.new('ShaderNodeEmission')
            e.inputs['Color'].default_value = (*color,1)
            e.inputs['Strength'].default_value = power
            g.links.new(e.outputs[0],g.nodes.get('Material Output').inputs['Surface'])
            data.materials.append(mat)
            obj = bpy.data.objects.new(name,data)
            self.col.objects.link(obj)
            self.batches[name] = data
        s = self.batches[name].splines.new('POLY')
        s.points.add(len(points)-1)
        for p,co,r in zip(s.points,points,radii):
            p.co = (*co,1)
            p.radius = r

    def lamp(self,name,xyz,color,watts,size,reach):
        lamp = bpy.data.lights.new(name,'POINT')
        lamp.energy = watts
        lamp.color = color
        lamp.shadow_soft_size = size
        lamp.use_custom_distance = True
        lamp.cutoff_distance = reach
        obj = bpy.data.objects.new(name,lamp)
        self.col.objects.link(obj)
        obj.location = xyz

    def haze(self,name,xyz,scale,density,angle=0):
        # Limit each turbulent scatter medium to the immediate impact area.
        bpy.ops.mesh.primitive_cube_add(size=2,location=xyz,scale=scale)
        obj = bpy.context.object
        obj.name = name
        obj.rotation_euler.z = angle
        for col in list(obj.users_collection):
            col.objects.unlink(obj)
        self.col.objects.link(obj)
        obj.display_type = 'WIRE'
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        obj.data.materials.append(mat)
        g = mat.node_tree
        g.nodes.clear()
        def node(kind,x,y):
            n = g.nodes.new('ShaderNode'+kind)
            n.location = (x,y)
            return n
        def math_node(op,a,b,x,y):
            n = node('Math',x,y)
            n.operation = op
            g.links.new(a,n.inputs[0])
            if isinstance(b,(float,int)):
                n.inputs[1].default_value = b
            else:
                g.links.new(b,n.inputs[1])
            return n.outputs[0]
        uv = node('TexCoord',-1070,80).outputs['Generated']
        dist = node('VectorMath',-840,180)
        dist.operation = 'DISTANCE'
        dist.inputs[1].default_value = (.5,.5,.5)
        g.links.new(uv,dist.inputs[0])
        fall = math_node('MULTIPLY_ADD',dist.outputs['Value'],-2,-640,180)
        fall.node.inputs[2].default_value = 1
        fall.node.use_clamp = True
        noise = node('TexNoise',-840,-100)
        g.links.new(uv,noise.inputs[0])
        noise.inputs['Scale'].default_value = 4.2
        noise.inputs['Detail'].default_value = 4.
        noise.inputs['Roughness'].default_value = .63
        noise.inputs['Distortion'].default_value = .38
        wisps = math_node('MULTIPLY_ADD',noise.outputs['Fac'],5,-610,-120)
        wisps.node.inputs[2].default_value = -2.05
        wisps.node.use_clamp = True
        m = math_node('MULTIPLY',fall,wisps,-405,95)
        d = math_node('MULTIPLY',m,density,-225,95)
        fog = node('VolumeScatter',0,80)
        fog.inputs['Color'].default_value = (.71,.82,.98,1)
        fog.inputs['Anisotropy'].default_value = .24
        g.links.new(d,fog.inputs['Density'])
        g.links.new(fog.outputs[0],node('OutputMaterial',230,100).inputs['Volume'])


def hammer(fx,t):
    rand = random.Random(13013)
    u = rand.uniform
    age = t-111.393
    ember = (1,.085,.006)
    hot = (1,.29,.028)
    # Match the physical lip just under the row of bolts.
    for j in range(108):
        x = 42 + (j-54)*.052
        heat = .28+.72*math.exp(-((abs(x-42)-2.54)/.44)**2)
        r = u(.002,.012)*heat
        fx.emit('Flash | fissures',hot,23,[(x,-3.887,-1.234),(x+.058,-3.887,-1.234)],[r,r*.6])
    for side in (-1,1):
        port = Vector((42+side*2.62,-3.961,-1.223))
        fx.lamp('Impact | reflected fire',port+Vector((0,-.21,-.029)),(1,.17,.021),58,.24,1.96)
        fx.haze('Jet | vapour',port+Vector((side*.48,-.31,-.028)),(1.24,.51,.41),1.8)
        fx.haze('Jet | drift',port+Vector((side*.95,-.48,.14)),(.98,.34,.76),.57)
        for i in range(188):
            a = rand.gauss(-.07,.24) if i%3 else u(-1.24,1.25)
            direction = Vector((side*cos(a),-u(.06,.82),sin(a)))
            pos = port+Vector((u(-.095,.085),-u(0,.085),u(-.018,.019)))
            speed = u(28,271)
            flight = age*u(.18,1.)
            size = u(.0011,.0051)
            length = min(flight*.75,u(.00013,.0016) if i%4 else u(.00004,.00017))
            def path(dt):
                return pos + direction*(speed*dt) - Vector((0,0,4.9*dt*dt))
            color = i%7
            mat = ('Jet | gold',hot,35) if color<=1 else ('Jet | embers',ember,12)
            if color==2:
                mat = ('Jet | white heat',(1,.61,.19),58)
            fx.emit(*mat,[path(flight-length),path(flight-.15*length),path(flight)],
                    [size*.08,size,size*.4])
        for j in range(74):
            x = 42 + side*u(.02,2.63)
            p = Vector((x,-3.98-u(0,.3),-1.254-u(.002,.49)**2))
            fx.emit('Flash | scale',ember,8,[p,p+Vector((side*u(.002,.046),-.01,-u(0,.035)))],
                    [.0006,u(.001,.004)])


def charge(fx,t):
    rand = random.Random(132345)
    u = rand.uniform
    colors = [(1,.019,.041),(1,.138,.009),(1,.64,.04),(.012,1,.57),
              (.036,.267,1),(.34,.074,1)]
    frost = (.33,.76,1.)
    fx.haze('Core | scatter',(0,0,-15.72),(3.85,3.85,1.96),.135)
    fx.lamp('Core | pulse',(0,0,-15.51),frost,114,.49,5.35)
    for i,color in enumerate(colors):
        a = pi/6+i*pi/3
        cross = Vector((cos(a),sin(a),0.))
        def stream(q,offset=0,h=0):
            # Descend from the tank's underside and graze the port before
            # being drawn into a tightening vortex below the central cap.
            r = 19.7-18.66*q
            angle = a+1.46*q**6
            z = -8.56-6.42*(q*q*(3-2*q))-.73*sin(q*pi)
            bypass = 1.83*math.exp(-((q-.17)/.166)**2)
            return Vector((r*sin(angle),-r*cos(angle),z+h))+cross*(offset+bypass)
        fx.haze(f'Feed {i+1} | ion mist',stream(.47),(5.4,1.18,2.4),.16,a-pi/2)
        for q,power in [(.27,78),(.58,125),(.82,49)]:
            fx.lamp(f'Feed {i+1} | spill',stream(q,0,-.36),color,power,.37,3.9)
        for j in range(4):
            phase = u(-pi,pi)
            amp = .08+j*.085
            steps = [n/64 for n in range(65)]
            path = [stream(q,amp*sin(q*16+phase),amp*cos(q*16+phase)) for q in steps]
            fx.emit(f'Feed {i+1} | strands',color,7.2,path,
                    [(.016 if j==0 else .007)*sin(pi*q)**.5 for q in steps])
        for j in range(79):
            q = (u(0,1)+(t-132.345)/.64)%1
            v = u(.002,.041) if j%4 else u(.002,.007)
            offset = rand.gauss(0,.32+.25*sin(q*pi))
            h = rand.gauss(0,.32)
            size = u(.009,.032)
            coords = [stream(q-k*v,offset,h) for k in (1,.13,0)]
            mat = (f'Feed {i+1} | charge',color,20.) if j%6 else ('Core | flecks',frost,16.)
            fx.emit(*mat,coords,[size*.06,size,size*.42])
    for i in range(265):
        a = u(0,2*pi)
        r = u(3.8,24)
        z = u(-24,-11)
        p = Vector((r*cos(a),r*sin(a),z))
        d = Vector((sin(a),-cos(a),.3))*u(.019,.088)
        size = u(.004,.026)
        fx.emit('Well | drifting dust',(.48,.74,1.),1.7,[p,p+d],[size*.38,size])


def add_fx(scene,shot,t):
    fx = Effects(scene,shot,t)
    if shot == 'forge':
        hammer(fx,t)
    else:
        charge(fx,t)
    for n in scene.compositing_node_group.nodes:
        if n.type=='GLARE':
            bloom = n.inputs['Type'].default_value=='Fog Glow'
            n.inputs['Strength'].default_value = .75 if bloom else .068
            n.inputs['Threshold'].default_value = 1.72 if bloom else 16


def setup(scene, samples, proof):
    scene.render.engine = 'CYCLES'
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'OPTIX'
    pref.refresh_devices()
    for dev in pref.devices:
        dev.use = dev.type == 'OPTIX'
    assert any(d.use for d in pref.devices), 'OptiX unavailable'
    c = scene.cycles
    c.device = 'GPU'
    c.samples = samples
    c.use_adaptive_sampling = False
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 8
    c.diffuse_bounces = 3
    c.glossy_bounces = 4
    c.transmission_bounces = 6
    c.volume_bounces = 1
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 8.
    scene.render.resolution_percentage = 50 if proof else 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_depth = '16'
    scene.render.image_settings.color_mode = 'RGB'
    for n in scene.compositing_node_group.nodes:
        if n.type == 'DENOISE':
            n.mute = True  # Denoise once with the Cycles normal and albedo passes.


def trace(scene, shot):
    deps = bpy.context.evaluated_depsgraph_get()
    cam = scene.camera.location
    if shot=='forge':
        probes = [(42+x,-3.91,h) for x in (0,2.65) for h in (-1,-1.13,-1.17,-1.21,-1.24,-1.35,-1.42)]
    else:
        probes = [(r*math.sin(a),-r*math.cos(a),-9) for a in (math.pi/2,math.pi/6)
                  for r in (0,1,2,3,5,7,9,11,13,15,17,19,21)]
    for p in probes:
        hit,pos,_,_,obj,_ = scene.ray_cast(deps,cam,(Vector(p)-cam).normalized())
        print('RAY', tuple(round(x,2) for x in p),tuple(round(x,2) for x in pos),obj.name if hit else '-')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--shot',choices=SHOTS)
    parser.add_argument('--samples',type=int,default=96)
    parser.add_argument('--proof',action='store_true')
    parser.add_argument('--base',action='store_true')
    parser.add_argument('--save',action='store_true')
    parser.add_argument('--trace',action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    OUT.mkdir(parents=True,exist_ok=True)
    for shot in [args.shot] if args.shot else SHOTS:
        file,start,t = SHOTS[shot]
        bpy.ops.wm.open_mainfile(filepath=str(ROOT/'5evmat'/(file+'.blend')))
        s = bpy.context.scene
        setup(s,args.samples,args.proof)
        frame = round(1+30*(t-start),6)
        s.frame_set(int(frame),subframe=frame-int(frame))
        if args.trace:
            trace(s,shot)
        name = shot+('_base' if args.base else '_fx')+('_proof' if args.proof else '')
        if not args.base:
            add_fx(s,shot,t)
        s.render.filepath = str(OUT/(name+'.png'))
        if args.save:
            bpy.context.preferences.filepaths.save_version=0
            bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(name+'.blend')),compress=True)
        tic = time.perf_counter()
        bpy.ops.render.render(write_still=True)
        print('RF_CYCLES',name,t,args.samples,'seconds',round(time.perf_counter()-tic,3),flush=True)


if __name__=='__main__':
    main()
