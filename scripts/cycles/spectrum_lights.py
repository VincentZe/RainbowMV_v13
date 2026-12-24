"""Lights on the optical path. The camera sees the WebGL ray and its glints,
while Cycles sees the same travelling footprint, including the charge holds.
The stage remains in machine coordinates while the chuck translates below it.
"""
import bpy,math
from mathutils import Vector,Matrix
import build_reactor as br
from reactor_materials import keys

def smooth(t,a,b):
    u=min(1.,max(0.,(t-a)/(b-a)))
    return u*u*(3-2*u)

def ripple(t,d=0.):
    # Continuous, deterministic fluctuations. A small delay along the ray
    # keeps disjoint mirror bays from blinking in unison. No exposure keys.
    x=t-186.44-d/76.
    return 1.+.049*math.sin(13.41*x+.36*math.sin(8.13*x))+.032*math.sin(32.81*x)+.021*math.sin(49.05*x+.93)

def expand(row,n):
    table=[None]*n
    for s in row:
        table[s['start']-1:s['end']]=[s['value']]*(s['end']-s['start']+1)
    return table

def energy(light,pairs):
    # Drop interior keys on the leading and trailing holds.
    pairs=list(pairs)
    keys(light,'energy',[(f,e) for j,(f,e) in enumerate(pairs)
          if j==0 or j==len(pairs)-1 or pairs[j-1][1]!=e or pairs[j+1][1]!=e])

def lamp(folder,label,kind,colour):
    light=bpy.data.lights.new(label,kind)
    obj=bpy.data.objects.new(label,light)
    folder.objects.link(obj)
    light.color=colour
    light.use_custom_distance=True
    light.cutoff_distance=6.5
    return obj

def relay(data,folder):
    # order from src/lithography/path.ts. The *timing* and travel come from
    # the captured shader lights, so a cut cannot advance the reflections.
    centres=[Vector((x,y,0)) for x,y in [(446,7.6),(13.75,7.6),(9.53,7.6),(7.5,1.37),
        (5.22,7.95),(2.85,1.37),(0.,7.93),(0.,-2.91),(0.,-6.)]]
    rows=[r for r in data['objects'].values() if r['type']=='PointLight' and 'lithography/light' in r['source']]
    assert len(rows)==len(centres)-1
    n=data['count']
    stamps=[(j+1,q['time']) for j,q in enumerate(data['frames'])]
    spill=[('red',1,(1.,.139,.034),1.),('green',0,(.174,1.,.644),.7),
           ('blue',-1,(.154,.23,1.),1.3)]
    side=Vector((0,1,0))
    distance=0.
    for i,r in enumerate(rows):
        start,end=centres[i:i+2]
        along=(end-start).normalized()
        length=(end-start).length
        if i>1 and i<7:
            normal=(along-(start-centres[i-1]).normalized()).normalized()
            side=side.reflect(normal)
        positions=expand(r['transform'],n)
        strength=expand(r['light'],n)
        trace=[]
        for f,t in stamps:
            p=Vector((*positions[f-1][:2],0))
            # The captured highlight rides 0.56 above the mirror to clear
            # the mount. Clamp the strip to its actual contact plane.
            level=strength[f-1]['intensity']
            front=max(0.,min(length,(p-start).dot(along))) if level>0 else 0.
            if level>0 and (p-end).length<.62:front=length
            if not i:
                front=min(9.,front)
                back=p-along*(front*.5)
            else:
                back=start+along*(front*.5)
            living=1.-smooth(t,201.508,201.91)
            flux=ripple(t,distance)*living if level>0 else 0.
            # Preserve the fast first contact, steady illumination, then the
            # last wafer's deliberately shorter scan strokes.
            charge=min(1.45,.78+level*.027) if i!=7 else .78+.089*level
            if i==7:
                strike=max(math.exp(-abs(t-hit)*20) for hit in (197.663,198.062,198.621,199.215,199.985,200.738,201.508))
                charge*=1+.74*strike
            trace.append((f,t,p,back,front,flux*charge,level))
        assert min((q[2]-end).length for q in trace if q[6]>0)<.62
        # Reflections on the housing. Wide soft contacts keep angular rays
        # separate in chrome, yet blend into natural light on rough steel.
        for channel,edge,rgb,mult in spill:
            point=lamp(folder,'Pupil %02d | '%(i+1)+channel,'POINT',rgb)
            point.data.shadow_soft_size=.32 if i!=7 else .245
            point.data.cutoff_distance=5.6
            offset=side*(.391*edge)+Vector((0,0,.05))
            poses=[(f,br.AXIS@(p+offset)) for f,t,p,_,_,_,level in trace if level>0]
            keys(point,'location',[(f,v) for j,(f,v) in enumerate(poses) if not j or v!=poses[j-1][1]])
            gain=3.85 if i==7 else 3.14 if i==0 else 2.85
            energy(point.data,((f,level*mult*gain*ripple(t,distance)) for f,t,_,_,_,_,level in trace))
        # Source strips face each side of the relay. The two outward
        # colours rake the walls, the centre catches the mirror hangers.
        for sign in (-1,1):
            for channel,edge,rgb,mult in spill:
                strip=lamp(folder,'Relay %02d %s | '%(i+1,'aft' if sign<0 else 'fore')+channel,'AREA',rgb)
                strip.data.shape='RECTANGLE'
                strip.data.size_y=.238
                strip.data.cutoff_distance=7.6 if i==7 else 6.8
                z=(Vector((0,0,-sign))-side*(edge*.97)).normalized()
                strip.rotation_euler=(br.AXIS@Matrix((along,z.cross(along),z)).transposed().to_quaternion()).to_euler()
                offset=side*(edge*.365)+Vector((0,0,.037*sign))
                poses=[(f,br.AXIS@(centre+offset),max(.04,span-.055)) for f,t,p,centre,span,flux,_ in trace if flux>0]
                steps=[j for j in range(len(poses)) if not j or poses[j][1:]!=poses[j-1][1:]]
                keys(strip,'location',[(poses[j][0],poses[j][1]) for j in steps])
                keys(strip.data,'size',[(poses[j][0],poses[j][2]) for j in steps])
                watts=[13.,9.4,8.7,8.7,8.7,8.7,9.2,19.][i]
                energy(strip.data,((f,span*flux*watts*mult) for f,t,_,_,span,flux,_ in trace))
        if i:distance+=length
