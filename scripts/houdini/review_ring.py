"""Build the review HIP from the sparse Axiom checks without re-running the solver."""
from under_ring import OUT, NET, hou, checked

cache=OUT/'vdb/storm_detail'
keys=sorted(int(f.stem.split('_')[-1]) for f in cache.glob('color_?????.vdb'))
assert 4138 in keys
hou.hipFile.load(str(OUT/'sets/RF_Storm_Raw.hip'),suppress_save_prompt=True,ignore_load_warnings=True)
net=hou.node(NET)
solver=net.node('Advected_eddies')
reader=net.createNode('file','Cached_Cd')
# Use exact frames and hold up to the next stored sample.
if len(keys)>80:
    path='$HIP/../vdb/storm_detail/color_$F5.vdb'
else:
    expr=str(keys[0])
    for key in keys[1:]:
        expr=f'if($F>={key},{key},{expr})'
    path='$HIP/../vdb/storm_detail/color_0`'+expr+'`.vdb'
reader.parm('file').set(path)
gate=net.createNode('switch','Use_cache')
gate.setInput(0,solver)
net.node('Live_or_raw').parm('input').set(0)
gate.setInput(1,reader)
gate.parm('input').set(1)
vis=gate.createOutputNode('volumevisualization','Falling_rainbow')
vis.setParms(dict(densityfield='density',cdfield='Cd',densityscale=1.72,shadowscale=1.2,
                  emitfield='density',emitcdfield='Cd',emitscale=.16))
vis.setDisplayFlag(True)
gate.setRenderFlag(True)
net.setDisplayFlag(True)
housing=net.node('Shutters_and_vessel')
housing.parm('fileName').set('$HIP/../setup/hatch.abc')
housing.setTemplateFlag(False)
ports=net.parent().createNode('geo','Annular_diffuser')
model=ports.createNode('object_merge','Liner_and_vanes')
model.parm('objpath1').set(net.node('Slot_display').path())
model.setDisplayFlag(True)
model.setRenderFlag(True)
ports.setDisplayFlag(True)
ports.setPosition(net.position()+hou.Vector2(-3.,0))
ports.layoutChildren()
# Independent viewport object for the white smoke. Keep it off for the dye inspection.
white=net.parent().createNode('geo','White_lip')
white_cache=white.createNode('file','Held_white')
white_cache.parm('file').set('$HIP/../vdb/master_mix/smoke_0`min(4247,max(4065,$F-round(max(0,$F-4108)*0.22)))`.vdb')
white_vis=white_cache.createOutputNode('volumevisualization','Mist')
white_vis.setParms(dict(densityfield='density',densityscale=1.05))
white_vis.setDisplayFlag(True)
white.setDisplayFlag(False)
white.layoutChildren()
white.setPosition(net.position()+hou.Vector2(3,0))
net.layoutChildren()
for name in ('Under_the_lip','Continuous_Ring_Cd','Curl_into_throat','Carry_emitted_Cd','Use_cache'):
    net.node(name).setColor(hou.Color((.16,.58,.78)))
note=net.parent().createStickyNote()
note.setText('UNDER-DECK DIFFUSER    /    30 fps    /    density, Cd, temperature\nCached checks hold on the previous sample.\n'+'   '.join(str(k) for k in keys[:6])+'\n'+'   '.join(str(k) for k in keys[6:12])+
             '\nFX_REACTOR > Use_cache     1 = saved VDB, 0 = live from 4058\nWhite_lip is optional. The emitter stores Cd on Under_the_lip.')
note.setBounds(hou.BoundingRect(-4,2.2,12,6.8))
note.setTextSize(.26)
hou.playbar.setPlaybackRange(keys[0],keys[-1])
for f in (4116,4146,4147,4138):
    hou.setFrame(f)
    fields=checked(vis)
    assert {p.attribValue('name') for p in fields.prims()}=={'density','temperature','Cd'}
    assert checked(white_cache).prim(0).attribValue('name')=='density'
    assert len(checked(housing).prims())
    print(f,reader.evalParm('file'),white_cache.evalParm('file'),flush=True)
assert len(checked(model).prims())>2500
gate.setCurrent(True,True)
hou.hipFile.save(str(OUT/'sets/RF_Storm_Outlets.hip'))
