"""Bake the approved still effects as local animated curves, volumes and spill."""
from collections import defaultdict
from math import exp,pi,sin
import bpy
import numpy as np
from mathutils import Vector
import cycles_look as look
import build_reactor as br
from reactor_materials import keys
from surfaces import ramp

class Trace:
    def __init__(self,fx=None):
        self.fx=fx
        self.points=defaultdict(list)
    def emit(self,name,color,power,points,radii):
        self.points[name].extend([tuple(p) for p in points])
        if self.fx:self.fx.emit(name,color,power,points,radii)
    def lamp(self,*args):
        if self.fx:self.fx.lamp(*args)
    def haze(self,*args):
        if self.fx:self.fx.haze(*args)

def build(scene,shot):
    strike=shot=='forge'
    if not strike and shot!='reactor':return
    cue=111.393 if strike else 132.345
    start,stop=(cue,cue+.40) if strike else (cue-1.08,cue+.89)
    effect=look.hammer if strike else look.charge
    first=scene['Global first']
    frames=[(i-first+1,i/30) for i in range(round(start*30),round(stop*30)+1)]
    fx=look.Effects(scene,shot,cue)
    fx.col.name='FX | die strike' if strike else 'FX | six feeds'
    traces=[]
    for i,(f,t) in enumerate(frames):
        trace=Trace(fx if i==0 else None)
        effect(trace,t)
        traces.append(trace.points)
    def envelope(t,name):
        if strike:
            # Sparks cross the die first, steam and reflected light die away later.
            c=.108 if 'vapour' in name or 'drift' in name else .062 if 'Impact' in name else .036
            return exp(-max(0,t-111.4)/c)*(1-ramp(t,111.66,111.79))
        age=t-cue
        peak=exp(-((age-.015)*6.6)**2)
        bed=ramp(age,-1.04,-.45)*(1-ramp(age,.24,.87))
        return .41*bed+.59*peak if 'strands' in name or 'dust' in name else .21*bed+.79*peak
    for name,curve in fx.batches.items():
        obj=next(o for o in fx.col.objects if o.data==curve)
        if not all(tr[name]==traces[0][name] for tr in traces):
            obj.shape_key_add(name='Basis',from_mix=False)
            for (f,t),tr in zip(frames,traces):
                k=obj.shape_key_add(name='Open shutter %d'%f,from_mix=False)
                k.data.foreach_set('co',np.array(tr[name],dtype=np.float32).ravel())
                keys(k,'value',[(f-1,0.),(f,1.),(f+1,0.)])
    for o in fx.col.objects:
        br.visibility(o,[dict(start=frames[0][0],value=True),dict(start=frames[-1][0]+1,value=False)])
        fading=[(f,envelope(t,o.name)) for f,t in frames]
        if o.type=='LIGHT':
            e=o.data.energy
            keys(o.data,'energy',[(f,x*e) for f,x in fading])
        elif o.type=='MESH':
            graph=o.data.materials[0].node_tree
            fog=next(n for n in graph.nodes if n.type=='VOLUME_SCATTER')
            density=fog.inputs['Density'].links[0].from_node.inputs[1]
            strength=density.default_value
            keys(density,'default_value',[(f,x*strength) for f,x in fading])
            if strike:
                initial=o.location.copy()
                size=o.scale.copy()
                d=1 if initial.x>42 else -1
                keys(o,'location',[(f,initial+Vector((d*2.9,-1.9,1.15))*(t-cue)) for f,t in frames])
                keys(o,'scale',[(f,size*(1+1.76*(t-cue))) for f,t in frames])
        elif o.type=='CURVE':
            em=next(n for n in o.data.materials[0].node_tree.nodes if n.type=='EMISSION').inputs['Strength']
            strength=em.default_value
            keys(em,'default_value',[(f,x*strength) for f,x in fading])
            o.visible_shadow=False
