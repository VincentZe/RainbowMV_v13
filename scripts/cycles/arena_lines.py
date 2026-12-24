"""Permanent arena rigging and distant stars in the Cycles camera pass."""
import numpy as np
import build_reactor as br
from machinery import material
from alloys import unit

def coating(name,mesh,rgb,power):
    # The small emissive component describes reflected light on the rim.
    # Keep the fine wires out of the sampling tree for the main lighting.
    mat,p=material('Arena | '+name,(.37,.42,.5),.67,.245)
    tree=mat.node_tree
    color=tree.nodes.new('ShaderNodeAttribute')
    color.attribute_name='Tint'
    color.location=(-695,285)
    tree.links.new(color.outputs['Color'],p['Base Color'])
    tree.links.new(color.outputs['Color'],p['Emission Color'])
    light=tree.nodes.new('ShaderNodeLightPath')
    light.location=(-770,-32)
    fade=tree.nodes.new('ShaderNodeMath')
    fade.operation='MULTIPLY_ADD'
    fade.location=(-460,-40)
    tree.links.new(light.outputs['Is Camera Ray'],fade.inputs[0])
    fade.inputs[1].default_value=power
    fade.inputs[2].default_value=.064
    tree.links.new(fade.outputs[0],p['Emission Strength'])
    if hasattr(mat.cycles,'emission_sampling'):mat.cycles.emission_sampling='NONE'
    mesh.materials.append(mat)
    mesh.attributes.new('Tint','FLOAT_VECTOR','POINT').data.foreach_set('vector',rgb.astype(np.float32).ravel())
    return mesh

def lattice(row,lib):
    d=lib.capture
    g=d['geometry'][str(row['geometry'])]
    source=d['materials'][str(row['materials'][0])]
    assert len(g['positions'])==1
    xyz,_,_,_=br.geometry(g)
    pairs=xyz.reshape(-1,2,3)
    count=len(pairs)
    u=unit(pairs[:,1]-pairs[:,0])
    axes=np.eye(3)[np.argmin(abs(u),axis=1)]
    v=unit(np.cross(u,axes))
    w=np.cross(u,v)
    if 'passage' in row['source']:
        label='Arcade | receding cables'
        # Long sightlines through three rings of colonnades. The three
        # depths retain the exact captured vertical and lateral offsets.
        rgb=br.floats(g['color'],g['colorSize'])[::2,:3]
        r=np.where(abs(u[:,1])>.53,.013,.016)
        power=.61
    else:
        roof='galleries' in row['source']
        label='Velarium | stays' if roof else 'Corona | engravings'
        r=np.full(count,.0135 if roof else .024)
        rgb=np.tile(source['track'][0]['value']['color'],(count,1))
        power=.58 if roof else 1.02
    n=8
    phase=np.arange(n)[:,None]*np.pi*2/n
    normals=np.cos(phase)*v[:,None,:]+np.sin(phase)*w[:,None,:]
    rings=pairs[:,:,None,:]+r[:,None,None,None]*normals[:,None,:,:]
    normals=normals.repeat(2,axis=0).reshape(-1,3)
    j=np.arange(n,dtype=np.int32)
    k=(j+1)%n
    face=np.stack([j,k,k+n,j,k+n,j+n],axis=1)
    indices=face+np.arange(count,dtype=np.int32)[:,None,None]*(2*n)
    mesh=br.mesh_data(label,rings.reshape(-1,3).astype(np.float32),indices.ravel(),None,normals,[])
    mesh['Captured line segments']=count
    return coating(label,mesh,rgb.repeat(2*n,axis=0),power)

def sky(row,lib):
    g=lib.capture['geometry'][str(row['geometry'])]
    v,_,_,_=br.geometry(g)
    # The sky is at finite depth so the architecture naturally masks it.
    shape=np.vstack([np.eye(3),-np.eye(3)])
    n=len(v)
    size=.041+.037*(np.arange(n)*.61803399%1)**3
    points=v[:,None,:]+size[:,None,None]*shape
    faces=np.array([[0,1,2],[1,3,2],[3,4,2],[4,0,2],[1,0,5],[3,1,5],[4,3,5],[0,4,5]],np.int32)
    indices=faces+6*np.arange(n,dtype=np.int32)[:,None,None]
    mesh=br.mesh_data('Occulted stars',points.reshape(-1,3).astype(np.float32),indices.ravel(),None,None,[])
    return coating('Star field',mesh,np.tile((.95,.89,.761),(n*6,1)),1.04)
