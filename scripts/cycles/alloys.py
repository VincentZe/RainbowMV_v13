"""Convert the vessel's independently shaded WebGL facets to physical surfaces."""
import numpy as np
import build_reactor as br
from machinery import material

# The Facets painter multiplies linear colours by a different lighting gain
# on each quad. Recover its paint from chromaticity, independent of that gain.
PAINT={
    'Porcelain':('e5e9ea',(.57,.635,.664),.13,.285,.34),
    'Titanium':('8394a6 8da0b5 a3b4c6 a9bdcb a6b0c1 b4c1ce c5d4de',(.317,.393,.467),.81,.29,.12),
    'Machined edge':('fff3db eff7f8 f3fcff f8f4e8',(.665,.701,.71),.84,.205,.12),
    'Heat shield':('383945 51515f 454553 363847',(.063,.078,.099),.64,.36,.12),
    'Braid':('191925 1c1c2c 302731',(.014,.017,.024),.12,.45,.06),
    'Annealed copper':('d46a38 805343 824030 a45932 d88d4d c68457',(.655,.239,.093),.83,.265,.15),
    'Copper oxide':('772b1e a03e22',(.236,.045,.019),.44,.38,.12),
    'Burnt orange':('ff6625 f15317 bd3221 fc4c1e',(.793,.094,.022),.28,.285,.29),
    'Brass seat':('ffb35d ffac53 ffc271',(.905,.494,.17),.79,.244,.12),
}
BATCHES=('Five cutaway','Overlapping silver','Twisted graphite','Bundled returns',
         'Service returns','Raised power','Titanium windings','Orange saddle',
         'Podium cable','Upper gallery pipes')

def unit(v):
    return v/np.maximum(1e-12,np.linalg.norm(v,axis=-1,keepdims=True))

def join_normals(v,limit):
    # Only match coincident corners in the same assembly. No vertex welds:
    # registration marks, cuts, tendons and parallel jackets remain separate.
    quads=v.reshape(-1,4,3)
    face=unit(np.cross(quads[:,2]-quads[:,0],quads[:,3]-quads[:,1]))
    base=face.repeat(4,axis=0)
    key=np.rint(v*1e5).astype(np.int32)
    order=np.lexsort(key.T)
    coords=key[order]
    normals=base[order]
    joined=normals.copy()
    for j in range(1,16):
        same=np.all(coords[j:]==coords[:-j],axis=1)
        if not same.any():break
        i,=np.nonzero(same & ((normals[:-j]*normals[j:]).sum(1)>limit))
        joined[i]+=normals[i+j]
        joined[i+j]+=normals[i]
    base[order]=unit(joined)
    return base

def finish(label,cache):
    if label in cache:return cache[label]
    _,rgb,metal,rough,coat=PAINT[label]
    mat,p=material('Stellarator | '+label,rgb,metal,rough)
    cache[label]=mat
    p['Coat Weight'].default_value=coat
    p['Coat Roughness'].default_value=.182 if coat>.2 else .267
    p['Emission Strength'].default_value=0
    tree=mat.node_tree
    def node(type,x,y):
        n=tree.nodes.new('ShaderNode'+type)
        n.location=(x,y)
        return n
    coords=node('TexCoord',-1030,295)
    grain=node('TexNoise',-785,275)
    grain.inputs['Scale'].default_value=23 if label in ('Braid','Heat shield') else 8.3
    grain.inputs['Detail'].default_value=2.4
    grain.inputs['Roughness'].default_value=.57
    tree.links.new(coords.outputs['Object'],grain.inputs['Vector'])
    stretch=node('MapRange',-473,337)
    width=.07 if metal>.6 else .046
    stretch.inputs['To Min'].default_value=rough-width
    stretch.inputs['To Max'].default_value=rough+width
    tree.links.new(grain.outputs['Fac'],stretch.inputs['Value'])
    tree.links.new(stretch.outputs['Result'],p['Roughness'])
    if label in ('Heat shield','Annealed copper','Burnt orange','Braid'):
        bump=node('Bump',-413,-110)
        bump.inputs['Strength'].default_value=.18
        bump.inputs['Distance'].default_value=.003
        tree.links.new(grain.outputs['Fac'],bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'],p['Normal'])
    return mat

def pigments(rgb):
    swatches=[]
    owners=[]
    for i,values in enumerate(PAINT.values()):
        for code in values[0].split():
            swatches.append(list(bytes.fromhex(code)))
            owners.append(i)
    linear=((np.asarray(swatches)/255.+.055)/1.055)**2.4
    # L2 distance on the unit sphere. Dark gray and black TPU differ by a
    # very small blue shift. Use float64 for the nearest swatch test.
    colours=unit(np.asarray(rgb,dtype=np.float64))
    match=np.argmax(colours@unit(linear).T,axis=1)
    return np.asarray(owners,dtype=np.int32)[match]

def body(row,name,lib):
    g=lib.capture['geometry'][str(row['geometry'])]
    v,tri,uv,_=br.geometry(g)
    assert len(v)%4==0 and len(tri)==len(v)//4*6
    colours=br.floats(g['color'],g['colorSize'])[::4,:3]
    ids=pigments(colours)
    wires=name.startswith(('Bundled returns','Podium cable','Upper gallery pipes'))
    if wires:
        # Additional loom colours in the wall's service galleries.
        warm=(colours[:,0]>colours[:,2]*1.47)
        ids[warm]=list(PAINT).index('Annealed copper')
    normal=join_normals(v,.29 if wires else .77)
    if not hasattr(lib,'vessel_metals'):lib.vessel_metals={}
    used,slots=np.unique(ids,return_inverse=True)
    mats=[finish(list(PAINT)[i],lib.vessel_metals) for i in used]
    return br.mesh_data(name,v,tri,uv,normal,mats,np.repeat(slots,2).astype(np.int32))

def ports(row,name,lib):
    # Spin the original stepped glass profile at twice the resolution. Use
    # independent normals at the lip and no overlapping caps on bolt heads.
    g=lib.capture['geometry'][str(row['geometry'])]
    source=br.floats(g['positions'][0]['value'],3).reshape(-1,4,3)
    profile=np.vstack([source[0,0],source[:20,3]])[:,[2,1]]
    assert np.allclose(profile[[0,13,19,20]],[[.98,-.46],[.93,1.15],[.46,.96],[0,.96]])
    labels=['Titanium','Machined edge','Heat shield','Braid','Annealed copper','Brass seat']
    vs,ns,faces,ids=[],[],[],[]
    def sweep(r0,y0,r1,y1,n,slot,x=0,z=0):
        angle=np.arange(n)*np.pi*2/n
        s,c=np.sin(angle),np.cos(angle)
        v=np.stack([np.column_stack((x+r*s,0*s+y,z+r*c)) for r,y in ((r0,y0),(r1,y1))])
        normal=unit(np.column_stack(((y1-y0)*s,0*s+r0-r1,(y1-y0)*c)))
        base=len(vs)
        vs.extend(v.reshape(-1,3))
        ns.extend(np.tile(normal,(2,1)))
        for i in range(n):
            a=base+i
            b=base+(i+1)%n
            faces.append((a,b,b+n))
            ids.append(slot)
            if r1:
                faces.append((a,b+n,a+n))
                ids.append(slot)
    for (r,y),(q,h),slot in zip(profile,profile[1:],[0,1,2,2,4,0,3,1,2,3,0,2,1,0,1,3,4,2,5,3]):
        sweep(r,y,q,h,48,slot)
    for a in np.arange(8)*np.pi/4:
        x,z=.79*np.sin(a),.79*np.cos(a)
        for r,y,q,h,n,slot in [(.103,1.147,.103,1.16,12,2),(.103,1.16,.083,1.16,12,1),
                    (.084,1.16,.084,1.212,6,2),(.084,1.212,.072,1.225,6,1),
                    (.072,1.225,.042,1.225,6,0),(.042,1.225,.042,1.19,6,3),(.042,1.19,0,1.19,6,3)]:
            sweep(r,y,q,h,n,slot,x,z)
    ms=br.instance_matrices(row['instances']['track'][0]['value'])
    rotation=ms[:,:3,:3].transpose(0,2,1)
    v=(np.array(vs)@rotation+ms[:,None,:3,3]).reshape(-1,3).astype(np.float32)
    norm=unit(np.array(ns)@rotation).reshape(-1,3).astype(np.float32)
    tri=np.array(faces,dtype=np.int32)[None,:,:]+len(vs)*np.arange(len(ms),dtype=np.int32)[:,None,None]
    if not hasattr(lib,'vessel_metals'):lib.vessel_metals={}
    mats=[finish(k,lib.vessel_metals) for k in labels]
    return br.mesh_data(name,v,tri.ravel(),None,norm,mats,np.tile(np.array(ids,np.int32),len(ms)))
