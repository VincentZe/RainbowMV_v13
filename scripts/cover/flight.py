"""Six camera-shaped, variable width strands along a single spatial orbit."""
import bpy,random
from math import pi,cos,sin,exp
import numpy as np
from mathutils import Vector
colors=np.array([(1,.015,.069),(1,.165,.008),(1,.642,.018),(.007,.71,.421),(.013,.244,1),(.378,.044,1)])
def build(col,view,cx,cy):
    rng=random.Random(3397)
    # screen u, v, depth in camera space and projected full width
    knots=np.array([(-.17,1.31,8,.23),(.09,1.028,9,.146),(.342,.902,10,.094),
        (.543,.849,11,.058),(.707,.777,17,.045),(.828,.654,26,.034),
        (.865,.499,31,.027),(.831,.393,33,.022),(.760,.385,35,.019),
        (.708,.490,36,.017),(.723,.581,37,.013),(.779,.569,39,.009),(.777,.502,40,.001)])
    P=np.concatenate([2*knots[:1]-knots[1:2],knots,2*knots[-1:]-knots[-2:-1]])
    u=np.linspace(0,len(knots)-1,1201)
    i=np.minimum(u.astype(int),len(knots)-2)
    t=(u-i)[:,None]
    a,b,c,d=P[i],P[i+1],P[i+2],P[i+3]
    x,y,z,w=(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(-a+3*b-3*c+d)))).T
    x=x-cx
    y=(cy-y)*.5625
    dx,dy=np.gradient(x),np.gradient(y)
    n=np.hypot(dx,dy)
    nx,ny=-dy/n,dx/n
    def make(label):
        nonlocal vertices,faces,pigment
        me=bpy.data.meshes.new(label)
        me.from_pydata(vertices,[],faces)
        a=me.attributes.new('Spectrum','FLOAT_VECTOR','POINT')
        a.data.foreach_set('vector',np.array(pigment,dtype=np.float32).ravel())
        m=bpy.data.materials.new(label)
        m.use_nodes=True
        nt=m.node_tree
        e=nt.nodes.new('ShaderNodeEmission')
        att=nt.nodes.new('ShaderNodeAttribute')
        att.attribute_name='Spectrum'
        att.location=(-350,200)
        e.location=(0,200)
        nt.links.new(att.outputs['Color'],e.inputs[0])
        nt.links.new(e.outputs[0],nt.nodes['Material Output'].inputs[0])
        me.materials.append(m)
        ob=bpy.data.objects.new(label,me)
        col.objects.link(ob)
        ob.matrix_world=view
        ob.visible_shadow=False
        ob.visible_diffuse=False
        ob.visible_volume_scatter=False
        ob.visible_glossy=False
        vertices,faces,pigment=[],[],[]
    vertices,faces,pigment=[],[],[]
    def strip(start,end,offset,span,depth,tint):
        r=slice(start,end)
        dist=np.array(z[r]-depth)
        a=(offset-span*.5)[r]
        b=(offset+span*.5)[r]
        p=len(vertices)
        coords=np.stack([(x[r]+nx[r]*a)*dist,(y[r]+ny[r]*a)*dist,-dist,
                        (x[r]+nx[r]*b)*dist,(y[r]+ny[r]*b)*dist,-dist],axis=1)
        vertices.extend(coords.reshape(-1,3).tolist())
        pigment.extend(np.repeat(np.broadcast_to(tint,(len(u),3))[r],2,axis=0).tolist())
        faces.extend([(j,j+2,j+3,j+1) for j in range(p,len(vertices)-2,2)])
    for j,rgb in enumerate(colors):
        center=.5-(j+.5)/6
        for k in range(10):
            shift=(k-4.5)/10
            tint=(1.26+.88*np.cos(1.8*u+j*.23)**6)*(.62+.59*(1-abs(shift*2)**1.35))
            strip(0,len(u),w*(center+shift/6),w/60*1.001,0,tint[:,None]*rgb)
        strip(0,len(u),w*(center+.067),w*.005,.002,3.1*rgb+.42)
        for _ in range(21):
            start=rng.randint(0,1096)
            end=min(start+rng.randint(12,129),len(u))
            g=np.maximum(0,np.sin((u-u[start])*pi*100/(end-start)))
            strip(start,end,w*(center+rng.uniform(-.076,.076)),w*rng.uniform(.001,.010)*g,.007,
                  rgb*3+rng.uniform(.2,3))
    make('Fast current | six bands')
    for k in range(47):
        start=rng.randrange(0,900)
        end=min(start+rng.randrange(85,390),len(u))
        side=(-1)**k
        g=np.maximum(0,np.sin((u-u[start])*pi*100/(end-start)))
        rel=(rng.random()**2)*.78
        strip(start,end,w*side*(.502+rel*g+.12*np.sin(1.5*u+k)),(.00014+w*rng.uniform(.0008,.004))*g,.014,
              colors[rng.randrange(6)]*rng.uniform(.9,5.8))
    make('Centrifugal strands')
    def star(x,y,z,r,phase,tint,aspect=1):
        p=len(vertices)
        vertices.append((x*z,y*z,-z))
        pigment.append(tint)
        for h in range(4):
            angle=phase+h*pi/2
            for j in range(12):
                t=j/12
                q=(1-t)**2+.17*t*(1-t)
                v=t*t+.17*t*(1-t)
                vertices.append(((x+(q*cos(angle)-v*sin(angle))*r*aspect)*z,
                                 (y+(q*sin(angle)+v*cos(angle))*r)*z,-z))
                pigment.append(tint)
                faces.append((p,len(vertices)-1,p+1+(len(vertices)-1-p)%48))
    star(x[-1],y[-1],38.2,.037,.18,(27,18,7))
    star(x[-1],y[-1],38.25,.018,.18+pi/4,(6,2,.65))
    make('Pilot • Overture spark')
    for _ in range(290):
        xx=rng.uniform(-.05,.654)
        yy=rng.random()
        if .22<yy+.20*xx<.77 and xx<.537:continue
        sz=.00029+.00129*rng.random()**2
        star(xx-cx,(cy-yy)*.5625,10,sz,rng.random(),(.62+colors[rng.randrange(6)])*rng.uniform(.17,1.65))
    for xx,yy,r in [(.067,.218,.007),(.19,.135,.0034),(.419,.11,.005),(.552,.15,.0085),(.151,.798,.004),(.036,.884,.005)]:
        star(xx-cx,(cy-yy)*.5625,10,r,rng.uniform(0,.55),(5,3.5,1.82))
    for _ in range(174):
        j=rng.randrange(100,1025)
        sz=rng.uniform(.00021,.00162)
        of=rng.gauss(0,.58)*w[j]
        star(x[j]+nx[j]*of,y[j]+ny[j]*of,z[j]-.21,sz,rng.random(),(.6+colors[rng.randrange(6)])*rng.uniform(1,4))
    make('Star dust')
