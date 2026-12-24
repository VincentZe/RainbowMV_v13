"""Progressive pickup for all three indexed meshes in the saved storm scene."""
from pathlib import Path
import numpy as np

FIRST,LAST=4170,4190

def smooth(u):
    x=np.clip(u,0.,1.)
    return x*x*(3.-2.*x)

def install(scene):
    rods=[o for o in scene.objects if o.get('Active instances')==569 and o.name.startswith('reactor/core')]
    assert len(rods)==3
    for obj in rods:
        m=obj.modifiers['Timed transforms']
        key=m.node_group.interface.items_tree['Cache'].identifier
        mesh=(m.properties.inputs[key]['value'] if hasattr(m,'properties') else m[key]).data
        assert obj['Cache first']+scene['Global first']-1==FIRST
        def data(attr,field='vector'):
            a=np.empty((len(mesh.vertices),3),dtype=np.float32)
            attr.foreach_get(field,a.ravel())
            return a.reshape(-1,569,3)
        xyz=data(mesh.vertices,'co')
        x,y=xyz[0,:,:2].T
        rho=np.hypot(x,y)/(.466*13.45)
        angle=np.arctan2(x,-y)
        # Outer rods wake under the smoke. Two curling fronts converge on
        # the core. Rigid housings and both lights share identical timing.
        age=np.arange(LAST-FIRST+2)[:,None]
        twist=2.*angle+5.5*rho
        delay=(1.-rho)*10.5+(1.+np.sin(twist))*1.65*rho
        lift=smooth((age-delay)/10.)
        power=smooth((age-delay-1.)/9.)
        assert lift[0].max()==0 and power[-1].min()==1
        n=len(lift)-1
        xyz[:n,:,2]-=4.2*(1.-lift[:n])
        mesh.vertices.foreach_set('co',xyz.ravel())
        for k in ['Axis0','Axis1','Dye']:
            attr=mesh.attributes[k].data
            a=data(attr)
            factor=power if k=='Dye' else smooth((age-delay)/6.)
            a[:n]*=np.maximum(factor[:n,:,None],.0001)
            attr.foreach_set('vector',a.ravel())
        mesh.update()
        obj.update_tag()
    print('RODS',[(FIRST+i,int((power[i]>.5).sum())) for i in range(0,n+1,3)],flush=True)
