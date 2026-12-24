"""Physical surfaces, animated ink, and keyed source geometry."""
import bpy
import math
import numpy as np
import build_reactor as br
import machinery as kit
from optics import fibre,sleeve
from reactor_materials import WHITE,keys,Nodes,SurfaceLibrary

def ramp(t,a,b):
    p=max(0,min(1,(t-a)/(b-a)))
    return p*p*(3-2*p)

def tape(track,mid):
    mat,p=kit.material('Filament | '+str(mid),(.22,.24,.30),.34,.24)
    g=Nodes(mat.node_tree)
    samples=lambda k: [(f,v['uniforms'][k]) for f,v in br.samples(track)]
    m=g.math
    x,z=g.uv()[:2]
    v=m('FRACT',z)
    f=m('MULTIPLY',v,5.)
    phase=g.scalar('Travel',samples('phase'))
    flow=m('FRACT',m('ADD',m('MULTIPLY_ADD',x,.199,m('MULTIPLY',m('FLOOR',f),.423)),m('MULTIPLY',phase,m('MULTIPLY_ADD',m('FLOOR',z),-.08,-1.))))
    line=g.smooth(m('ABSOLUTE',m('SUBTRACT',m('FRACT',f),.5)),.088,.015)
    glint=m('POWER',m('ABSOLUTE',m('MULTIPLY_ADD',v,2.,-1.)),12.)
    d=m('SUBTRACT',x,g.scalar('Discharge',samples('packet')))
    flash=m('MULTIPLY',g.smooth(d,-2.4,0.),g.smooth(d,.13,0.))
    dash=m('MULTIPLY',g.smooth(flow,.61,.98),g.smooth(flow,1.,.98))
    mix=g.node('MixRGB')
    mix.blend_type='ADD'
    highlights=m('MULTIPLY_ADD',line,m('MULTIPLY_ADD',.72,dash,.044),m('MULTIPLY_ADD',flash,1.7,m('MULTIPLY',glint,.18)))
    g.plug(m('MULTIPLY',highlights,g.scalar('Gain',samples('gain'))),mix.inputs[0])
    keys(mix.inputs[1],'default_value',((f,(*rgb,1.)) for f,rgb in samples('ink')))
    mix.inputs[2].default_value=(1.,.95,.84,1.)
    g.plug(mix.outputs[0],p['Base Color'])
    g.plug(mix.outputs[0],p['Emission Color'])
    g.plug(m('MULTIPLY_ADD',flash,1.4,.86),p['Emission Strength'])
    p['Coat Weight'].default_value=.38
    return mat

def brushed_stock(g,lib,track,stock):
    # The same plane as the physical brush edge, expressed in unscaled paper UV.
    uniforms=track[0]['value']['uniforms']
    def channel(label,index):
        return g.scalar(label,((f,v['uniforms']['brushPlane'][index]) for f,v in br.samples(track)))
    x,y=g.uv()[:2]
    d=g.math('MULTIPLY_ADD',x,channel('Brush | U',0),
             g.math('MULTIPLY_ADD',y,channel('Brush | V',1),channel('Brush | offset',2)))
    down=g.scalar('Key | contact',((f,v['uniforms']['keyDown']) for f,v in br.samples(track)))
    for label,weight in [('pigment',g.smooth(d,-.003,.003)),('proof',down)]:
        mix=g.node('MixRGB','Press | '+label)
        g.plug(weight,mix.inputs[0])
        g.plug(stock,mix.inputs[1])
        g.plug(g.image(lib.texture(uniforms[label])).outputs['Color'],mix.inputs[2])
        stock=mix.outputs[0]
    return stock

def flood(mat,data):
    # In local object space so the liquid travels with the moving die.
    g=Nodes(mat.node_tree)
    p=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs
    xy=g.node('SeparateXYZ')
    g.plug(g.node('TexCoord').outputs['Object'],xy.inputs[0])
    m=g.math
    level=g.scalar('Enamel flow',[(f['frame'],2.55*ramp(f['time'],103.56,104.64)) for f in data['frames'] if 103.4<f['time']<104.83])
    x=m('ADD',xy.outputs[0],.45)
    y=m('SUBTRACT',xy.outputs[2],2.21)
    angle=m('ARCTAN2',y,x)
    l=m('SQRT',m('ADD',m('MULTIPLY',m('MULTIPLY',x,x),.87**2),m('MULTIPLY',m('MULTIPLY',y,y),1.07**2)))
    dist=m('SUBTRACT',m('SUBTRACT',level,l),m('MULTIPLY',.08,m('SINE',m('MULTIPLY_ADD',3.,angle,level))))
    dist=m('SUBTRACT',dist,m('MULTIPLY',.045,m('SINE',m('MULTIPLY_ADD',7.,angle,m('MULTIPLY',-2.,level)))))
    g.plug(m('GREATER_THAN',dist,0.),p['Alpha'])
    p['Emission Color'].default_value=(.23,.67,1.,1.)
    g.plug(m('MAXIMUM',0.,m('MULTIPLY_ADD',-20.,dist,1.8)),p['Emission Strength'])

class Library(kit.Library):
    def funnel(self,nodes,shader,u,samples):
        from vortex import shade
        shade(nodes,shader,samples)

    def surface(self,mid,tint=WHITE):
        r=self.capture['materials'][str(mid)]
        shot=self.capture['shot']
        raw=r['track'][0]['value']
        u=raw.get('uniforms',{})
        key=('finish',mid,tuple(tint))
        if key in self.cache:return self.cache[key]
        brush='brushPlane' in u
        mapped=r.get('alphaTest') or shot in ('hall','city','feed','inspection','reactor','tower')
        if brush or (r.get('map') and (r['type']=='MeshStandardMaterial' or (r['type']!='ShaderMaterial' and mapped))):
            rgb=np.array(tint)*raw.get('color',WHITE)
            standard=r['type']=='MeshStandardMaterial'
            mat,p=kit.material('Pigment | '+str(mid),rgb,r.get('metalness',.23),r.get('roughness',.345))
            g=Nodes(mat.node_tree)
            im=g.image(self.texture(u['stock'] if brush else r['map']))
            im.location=(-720,120)
            pixels=im.outputs['Color']
            if raw.get('uv') and raw['uv']!=[1,1,0,0]:
                mv=g.node('Mapping')
                mv.location=(-1000,100)
                g.plug(g.node('TexCoord').outputs['UV'],mv.inputs['Vector'])
                keys(mv.inputs['Location'],'default_value',((f,(*v['uv'][2:],0.)) for f,v in br.samples(r['track'])))
                mv.inputs['Scale'].default_value=(*raw['uv'][:2],1.)
                g.plug(mv.outputs[0],im.inputs['Vector'])
                p['Coat Weight'].default_value=.38
            if brush:
                pixels=brushed_stock(g,self,r['track'],pixels)
            for tex in sorted({kf['value'].get('map') for kf in r['track']} - {None,r['map']}):
                # Three states of the print on its way through the two dies.
                layer=g.node('MixRGB')
                g.plug(pixels,layer.inputs[1])
                g.plug(g.image(self.texture(tex)).outputs['Color'],layer.inputs[2])
                keys(layer.inputs[0],'default_value',((f,float(v['map']==tex)) for f,v in br.samples(r['track'])))
                pixels=layer.outputs[0]
            mix=g.node('MixRGB')
            mix.blend_type='MULTIPLY'
            mix.location=(-450,200)
            mix.inputs[0].default_value=1.
            g.plug(pixels,mix.inputs[1])
            keys(mix.inputs[2],'default_value',((f,(*(np.array(tint)*v.get('color',WHITE)),1.)) for f,v in br.samples(r['track'])))
            g.plug(mix.outputs[0],p['Base Color'])
            if standard:
                p['Coat Weight'].default_value=.21
            else:
                if shot=='inspection' and not raw.get('uv',[1,1])[1]>1.:
                    p['Roughness'].default_value=.55
                    p['Metallic'].default_value=.032
                    p['Specular IOR Level'].default_value=.23
                g.plug(mix.outputs[0],p['Emission Color'])
                p['Emission Strength'].default_value=.76 if r['alphaTest'] else .32 if shot in ('feed','inspection') else .135
            if r.get('alphaTest'):
                g.plug(g.math('GREATER_THAN',im.outputs['Alpha'],r['alphaTest']),p['Alpha'])
        elif 'dye' in u and 'flutter' not in u:
            mat,p=kit.material('Transport | '+str(mid),u['dye'])
            power=sleeve(mat,fibre(u['dye'],self.fx),u['dye'])
            keys(power,'default_value',((f,(.7 if u.get('riser') else 1.65)+1.3*v['uniforms']['pulse']) for f,v in br.samples(r['track'])))
        elif 'dyes' in u:
            mat=SurfaceLibrary.surface(self,mid,tint)
        elif 'ink' in u:
            mat=tape(r['track'],mid)
        elif r['type']=='ShaderMaterial' and shot not in ('compute','forge'):
            mat,p=kit.material('Receiver | '+str(mid),(.07,.12,.17),.68,.21)
        else:
            mat=super().surface(mid,tint)
        self.cache[key]=mat
        return mat

def part(row,name,lib,cache,dest):
    data=lib.capture
    geo=data['geometry'][str(row['geometry'])]
    mid=row['materials'][0]
    raw=data['materials'][str(mid)]
    u=raw['track'][0]['value'].get('uniforms',{})
    if data['shot']=='arena' and row['type'] in ('LineSegments','Points'):
        import arena_lines
        if row['type']=='LineSegments' and not raw['transparent']:
            return arena_lines.lattice(row,lib)
        if row['type']=='Points' and raw['type']=='PointsMaterial':
            return arena_lines.sky(row,lib)
    if row['type'] in ('Points','LineSegments') or 'tint' in u or 'time' in u and 'level' in u or data['shot']=='inspection' and (raw['transparent'] or 'sweep' in u):
        return None
    if 'inks' in u and data['shot']=='arena':
        import stellar
        return stellar.strand(row,name,lib)
    if data['shot']=='arena' and geo.get('color'):
        import alloys
        if name=='Recessed inspection ports':return alloys.ports(row,name,lib)
        if name.startswith(alloys.BATCHES):return alloys.body(row,name,lib)
    if raw.get('vertexColors') and geo.get('color') and 'instances' not in row and (data['shot'] in ('arena','city') or 'acropolis' in row['source']):
        import stellar
        return stellar.metal(row,name,lib)
    if 'dyes' in u:
        return br.single_mesh(name,geo,[lib.surface(mid)])
    if 'instances' in row:
        states=row['instances']['track']
        if len(states)>1:
            import dynamic
            return dynamic.instances(row,name,lib,dest)
        v=states[0]['value']
        matrices=br.instance_matrices(v)
        if not len(matrices):return None
        if np.min(abs(np.linalg.det(matrices[:,:3,:3])))<1.e-22:
            import base64
            m=matrices.copy()
            m[abs(np.linalg.det(m[:,:3,:3]))<1.e-22,:3,:3]=np.eye(3)*1.e-7
            v['matrices']=base64.b64encode(m.transpose(0,2,1).copy().tobytes()).decode('ascii')
    mesh=kit.build_mesh(row,name,lib,cache)
    if data['shot']=='forge' and 'forge/emblem' in row['source'] and geo['type']=='ExtrudeGeometry':
        mat=mesh.materials[0].copy()
        mesh.materials[0]=mat
        flood(mat,data)
    return mesh

def keyed_poses(obj,poses):
    # The first/last samples are held poses. Fading the final sample to zero
    # returns the mesh to Basis (straight stock in the forging station).
    obj.shape_key_add(name='Basis',from_mix=False)
    for index,(frame,positions) in enumerate(poses):
        key=obj.shape_key_add(name=f'Sample {frame:g}',from_mix=False)
        key.data.foreach_set('co',(positions @ br.AXIS_MATRIX.T).ravel())
        weights=[(frame,1.)]
        if index:weights.insert(0,(poses[index-1][0],0.))
        if index+1<len(poses):weights.append((poses[index+1][0],0.))
        keys(key,'value',weights)

def animate(row,obj,lib,dest):
    data=lib.capture
    geo=data['geometry'][str(row['geometry'])]
    mid=row['materials'][0]
    track=data['materials'][str(mid)]['track']
    u=track[0]['value'].get('uniforms',{})
    if 'letters' in u:
        kit.display(obj,row,lib)
    if 'inks' in u and data['shot']=='arena':
        import stellar
        stellar.wave(obj,row,lib)
    if 'instances' in row and len(row['instances']['track'])>1:
        import dynamic
        dynamic.bake(obj,row,lib,dest)
    if obj.type!='MESH':return
    if 'dye' in u and u.get('riser'):
        br.riser_pulse(obj,geo,track,dest)
    if obj.data.shape_keys:return
    if 'dyes' in u:
        uv=br.floats(geo['uv'],2)
        keyed_poses(obj,[(f,br.funnel_shape(uv,v['uniforms'])) for f,v in br.samples(track)])
    elif geo['type']=='TubeGeometry' and len(geo['ranges'])>1:
        points=br.floats(geo['positions'][0]['value'],3).reshape(-1,11,3)
        poses=[]
        for f,(_,count) in br.samples(geo['ranges']):
            i=count//60
            p=points.copy()
            p[i+1:]=points[i]
            poses.append((f,p.reshape(-1,3)))
        keyed_poses(obj,poses)
    elif len(geo['positions'])>1:
        keyed_poses(obj,[(f,br.floats(v,3)) for f,v in br.samples(geo['positions'])])

def press_finish(lib):
    # Machined rods, powder coated castings, porcelain dies and tooth on the stock.
    # Retain the image sequence, including both registration passes.
    for key,mat in lib.cache.items():
        if key[0]!='finish' or not mat or not mat.use_nodes:continue
        row=lib.capture['materials'][str(key[1])]
        if row['type']!='MeshStandardMaterial' and not row.get('map'):continue
        tr=mat.node_tree
        bs=next((n for n in tr.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not bs or mat.get('Press finish'):continue
        p=bs.inputs
        r,g,b=row['track'][0]['value'].get('color',WHITE)
        paper=bool(row.get('map'))
        brushed=not paper and b>r and b>.27
        if paper: rough,metal,coat=.69,.0,.018
        elif brushed: rough,metal,coat=.265,.87,.14
        elif r>.5: rough,metal,coat=.34,.09,.29
        elif b<.022: rough,metal,coat=.54,.24,.05
        else: rough,metal,coat=.4,.65,.18
        mat['Press finish']=True
        for k,v in [('Metallic',metal),('Coat Weight',coat),('Coat Roughness',rough*.62)]:
            p[k].default_value=v
        def add(kind,x,y):
            n=tr.nodes.new('ShaderNode'+kind)
            n.location=(x,y)
            return n
        xyz=add('TexCoord',-1280,-610)
        scale=add('VectorMath',-1050,-610)
        scale.operation='MULTIPLY'
        scale.inputs[1].default_value=(2,2,54) if brushed else (1,1,1)
        tr.links.new(xyz.outputs['Generated'],scale.inputs[0])
        grain=add('TexNoise',-815,-610)
        grain.inputs['Scale'].default_value=282 if paper else 42 if brushed else 86
        grain.inputs['Detail'].default_value=2.4
        tr.links.new(scale.outputs[0],grain.inputs[0])
        rg=add('MapRange',-550,-585)
        rg.inputs[3].default_value=rough-.16
        rg.inputs[4].default_value=rough+.16
        tr.links.new(grain.outputs['Fac'],rg.inputs[0])
        tr.links.new(rg.outputs[0],p['Roughness'])
        bump=add('Bump',-295,-626)
        bump.inputs['Strength'].default_value=.13 if brushed else .21
        bump.inputs['Distance'].default_value=.003 if paper else .007
        tr.links.new(grain.outputs['Fac'],bump.inputs['Height'])
        tr.links.new(bump.outputs[0],p['Normal'])

def finish(s,lib,objects):
    if s['Shot'] in ('feed','inspection'):press_finish(lib)
    # Keep the small light sources below the main lights.
    for mat in bpy.data.materials:
        if mat.users and mat.use_nodes and mat.name.startswith('Emitter'):
            node=next((x for x in mat.node_tree.nodes if x.type=='EMISSION'),None)
            if node and not mat.node_tree.animation_data:
                node.inputs['Strength'].default_value*=.48
