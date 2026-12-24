"""Camera response for the port flyby and the six Cycles feed lights."""
import math
from pathlib import Path

import bpy
import numpy as np

import reservoir_beams as beams


def flow_map():
    """Pack the periodic spectral ribbon. Each streak has its own length and phase."""
    w,h=320,768
    rng=np.random.default_rng(6162)
    x=(np.arange(w)+.5)*2/w-1
    v=(np.arange(h)[:,None]+.5)/h
    p=np.ones((h,w,4),np.float32)
    r=abs(x)
    core=np.exp(-r*r*5.2)
    p[:,:,0]=.74+.14*core
    p[:,:,1]=.007*core
    p[:,:,2]=.095-.04*core
    for count,rad,amplitude,length in [(13,.105,.29,.34),(35,.021,.64,.16),(28,.011,5.5,.094)]:
        for _ in range(count):
            center=rng.uniform(-.97,.97)
            width=rad*rng.uniform(.54,1.45)
            # Short leading edge and a brushed-out tail, wrapped along the beam.
            d=(v-rng.random()+.5)%1-.5
            life=length*rng.uniform(.4,1.6)
            run=np.exp(-(d/np.where(d>0,life*.24,life))**2)
            fiber=np.exp(-((x-center)/width)**2)
            value=(.038+run)*fiber*amplitude*rng.uniform(.38,1.45)
            p[:,:,0]+=value
            if rad<.015:p[:,:,1]+=value*rng.uniform(.04,.24)
    # Narrow filament surrounded by a coloured penumbra.
    for k,center in enumerate([-.54,.22]):
        power=(.48+.52*np.sin(math.tau*(v*(k+1)+.42*k)))**4
        p[:,:,0]+=(.66+3.6*power)*np.exp(-((x-center)/.019)**2)
        p[:,:,1]+=(.045+.58*power)*np.exp(-((x-center)/.015)**2)
    img=bpy.data.images.new('RF | travelling filaments',width=w,height=h,
                            float_buffer=True,is_data=True)
    img.pixels.foreach_set(p.ravel())
    img.update()
    img.pack()
    return img


def optics(m,i,img,offset):
    tree=m.node_tree
    links=tree.links
    out=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    source=out.inputs['Surface'].links[0].from_socket
    out.location=(2110,120)
    def node(kind,x,y,**props):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=(x,y)
        for k,val in props.items():setattr(n,k,val)
        return n
    def wire(n,*args):
        for socket,arg in zip(n.inputs,args):
            if isinstance(arg,bpy.types.NodeSocket):links.new(arg,socket)
            elif arg is not None:socket.default_value=arg
        return n.outputs[0]
    # Signed distance across the viewed chord in the local cross-section.
    # The auxiliary coordinates follow the animated shoulder shape keys.
    geo=node('NewGeometry',-1360,1270)
    local=wire(node('VectorTransform',-1150,1280,vector_type='VECTOR',
                    convert_from='WORLD',convert_to='OBJECT'),geo.outputs['Incoming'])
    tangent=wire(node('VectorMath',-940,1290,operation='CROSS_PRODUCT'),local,(0,0,1))
    side=wire(node('VectorMath',-750,1290,operation='NORMALIZE'),tangent)
    attr=node('Attribute',-740,1100,attribute_name='Flow section')
    dist=node('VectorMath',-530,1290,operation='DOT_PRODUCT')
    wire(dist,side,attr.outputs['Vector'])
    u=wire(node('Math',-320,1260,operation='MULTIPLY_ADD'),dist.outputs['Value'],.495,.5)
    coords=node('TexCoord',-730,810)
    along=node('SeparateXYZ',-510,810)
    wire(along,coords.outputs['Object'])
    travel=node('Math',-300,830,operation='ADD',label='Feed to focus / focus to outlet')
    v=wire(travel,along.outputs['Z'])
    for f in (3939,4500):
        travel.inputs[1].default_value=(i*.273-(f-3945)*(.047+i*.00081))
        travel.inputs[1].keyframe_insert('default_value',frame=f-offset)
    beams.linear(tree)
    uv=wire(node('CombineXYZ',-80,1060),u,v)
    lookup=node('TexImage',125,1090,image=img,extension='REPEAT')
    rgb=node('SeparateXYZ',430,1060,label='Colour / glints / transmission')
    wire(rgb,wire(lookup,uv))
    hues=[(1,.005,.017),(1,.117,.003),(1,.64,.009),(.002,.77,.32),(.003,.165,1),(.375,.019,1)]
    spectrum=node('VectorMath',660,1210,operation='SCALE')
    spectrum.inputs[0].default_value=hues[i]
    links.new(rgb.outputs['X'],spectrum.inputs['Scale'])
    lit=wire(node('VectorMath',890,1230,operation='ADD'),spectrum.outputs[0],rgb.outputs['Y'])
    emission=wire(node('Emission',1100,1230),lit)
    veil=wire(node('BsdfTransparent',1100,960),rgb.outputs['Z'])
    forward=wire(node('AddShader',1320,1140),emission,veil)
    clear=node('BsdfTransparent',1320,850)
    face=wire(node('MixShader',1530,1020),geo.outputs['Backfacing'],forward,clear.outputs[0])
    path=node('LightPath',1480,510)
    # Only the lens sees the filaments. The physical lamps and all bounces
    # (including metal reflections and volumes) keep their previous energy.
    mix=wire(node('MixShader',1850,360,label='Light transport / camera'),
             path.outputs['Is Camera Ray'],source,face)
    links.new(mix,out.inputs['Surface'])


def arc_material():
    m,add,link,out=beams.material('RF | discharge')
    m.cycles.emission_sampling='NONE'
    color=add('Attribute',-390,90)
    color.attribute_name='Radiance'
    em=add('Emission',130,60)
    link(color.outputs['Color'],em.inputs['Color'])
    air=add('BsdfTransparent',110,-110)
    combine=add('AddShader',320,0)
    link(em.outputs[0],combine.inputs[0])
    link(air.outputs[0],combine.inputs[1])
    out.location=(540,60)
    link(combine.outputs[0],out.inputs['Surface'])
    return m


def arc_mesh(cache,frame,mat,lamps,offset):
    with np.load(cache/f'{frame:05d}.npz') as data:
        p=data['P'][:,[0,2,1]].copy()
        p[:,1]*=-1
        line=data['line']
        width=data['width']
        power=data['power']
        hue=data['Cd']
        channel=data['kind']
        cam=data['camera'][:,[0,2,1]].copy()
        cam[:,1]*=-1
        focal=540/math.tan(math.radians(float(data['fov']))*.5)
        # Place a small flash just above the surface at each returning leader.
        hit=data['contact']
        peaks=np.flatnonzero(hit & (~np.roll(hit,1) | (line!=np.roll(line,1))))
        source=data['source']
        # A flash on the wall shouldn't steal the light from the sleeve.
        # Keep the two contact zones independent for each colour.
        wall=np.linalg.norm(p[:,:2],axis=1)>25.
        glints=[]
        for i,lamp in enumerate(lamps):
            choices=peaks[(source[peaks]==i%6) & (wall[peaks]==(i>=6))]
            lamp.data.energy=0
            if len(choices):
                j=choices[power[choices,0].argmax()]
                delta=p[j-1]-p[j]
                lamp.location=p[j]+delta*min(.83,.37/max(np.linalg.norm(delta),.001))
                lamp.data.energy=(21. if i>=6 else 10.)*min(4.,float(power[j,0])**1.4)
                glints.append((j,.72 if i>=6 else .47))
                lamp.keyframe_insert(data_path='location',frame=frame-offset)
            lamp.data.keyframe_insert(data_path='energy',frame=frame-offset)
    # Stroke the Houdini paths at their actual depth. A narrow ice-white
    # core, two coloured shoulders and a transparent fringe share the folds.
    edges=np.flatnonzero(np.diff(line)==0)
    right,up,back,eye=cam
    def unit(v):
        return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-7)
    depth=(eye-p)@back
    pixel=np.maximum(depth,.5)/focal
    # Limit the core in pixels when the camera brushes a filament.
    fine=np.isin(channel,[1,4,5])
    width=np.minimum(width,pixel[:,None]*np.where(channel[:,None]==0,5.8,2.5))
    # Keep subpixel shoulders visible through denoising without making the
    # hairline ends as bright as a broad channel.
    footprint=width[:,0]/pixel
    power[fine,0]*=np.clip(footprint[fine]/.76,.38,1.)**.55
    width[fine,0]=np.maximum(width[fine,0],.76*pixel[fine])
    dirs=unit(np.cross(p[edges+1]-p[edges],eye-p[edges]))
    normal=np.zeros_like(p)
    normal[edges]+=dirs
    normal[edges+1]+=dirs
    normal=unit(normal)
    miter=np.ones(len(p))
    miter[edges]=np.clip(np.sum(normal[edges]*dirs,axis=1),.58,1.)
    widths=np.array([-7.,-2.75,-1.16,-.64,-.44,-.29,.29,.44,.64,1.16,2.75,7.])
    n=len(widths)
    # A hot shoulder and a cooler corona, both adjacent to the tank colour.
    # The radial shift follows the charge of each knot, including branches.
    inner=np.array([[1,.12,.009],[1,.37,.012],[1,.85,.21],[.12,1,.25],
                    [.018,.48,1],[.22,.13,1]])[source]
    outer=np.array([[1,.003,.105],[1,.049,.011],[1,.32,.01],[.004,.8,.59],
                    [.084,.06,1],[.64,.01,.92]])[source]
    heat=np.clip(power/2.6,0.,1.)
    hot=hue+(inner-hue)*(.46+.54*heat)
    cold=hue+(outer-hue)*(.92-.27*heat)
    white=np.take([1.,.68,.64,.67,.49,.39,.55],channel)[:,None]
    half=np.stack([0*hue,.077*cold,.43*(.48*cold+.52*hue),
                   1.03*hue,1.47*hot+.41*white,1.85*hot+4.22*white],axis=1)
    profile=np.concatenate([half,half[:,::-1]],axis=1)*power[:,None,:]
    strip=p[:,None,:]+(normal*width/miter[:,None])[:,None,:]*widths[None,:,None]
    indices=edges[:,None]*n+np.arange(n-1)
    strips=np.stack([indices,indices+1,indices+n+1,indices+n],axis=2)
    verts=[strip.reshape(-1,3)]
    colors=[profile.reshape(-1,3)]
    faces=[strips.reshape(-1,4)]
    # Glints on the six high-voltage terminals and the brightest metal
    # contacts. Small four-point bursts sit on the surface, not on the lens.
    roots=np.flatnonzero((channel==0) & np.r_[True,np.diff(line)!=0])
    anchors=[(j,1.) for j in roots]
    anchors.extend(glints)
    index=len(verts[0])
    for j,scale in anchors:
        strength=float(power[j,0])
        if strength<.12 or depth[j]<.1:continue
        size=min(1.08,68*pixel[j])*scale*min(1.,strength**.55)
        origin=p[j]+unit(eye-p[j])*.032
        hot=hue[j]*2.+2.7
        # Radial light bloom with a white centre.
        a=np.arange(24)*math.tau/24
        rad=np.array([.001,.11,.32,.68,1.46])
        rays=right*np.cos(a[:,None])+up*np.sin(a[:,None])
        verts.append((origin+size*rad[:,None,None]*rays[None,:,:]).reshape(-1,3))
        col=np.array([hot*1.7,hue[j]*2.5+.54,hue[j]*.63,hue[j]*.14,hue[j]*0])
        colors.append(np.repeat(col*strength,24,axis=0))
        row=index+np.arange(96).reshape(4,24)
        adj=np.roll(row,-1,axis=1)
        faces.append(np.stack([row,adj,adj+24,row+24],axis=2).reshape(-1,4))
        index+=120
        for k in range(4):
            angle=k*math.pi/4+.11
            axis=right*math.cos(angle)+up*math.sin(angle)
            cross=up*math.cos(angle)-right*math.sin(angle)
            ray=size*[1.39,.38,.91,.38][k]*axis
            short=size*.054*cross
            verts.append(origin+np.array([ray,short,-ray,-short]))
            colors.append(strength*np.array([hot*.12,hot*2.,hot*.12,hot*2.]))
            faces.append(np.arange(index,index+4).reshape(1,4))
            index+=4
    mesh=bpy.data.meshes.new(f'SOP | {frame:05d}')
    mesh.from_pydata(np.vstack(verts).tolist(),[],np.vstack(faces).tolist())
    mesh.materials.append(mat)
    attr=mesh.attributes.new('Radiance','FLOAT_VECTOR','POINT')
    attr.data.foreach_set('vector',np.vstack(colors).astype('f').ravel())
    mesh.update()
    return mesh


def install(scene,frames=range(3941,4050)):
    assert not scene.get('Beam camera optics')
    offset=scene['Global first']-1
    scene.cycles.transparent_max_bounces=max(24,scene.cycles.transparent_max_bounces)
    img=flow_map()
    for k,name in enumerate(beams.NAMES):
        obj=scene.objects[name]
        mesh=obj.data
        if k<6:
            obj.visible_camera=False
            obj.display_type='WIRE'
            continue
        attr=mesh.attributes.new('Flow section','FLOAT_VECTOR','POINT')
        for j,elem in enumerate(attr.data):
            a=math.tau*(j%beams.SIDES)/beams.SIDES
            elem.vector=(math.cos(a),math.sin(a),0)
        optics(obj.active_material,k-6,img,offset)
    archived=bpy.data.collections.new('FX | old particle feeds (off)')
    scene.collection.children.link(archived)
    archived.hide_render=archived.hide_viewport=True
    feeds=bpy.data.collections['FX | six feeds']
    for obj in list(feeds.objects):
        if obj.type=='CURVE':
            archived.objects.link(obj)
            feeds.objects.unlink(obj)
    cache=Path(__file__).resolve().parents[2]/'out/cycles/houdini/cache/discharge'
    bolts=bpy.data.collections.new('FX | Houdini discharges')
    scene.collection.children.link(bolts)
    lamps=[]
    for i,color in enumerate(beams.colors*2):
        light=bpy.data.lights.new(('Wall' if i>=6 else 'Contact')+' | %02d'%(i%6+1),'POINT')
        light.color=color
        light.shadow_soft_size=.22 if i>=6 else .125
        light.energy=0.
        light.keyframe_insert(data_path='energy',frame=3940-offset)
        lamp=bpy.data.objects.new(light.name,light)
        bolts.objects.link(lamp)
        lamps.append(lamp)
    mat=arc_material()
    for f in frames:
        if f<3941 or f>4049:continue
        obj=bpy.data.objects.new(f'Arc | {f:05d}',arc_mesh(cache,f,mat,lamps,offset))
        bolts.objects.link(obj)
        obj.visible_shadow=obj.visible_volume_scatter=obj.visible_diffuse=False
        obj.visible_glossy=obj.visible_transmission=False
        for shift in (-1,0,1):
            obj.hide_render=obj.hide_viewport=bool(shift)
            for prop in ['hide_render','hide_viewport']:
                obj.keyframe_insert(data_path=prop,frame=f-offset+shift)
    for lamp in lamps:
        for data in (lamp,lamp.data):
            if data.animation_data is None:continue
            anim=data.animation_data
            for layer in anim.action.layers:
                for strip in layer.strips:
                    for curve in strip.channelbag(anim.action_slot).fcurves:
                        for k in curve.keyframe_points:k.interpolation='CONSTANT'
    # The diffuser sits outside the pressure casing. Let the lens see the
    # casing through it during the under-deck flyby, retaining shadows/GI.
    for obj in bpy.data.collections['Cyclone | machined diffuser'].objects:
        for frame,visible in [(4004,True),(4005,False),(4030,True)]:
            obj.visible_camera=visible
            obj.keyframe_insert(data_path='visible_camera',frame=frame-offset)
    scene['Beam camera optics']=1
