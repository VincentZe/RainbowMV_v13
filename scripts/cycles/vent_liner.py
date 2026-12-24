"""Render the same under-deck profiles used by the Axiom collision mesh."""
import bpy,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'houdini'))
from ring_hardware import shell

def build(scene):
    collection=bpy.data.collections.new('Cyclone | machined diffuser')
    scene.collection.children.link(collection)
    metals={'Nickel':((.40,.53,.59),.75,.30),'Copper':((.64,.218,.053),.68,.34),
            'Steel':((.126,.191,.246),.75,.29),'Carbon':((.028,.034,.045),.27,.47),
            'Liner':((.047,.064,.079),.64,.46)}
    for key,(color,metallic,rough) in metals.items():
        verts=[]; faces=[]
        for name,(xyz,indices) in shell(True):
            if name!=key:continue
            start=len(verts)
            verts.extend((x,-z,y) for x,y,z in xyz)
            faces.extend(tuple(i+start for i in f) for f in indices)
        mesh=bpy.data.meshes.new('Inlet | '+key)
        mesh.from_pydata(verts,[],faces)
        mesh.update()
        o=bpy.data.objects.new('Port | '+key,mesh)
        collection.objects.link(o)
        bevel=o.modifiers.new('Milled edges','BEVEL')
        bevel.width=.012 if key!='Copper' else .005
        bevel.segments=2
        bevel.harden_normals=True
        m=bpy.data.materials.new('Inlet | '+key)
        nt=m.node_tree
        p=nt.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(*color,1.)
        p.inputs['Metallic'].default_value=metallic
        p.inputs['Roughness'].default_value=rough
        tex=nt.nodes.new('ShaderNodeTexNoise')
        tex.location=(-680,20)
        tex.inputs['Scale'].default_value=365.
        tex.inputs['Detail'].default_value=2
        bump=nt.nodes.new('ShaderNodeBump')
        bump.location=(-412,20)
        bump.inputs['Strength'].default_value=.13
        bump.inputs['Distance'].default_value=.005
        nt.links.new(tex.outputs['Fac'],bump.inputs['Height'])
        nt.links.new(bump.outputs[0],p.inputs['Normal'])
        mesh.materials.append(m)
    return collection
