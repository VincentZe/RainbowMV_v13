import bpy
import cycles_look

# Hero followed by the fast, dark or overlaid moments worth checking.
picks={
    'title':[16.6,15.86,17.32,17.6],
    'hall':[89.57,86.85,87.78,88.66,90.16,91.83,93.08,94.3],
    'forge':[108.4333,94.56,95.4,96.43,97.65,98.83,99.95,101.25,102.53,103.97,104.9,105.7,106.4,109.1,110.2,111.4,112.1],
    'compute':[206.9,205.74,206.14,207.75,208.7,209.533,210.27,211.06,212.24,213.55,214.7,215.38,216.3,217.63,218.3,219.5,220.9],
    'reactor':[132.345,122.43,123.6,125.32,126.93,127.93,128.8,130.06,130.68,133.91,134.12,135.56,136.77,137.85,139.56,141.68,142.95,144.61,146.5,148.8,149.12],
    'tower':[52.53,46.7,48.22,49.8,51.01,54.9,56.43,57.43,59.84,60.82,62.21,63.97],
    'feed':[113.5,112.38,114.1,115.23],
    'inspection':[120.33,116.48,117.73,118.51,119.16,121.56,122.34,122.8],
    'arena':[158.4,151.88,152.39,153.67,155.03,156.42,159.6,160.1,161.8,163.9,165.95,167.6,169.2,171.44,173.61,174.8,175.36],
    'optics':[191.5,186.47,187.16,187.77,187.86,188.29,189.15,189.95,192.8,193.6,195.22,198.47,200.1,203.64,204.74,205.6],
    'city':[79.8,72.98,76.18,81.5,84.27,86.43],
}
def setup(s,samples=144,percent=100):
    shot=s['Shot']
    cycles_look.setup(s,samples,False)
    r=s.render
    r.use_persistent_data=True
    r.resolution_percentage=percent
    r.image_settings.color_mode='RGBA' if r.film_transparent else 'RGB'
    r.image_settings.compression=44
    r.image_settings.color_depth='16' if percent==100 else '8'
    c=s.cycles
    c.use_adaptive_sampling=True
    c.adaptive_threshold=.016 if samples>=96 else .036
    c.adaptive_min_samples=min(24,samples)
    c.max_bounces=7
    c.glossy_bounces=4
    c.diffuse_bounces=3
    c.transmission_bounces=5
    c.transparent_max_bounces=12
    c.use_animated_seed=False
    c.seed=13013
    if hasattr(c,'denoising_use_gpu'):c.denoising_use_gpu=True
    c.sample_clamp_indirect=7
    for node in s.compositing_node_group.nodes:
        if node.type=='GLARE':
            glow=node.inputs['Type'].default_value=='Fog Glow'
            node.inputs['Strength'].default_value=(.58 if glow else .035) if shot not in ('city','title') else (.29 if glow else 0)
            node.inputs['Threshold'].default_value=1.72 if glow else 16
            if glow:node.inputs['Size'].default_value=.64
    r.use_motion_blur=shot in ('title','forge','compute','hall','reactor','tower')
    r.motion_blur_shutter={'title':.22,'reactor':.11,'tower':.13}.get(shot,.18)
