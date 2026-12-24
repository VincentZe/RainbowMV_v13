"""One native modifier samples the indexed Three.js transforms of each draw call.
The hidden point cloud stores one transform per instance per frame, never one
per triangle. The three basis vectors retain all scale, tilt and shear.
"""
import numpy as np
import bpy
import build_reactor as br
import machinery as kit

def nitems(row):
    return max(v['value']['count'] for v in row['instances']['track'])

def instances(row,name,lib,dest):
    geo=lib.capture['geometry'][str(row['geometry'])]
    src=lib.capture['materials'][str(row['materials'][0])]
    pos,ind,uv,normal=br.geometry(geo)
    n=nitems(row)
    mat,p=kit.material('Indexed | '+name,(.18,.21,.24),.61,.31)
    attr=mat.node_tree.nodes.new('ShaderNodeAttribute')
    attr.attribute_name='Ink'
    attr.location=(-460,40)
    panel=src.get('vertexColors') and geo.get('color')
    if panel:
        attr.attribute_name='Machined'
        p['Metallic'].default_value=.71
        p['Roughness'].default_value=.335
    mat.node_tree.links.new(attr.outputs['Color'],p['Base Color'])
    if name.startswith('Sight glass') and lib.capture['shot']=='arena':
        p['Metallic'].default_value=.16
        p['Coat Weight'].default_value=.72
        p['Coat Roughness'].default_value=.09
        p['Roughness'].default_value=.145
        p['Emission Strength'].default_value=0
    elif src['type']=='MeshBasicMaterial' and not panel:
        mat.node_tree.links.new(attr.outputs['Color'],p['Emission Color'])
        p['Emission Strength'].default_value={'arena':.94,'reactor':.84 if n==569 else 1.44,'tower':1.49,'inspection':.71}[lib.capture['shot']]
        if lib.capture['shot']=='reactor' and n==569:
            p['Metallic'].default_value=.20
            p['Coat Weight'].default_value=.31
    elif not panel:
        p['Coat Weight'].default_value=.14
        p['Metallic'].default_value=.58
    triangles=ind[None,:]+len(pos)*np.arange(n,dtype=np.int32)[:,None]
    mesh=br.mesh_data(name,np.tile(pos,(n,1)),triangles.ravel(),None if uv is None else np.tile(uv,(n,1)),None,[mat])
    ids=mesh.attributes.new('Part','INT','POINT')
    ids.data.foreach_set('value',np.repeat(np.arange(n,dtype=np.int32),len(pos)))
    if panel:
        col=br.floats(geo['color'],geo['colorSize'])[:,:3]
        mesh.attributes.new('Machined','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.tile(col,(n,1)).ravel())
    return mesh

def table(row,lib):
    track=row['instances']['track']
    n=nitems(row)
    a=track[0]['start']
    b=track[-1]['end']
    mats=np.zeros((b-a+1,n,3,4),np.float32)
    tint=np.zeros((b-a+1,n,3),np.float32)
    base=lib.capture['materials'][str(row['materials'][0])]['track'][0]['value']['color']
    for i,event in enumerate(track):
        v=event['value']
        first=event['start']-a
        last=track[i+1]['start']-a if i+1<len(track) else b-a+1
        count=v['count']
        mat=br.instance_matrices(v)
        mats[first:last,:count,:,:3]=br.AXIS_MATRIX @ mat[:,:3,:3] @ br.AXIS_MATRIX.T
        mats[first:last,:count,:,3]=mat[:,:3,3] @ br.AXIS_MATRIX.T
        tint[first:last,:count]=np.array(base)*(br.floats(v['colors'],3) if v.get('colors') else 1.)
    return a,b,mats.reshape(-1,3,4),tint.reshape(-1,3)

def modifier():
    name='GN_Index_Transforms_v01'
    existing=bpy.data.node_groups.get(name)
    if existing:return existing
    g=bpy.data.node_groups.new(name,'GeometryNodeTree')
    for k,tip in [('Geometry','Geometry'),('Cache','Object'),('First','Int'),('Count','Int'),('Rows','Int')]:
        g.interface.new_socket(name=k,in_out='INPUT',socket_type='NodeSocket'+tip)
    g.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    def make(kind,x,y,**options):
        node=g.nodes.new(kind)
        node.location=(x,y)
        for key,v in options.items(): setattr(node,key,v)
        return node
    def plug(node,**sockets):
        for key,source in sockets.items():
            target=node.inputs[int(key) if key.isdigit() else key]
            if isinstance(source,bpy.types.NodeSocket):g.links.new(source,target)
            else:target.default_value=source
        return node.outputs[0]
    def calc(op,x,y,*args):
        return plug(make('ShaderNodeMath',x,y,operation=op),**{str(i):v for i,v in enumerate(args)})
    def attr(k,x,y,tp='FLOAT_VECTOR'):
        return plug(make('GeometryNodeInputNamedAttribute',x,y,data_type=tp),Name=k)
    inp=make('NodeGroupInput',-1750,460).outputs
    src=make('GeometryNodeObjectInfo',-900,870,transform_space='ORIGINAL')
    g.links.new(inp['Cache'],src.inputs['Object'])
    f=make('GeometryNodeInputSceneTime',-1750,195).outputs['Frame']
    # Cycles requests fractional frames at both ends of the shutter. Snap
    # the time, never the product of time and row width (it changes IDs).
    frame=calc('ROUND',-1440,-180,calc('SUBTRACT',-1540,190,f,inp['First']))
    frame=calc('MAXIMUM',-1350,190,frame,0.)
    frame=calc('MINIMUM',-1150,190,frame,inp['Rows'])
    part=attr('Part',-1150,-60,'INT')
    idx=calc('MULTIPLY_ADD',-960,160,frame,inp['Count'],part)
    def sample(source,y):
        node=make('GeometryNodeSampleIndex',-420,y,data_type='FLOAT_VECTOR',domain='POINT',clamp=True)
        return plug(node,Geometry=src.outputs['Geometry'],Value=source,Index=idx)
    xyz=plug(make('ShaderNodeSeparateXYZ',-810,-320),Vector=make('GeometryNodeInputPosition',-1010,-330).outputs[0]).node.outputs
    result=sample(make('GeometryNodeInputPosition',-670,910).outputs[0],910)
    for i in range(3):
        y=650-265*i
        col=sample(attr('Axis'+str(i),-640,y),y)
        term=plug(make('ShaderNodeVectorMath',-200,y,operation='SCALE'),Vector=col,Scale=xyz[i])
        result=plug(make('ShaderNodeVectorMath',15+i*210,y+120,operation='ADD'),**{'0':result,'1':term})
    flux=sample(attr('Dye',-640,-152),-152)
    positioned=plug(make('GeometryNodeSetPosition',680,570),Geometry=inp['Geometry'],Position=result)
    stored=plug(make('GeometryNodeStoreNamedAttribute',900,570,data_type='FLOAT_VECTOR',domain='POINT'),Geometry=positioned,Name='Ink',Value=flux)
    g.links.new(stored,make('NodeGroupOutput',1120,560).inputs['Geometry'])
    return g

def bake(obj,row,lib,dest):
    a,b,m,c=table(row,lib)
    attach(obj,dest,a,b,m,c,nitems(row))

def attach(obj,dest,a,b,m,c,count):
    mesh=bpy.data.meshes.new('Keys | '+obj.name)
    mesh.vertices.add(len(m))
    mesh.vertices.foreach_set('co',m[:,:,3].copy().ravel())
    for key,vec in [(f'Axis{i}',m[:,:,i]) for i in range(3)]+[('Dye',c)]:
        mesh.attributes.new(key,'FLOAT_VECTOR','POINT').data.foreach_set('vector',vec.copy().ravel())
    source=bpy.data.objects.new(mesh.name,mesh)
    dest.objects.link(source)
    source.hide_render=source.hide_viewport=True
    source.hide_select=True
    mod=obj.modifiers.new('Timed transforms','NODES')
    g=modifier()
    mod.node_group=g
    for k,v in [('Cache',source),('First',a),('Count',count),('Rows',b-a)]:
        identifier=g.interface.items_tree[k].identifier
        if hasattr(mod,'properties'):
            mod.properties.inputs[identifier]['value']=v
        else:mod[identifier]=v
    obj.update_tag()
    obj['Active instances']=count
    obj['Cache first']=a
    obj['Cache last']=b
