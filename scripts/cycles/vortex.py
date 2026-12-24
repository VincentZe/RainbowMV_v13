"""Pigment and travelling highlights for the reactor's six folded ribbons."""
import math
import bpy
import numpy as np
from reactor_materials import Nodes

# The metallic shell uses AgX. Feed it actual linear colours, including values
# above 1 for the glints. A byte image would decode linear dye a second time.
FACES=['ff5275','ff9254','ffe267','42e7be','4baaff','ac7eff']
SHADOWS=['b82669','ee563e','efa42b','139eaa','4653de','8630db']
EDGES=['ffa589','ffcd76','fff6ae','9fffe7','96e6ff','efb5ff']

def srgb(hexes):
    x=np.array([list(bytes.fromhex(s)) for s in hexes])/255.
    return np.where(x<.04045,x/12.92,((x+.055)/1.055)**2.4)

def pigment():
    w,h=1536,256
    x=(np.arange(w)[None,:]+.5)*6/w
    y=(np.arange(h)[:,None]+.5)*(2*math.pi/h)
    # Never change the winding count. The coloured strips arrive at the
    # inner rim in step with the six existing streams of squares.
    x=x+.021*np.sin(3*y+2*np.pi*x)+.012*np.sin(5*y+4*np.pi*x)
    k,f=np.floor(x).astype(int)%6,x%1.
    def at(palette):return srgb(palette)[k]
    def tint(a,b,q):return a+(b-a)*q[...,None]
    def line(centre,width):return np.exp(-((f-centre)/width)**2)
    sheen=.5+.5*np.cos(y*4+x*2*math.pi)
    face=tint(at(FACES),at(EDGES),.19+.26*sheen+.12*np.cos(2*np.pi*f))
    tone=tint(face,at(SHADOWS),.58*f**1.55+.34*line(.99,.09))
    # Gradual overlap at the tow edges, a darker groove and scattered glints.
    incoming=.38*np.exp(-(f/.115)**2)
    tone=tint(tone,srgb(SHADOWS)[(k-1)%6],incoming)
    crest=.91+.23*np.sin(math.pi*f)+.085*np.cos(4*math.pi*f+2*y)
    crest*=1.-.37*line(.965,.047)-.17*line(.013,.032)
    fine=.034*np.sin(2*math.pi*(f*13+.16*np.sin(y*5)))
    fine+=.024*np.sin(2*math.pi*(f*29+.33*np.cos(y*3)))
    tail=.022*np.cos(y*4+k)
    shine=line(.142+tail,.020)*(.26+.8*sheen**3)
    shine+=line(.205+tail,.0065)*(.24+.53*sheen**2)
    shine+=line(.71+.018*np.sin(y*2+k),.009)*(.057+.49*(1.-sheen)**4)
    shine+=line(.8,.044)*.12
    rgba=np.ones((h,w,4),dtype=np.float32)
    rgba[:,:,:3]=tone*(crest+fine)[...,None]+shine[...,None]*(at(EDGES)*.45+.55)
    image=bpy.data.images.new('Vortex | pearl spectrum',w,h,alpha=True,float_buffer=True)
    image.colorspace_settings.name='Non-Color'
    image.file_format='OPEN_EXR'
    image.pixels.foreach_set(rgba.ravel())
    image.pack()
    return image

def shade(nodes,shader,samples):
    m=nodes.math
    x,y=nodes.uv()[:2]
    radius=m('POWER',m('SUBTRACT',1.,y),1.52)
    angle=m('MULTIPLY_ADD',radius,.685,x)
    spin=nodes.scalar('Vortex spin',samples('spin'))
    clock=nodes.scalar('Film time',samples('clock'))
    beat=nodes.scalar('Drum accent',samples('beat'))
    bore=nodes.scalar('Aperture',samples('bore'))
    ripple=m('SINE',m('MULTIPLY_ADD',x,10*math.pi,m('MULTIPLY_ADD',clock,2.,m('MULTIPLY',y,4.))))
    phase=m('MULTIPLY_ADD',ripple,.006,m('ADD',angle,spin))
    uv=nodes.node('CombineXYZ')
    nodes.plug(m('MULTIPLY',2.,phase),uv.inputs[0])
    nodes.plug(m('MULTIPLY_ADD',clock,.57,m('MULTIPLY',y,1.46)),uv.inputs[1])
    image=nodes.image(pigment())
    nodes.plug(uv.outputs[0],image.inputs['Vector'])
    nodes.plug(image.outputs['Color'],shader.inputs[0])
    # Shade the inside of the throat, then release the shadow as it opens.
    rim=nodes.smooth(y,0.,.57)
    rim=m('MULTIPLY_ADD',m('SUBTRACT',1.,rim),m('MULTIPLY',.6,bore),rim)
    light=m('MULTIPLY',m('MULTIPLY_ADD',rim,1.11,.12),m('MULTIPLY_ADD',beat,.18,1.))
    rays=nodes.node('LightPath')
    ray=m('MAXIMUM',rays.outputs['Is Camera Ray'],rays.outputs['Is Glossy Ray'])
    light=m('MULTIPLY',light,m('MULTIPLY_ADD',ray,.73,.27))
    nodes.plug(light,shader.inputs[1])
    layout(shader)

def layout(shader):
    depth={}
    def trace(node,level):
        if level<=depth.get(node,-1):return
        depth[node]=level
        for socket in node.inputs:
            for link in socket.links:trace(link.from_node,level+1)
    trace(shader,0)
    offset={}
    for node,d in depth.items():
        node.location=(80-d*335,180-offset.get(d,0))
        offset[d]=offset.get(d,0)+(570 if node.type=='TEX_IMAGE' else 640 if node.type in ('LIGHT_PATH','TEX_COORD') else 235)

def update(s,data):
    """Replace only the film, leaving all transforms, geometry and lighting intact."""
    mats=[(k,v) for k,v in data['materials'].items() if 'dyes' in v['track'][0]['value'].get('uniforms',{})]
    assert len(mats)==1
    mid,info=mats[0]
    mesh=next(obj for obj in s.objects if obj.type=='MESH' and obj.get('Three.js id') is not None
        and int(mid) in data['objects'][str(obj['Three.js id'])].get('materials',[]))
    mat=mesh.data.materials[0]
    mat.node_tree.animation_data_clear()
    mat.node_tree.nodes.clear()
    nodes=Nodes(mat.node_tree)
    shader=nodes.node('Emission')
    output=nodes.node('OutputMaterial')
    output.location=(400,180)
    nodes.plug(shader.outputs[0],output.inputs[0])
    shade(nodes,shader,lambda k:((v['start'],v['value']['uniforms'][k]) for v in info['track']))
    mat.name='Reactor | silk vortex'
    return mesh
