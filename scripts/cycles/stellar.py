"""Five-period axis, animated plasma and vertex-painted structural panels."""
import math
import numpy as np
import bpy
import build_reactor as br
from reactor_materials import keys,Nodes
from machinery import material
import dynamic

def metal(row,name,lib):
    # Preserve the panel painter's gradients without creating 10,000 materials.
    d=lib.capture
    geo=d['geometry'][str(row['geometry'])]
    m=d['materials'][str(row['materials'][0])]
    v,tri,uv,norm=br.geometry(geo)
    rgb=br.floats(geo['color'],geo['colorSize'])[:,:3]
    ceramic=any(k in name for k in ['jackets','windings','silver liner','frames','windows','Standards'])
    duct=any(k in name for k in ['catwalk','raceways','returns','pipes','graphite'])
    emit=any(k in name for k in ['guide lights','sockets','field windows'])
    if d['shot']=='arena':
        rgb=np.minimum(1.05,np.maximum(0,rgb)**.83*(.75 if duct else 1.))
        mt,p=material('Windings | '+name,(.13,.21,.24),.49 if ceramic else .72 if duct else .35,.245 if ceramic else .37)
        p['Coat Weight'].default_value=.38 if ceramic else .18
        p['Coat Roughness'].default_value=.24
    else:
        mt,p=material('Marble | '+name,(.18,.22,.29),.38,.35)
        rgb=np.maximum(0,rgb)**.83
    attr=mt.node_tree.nodes.new('ShaderNodeAttribute')
    attr.attribute_name='Paint'
    attr.location=(-350,40)
    mt.node_tree.links.new(attr.outputs['Color'],p['Base Color'])
    mt.node_tree.links.new(attr.outputs['Color'],p['Emission Color'])
    if emit:
        keys(p['Emission Strength'],'default_value',((f,.22+2.16*max(v['color'])) for f,v in br.samples(m['track'])))
    else:p['Emission Strength'].default_value=.062 if d['shot']=='arena' else .15
    mesh=br.mesh_data(name,v,tri,uv,norm,[mt])
    mesh.attributes.new('Paint','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.array(rgb,dtype=np.float32).ravel())
    return mesh

def strand(row,name,lib):
    d=lib.capture
    geo=d['geometry'][str(row['geometry'])]
    src=d['materials'][str(row['materials'][0])]
    if src['transparent']:return None # view-dependent rim added at composite
    _,indices,_,_=br.geometry(geo)
    mt,p=material('Plasma | six channels',(.11,.16,.24),.17,.28)
    attr=mt.node_tree.nodes.new('ShaderNodeAttribute')
    attr.attribute_name='Ink'
    attr.location=(-380,125)
    mt.node_tree.links.new(attr.outputs['Color'],p['Base Color'])
    mt.node_tree.links.new(attr.outputs['Color'],p['Emission Color'])
    p['Emission Strength'].default_value=1.21
    p['Coat Weight'].default_value=.36
    n=6*481
    angle=np.tile(np.linspace(0,math.tau,11),n)
    # Unit ring in source XY. Per-section radius and orientation are baked.
    v=np.column_stack([np.sin(angle),np.cos(angle),angle*0])
    mesh=br.mesh_data('Active windings',v,indices,None,None,[mt])
    mesh.attributes.new('Part','INT','POINT').data.foreach_set('value',np.repeat(np.arange(n,dtype=np.int32),11))
    return mesh

def smooth(x,a,b):
    r=np.clip((x-a)/(b-a),0,1)
    return r*r*(3-2*r)

def wave(obj,row,lib):
    d=lib.capture
    geo=d['geometry'][str(row['geometry'])]
    src=d['materials'][str(row['materials'][0])]
    if src['transparent']:return
    n=6*481
    points=br.floats(geo['positions'][0]['value'],3)[::11]
    u=np.tile(np.linspace(0,1,481),6)
    lane=np.repeat(np.arange(6,dtype=np.int32),481)
    a=math.tau*u
    sin,cos=np.sin,np.cos
    radial=np.column_stack([sin(a),a*0,cos(a)])
    up=np.array([0.,1.,0.])
    basis=np.zeros((d['count'],n,3,4),np.float32)
    pigment=np.zeros((d['count'],n,3),np.float32)
    masks=dict(br.samples(geo['wave']))
    times=dict(br.samples(src['track']))
    for j in range(d['count']):
        if j+1 in masks: dx,dy,crest,cut=br.floats(masks[j+1],4).T
        if j+1 in times:q=times[j+1]['uniforms']
        spin,ride,clock,live,hit=[q[k] for k in ('spin','ride','clock','live','hit')]
        b=3*a+.32*sin(5*a)+spin
        s=(2.5-lane)*.351*(1-.36*ride)
        h=.26*cos(6*a+2*spin+.69*lane)*(1-.33*ride)
        front=(u+.04)%1
        reverb=smooth((clock+.21)*1.48,front,front+.18)*q['echo']
        hot=np.maximum(reverb,1-smooth(lane,live-.87,live+.04))*(1.-cut)
        radius=(.023+.148*hot)*(1-.34*ride)*(1+.118*hit+.061*sin(9*a-clock*13))*(1-.73*q['fading'])*(1+.33*crest)
        center=points+radial*(s*sin(b)+h*cos(b)+dx)[:,None]+up*(s*cos(b)-h*sin(b)-.22*ride+dy)[:,None]
        basis[j,:,:,3]=center @ br.AXIS_MATRIX.T
        basis[j,:,:,0]=radial @ br.AXIS_MATRIX.T*radius[:,None]
        basis[j,:,2,2]=radius
        color=np.asarray(q['inks'])[lane]*hot[:,None]+np.array([.15,.15,.165])*(1-hot[:,None])
        peak=np.minimum(.58,crest*.72)[:,None]
        spark=smooth((u*7-clock*(1.85+.089*lane)+.18*lane)%1,.66,.99)
        glint=((10*u-2.8*clock+.24*lane)%1>.984)*hot
        pigment[j]=(1.-peak)*color+peak*np.array([1,.97,.86])+(.103*spark+.61*glint+.018*hit)[:,None]
    dynamic.attach(obj,dest=obj.users_collection[0],a=1,b=d['count'],m=basis.reshape(-1,3,4),c=pigment.reshape(-1,3),count=n)
