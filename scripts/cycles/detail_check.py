"""Targeted assembly and illumination checks on the saved Cycles scenes."""
import bpy
import numpy as np
import json
from pathlib import Path
from mathutils import Vector

OUT=Path(__file__).resolve().parents[2]/'out/cycles'
def open_set(name):
    bpy.ops.wm.open_mainfile(filepath=str(OUT/'sets'/(name+'.blend')),use_scripts=False,load_ui=False)
    return bpy.context.scene

def bounds(group,reference):
    inv=reference.matrix_world.inverted()
    pts=np.asarray([tuple((inv@obj.matrix_world)@Vector(pt))
        for obj in group.children_recursive if obj.type=='MESH' and not obj.hide_render for pt in obj.bound_box])
    return np.array([pts.min(0),pts.max(0)])

def tray():
    s=open_set('compute')
    root=s.objects['RF 013 / compute tray']
    def at(seconds):
        s.frame_set(round(seconds*30)-s['Global first']+1)
    at(209.533)
    names=[o.name for o in root.children_recursive]
    assert sum(n.startswith('Air / impeller') for n in names)==8
    assert sum(n.startswith('Cold plate / ') for n in names)==4
    # Check seated envelopes in tray space. X is measured outwards from
    # the centreline. Positive distances are gaps between disjoint modules.
    limits={}
    for sign,side in [(-1,'A'),(1,'B')]:
        at(209.533)
        half=s.objects['Tray / '+side]
        def find(prefix):
            return next(o for o in half.children if o.name.startswith(prefix))
        def box(prefix):
            v=bounds(find(prefix),root)
            if sign<0:v[:,0]=-v[::-1,0]
            return v
        chips=box('Cooling /')
        memory=box('Memory /')
        disks=box('Storage /')
        fans=box('Air / removable')
        power=box('Rear /')
        limits[side+' DIMM to cooler']=memory[0,0]-chips[1,0]
        limits[side+' drive to fan']=fans[0,1]-disks[1,1]
        limits[side+' memory to rear I-O']=power[0,1]-memory[1,1]
        # For the baffle stroke, restrict the tray to the upper plane of
        # the steel drive cases. The hinge shaft sits outside those cases.
        lid=find('Air / hinged')
        gap=1.e3
        for f in range(70,97):
            s.frame_set(f)
            m=root.matrix_world.inverted()@lid.matrix_world
            if m.translation.z>2:continue
            gap=min(gap,min((m@Vector((-sign*x,y,-.051))).z
                for x in [.12,1.54,3.095] for y in [-1.45,1.45])-disks[1,2])
        limits[side+' rotating baffle to drive']=gap
    rack_min=float('inf')
    rack_max=-float('inf')
    # The cassette is fully assembled for this complete approach and
    # insertion. Tallest moving components include its hoses and handles.
    for global_frame in range(6324,6372):
        s.frame_set(global_frame-s['Global first']+1)
        v=bounds(root,root)
        rack_min=min(rack_min,v[0,2])
        rack_max=max(rack_max,v[1,2])
    limits['slot above']=1.54+.479-.62-rack_max
    limits['slot below']=rack_min-(-1.54+1.166+.047)
    return {k:round(float(v),6) for k,v in limits.items()}

def arena():
    s=open_set('arena')
    cables=[o for o in s.objects if o.type=='MESH' and o.data.get('Captured line segments')]
    assert len(cables)==5
    total=0
    for obj in cables:
        segments=obj.data['Captured line segments']
        assert len(obj.data.vertices)==16*segments
        assert len(obj.data.polygons)==16*segments
        total+=segments
    assert total==2501
    ports=s.objects['Recessed inspection ports']
    assert len(ports.data.materials)>=6
    for obj in [ports,next(o for o in s.objects if o.name.startswith('Sight glass'))]:
        for mat in obj.data.materials:
            strength=mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']
            assert strength.default_value==0 and not strength.is_linked
    return {'physicalLineSegments':total,'skyPoints':len(s.objects['Occulted stars'].data.vertices)//6,
            'portMaterials':len(ports.data.materials)}

def optics():
    s=open_set('optics')
    strips=[o for o in s.objects if o.type=='LIGHT' and o.name.startswith('Relay ')]
    spots=[o for o in s.objects if o.type=='LIGHT' and o.name.startswith('Pupil ')]
    assert len(strips)==48 and len(spots)==24
    active=[]
    for i in range(s.frame_end):
        s.frame_set(i+1)
        active.append([sum(o.data.energy for o in strips if o.name.startswith('Relay %02d '%n))
                       for n in range(1,9)])
    energy=np.asarray(active)
    t=(s['Global first']+np.arange(s.frame_end))/30.
    on=t[np.argmax(energy>0,axis=0)]
    assert np.all(np.diff(on)>0) and abs(on[-1]-193.835)<.06
    assert not np.any(energy[t>201.91])
    impulses=energy[(t>195)&(t<200),2]
    return {'riseSeconds':on.round(4).tolist(),'offAfter':201.91,'relayVariation':round(float(impulses.std()/impulses.mean()),5)}

if __name__=='__main__':
    result={'trayGaps':tray(),'arena':arena(),'optics':optics()}
    print('DETAILS',json.dumps(result),flush=True)
    (OUT/'qc/details.json').write_text(json.dumps(result,indent=2))
    assert min(result['trayGaps'].values())>0
