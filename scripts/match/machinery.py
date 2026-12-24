"""Match shaders and animated geometry for the die press and compute stages."""
from pathlib import Path
from tempfile import TemporaryDirectory
import math
import bpy
import numpy as np
from mathutils import Quaternion, Vector
import build_reactor as br
from reactor_materials import WHITE, SurfaceLibrary, generated_image, keys
from optics import fit_lamps, sleeve, fibre


def pixels(image):
    data = np.empty(image.size[0]*image.size[1]*4,np.float32)
    image.pixels.foreach_get(data)
    return data.reshape(image.size[1],image.size[0],4)


def panel_map(src):
    grid = pixels(src)
    # Convert each texel of the captured sign into a lens in a matte socket.
    y,x = np.mgrid[:12,:12].astype(np.float32)
    radius = np.hypot(x-5.5,y-5.5)
    lens = np.clip(5.4-radius,0,1)*.86+.14*np.exp(-.06*radius**2)
    rgb = np.kron(grid[:,:,:3]*grid[:,:,3:],lens[:,:,None])
    return generated_image('Display | diode matrix',np.dstack((rgb,np.ones(rgb.shape[:2]))))


def rack_map(side):
    y,x = np.mgrid[:2300,:640].astype(np.float32)
    row = np.floor(y/100)
    dx = abs((x+.5)/640-.5)
    f = (y+.5)%100/100
    seed = (np.sin(23*row+side)*562.1)%1
    led = np.exp(-((dx*16-.81+.5)%1-.5)**2*77-((f-.413)*18)**2)*((dx>.21)&(dx<.462))
    led += .38*np.exp(-abs(dx-.479)*480-abs(f-.51)*6)
    color = np.where((seed>.79)[:,:,None],[1.,.28,.041],[.04,.74,.98])
    return generated_image('Rack | copper and ice',np.dstack((led[:,:,None]*color,np.ones(x.shape))))


def material(label, rgb, metal=.46, rough=.315):
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    p = mat.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb,1.)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    mat.diffuse_color = (*rgb,1.)
    return mat,p.inputs


def texture(mat, image, socket, y=0):
    n = mat.node_tree.nodes.new('ShaderNodeTexImage')
    n.location = (-620,y)
    n.image = image
    mat.node_tree.links.new(n.outputs['Color'],socket)
    return n.outputs['Color']


class Library(SurfaceLibrary):
    def screen(self,mid,tex):
        if tex not in self.fx:
            mat,p = material('Blade | '+str(tex),(.009,.017,.027))
            texture(mat,panel_map(self.texture(tex)),p['Emission Color'])
            track = self.capture['materials'][str(mid)]['track']
            keys(p['Emission Strength'],'default_value',((f,2.65*min(1,max(0,v['uniforms']['scan']+.16)))
                 for f,v in br.samples(track) if v['uniforms']['letters']==tex))
            self.fx[tex] = mat
        return self.fx[tex]

    def rack(self,mid,row):
        # Phase the bays from the original mechanism clock, independent of
        # the nonlinear mapping between music time and the moving carriage.
        matrow = self.capture['materials'][str(mid)]
        parent = self.capture['objects'][str(row['parent'])]
        x,y = parent['transform'][0]['value'][:2]
        side = int(np.sign(x))
        j = abs(round((y-15.4)/12.38))
        mat,p = material(f'Rack | {side} bay {j}',(.018,.023,.033),.53)
        if 'vents' not in self.fx:
            src = pixels(self.texture(matrow['map']))[::2,::2]
            src[:,:,:3] *= .38
            self.fx['vents'] = generated_image('Rack | perforated grille',np.tile(src,(23,1,1)))
            self.fx['side'] = {s:rack_map(s) for s in [-1,1]}
        texture(mat,self.fx['vents'],p['Base Color'],200)
        texture(mat,self.fx['side'][side],p['Emission Color'],-180)
        def power(t):
            phase = t-215.27-.066*min(j,12)
            delay = min(11,max(0,3+(15.4-y)/12.38))*.024
            pulse = sum(math.exp(-abs(t-hit-delay)*14) for hit in
                        (215.335,216.14,217.639+(.195 if side>0 else 0),218.035,218.633,219.397))
            return min(1,max(0,phase*4.3))*(2.4+.54*math.cos(17*t+j+side)+6.9*pulse)*math.exp(-.125*max(0,j-11))
        keys(p['Emission Strength'],'default_value',((f,power(v['uniforms']['clock'])) for f,v in br.samples(matrow['track'])))
        return mat

    def surface(self, mid, tint=WHITE):
        row = self.capture['materials'][str(mid)]
        track = row['track']
        raw = track[0]['value']
        u = raw.get('uniforms',{})
        key = ('swatch',mid,tuple(tint))
        if key in self.cache:
            return self.cache[key]
        rgb = np.asarray(raw.get('color',WHITE))*tint
        if row['type']=='MeshStandardMaterial':
            mat,p = material('Studio | '+row['name'],rgb,row['metalness'],row['roughness'])
            p['Emission Color'].default_value = (*raw['emissive'],1.)
            if row['name'].startswith('Edge | '):
                keys(p['Emission Strength'],'default_value',
                     ((f,1.68*v['emissiveIntensity']) for f,v in br.samples(track)))
            elif row['name']=='Press | warning enamel':
                p['Coat Weight'].default_value = .25
                p['Coat Roughness'].default_value = .21
                keys(p['Base Color'],'default_value',((f,(*v['color'],1.)) for f,v in br.samples(track)))
            else:
                p['Emission Strength'].default_value = .52*raw['emissiveIntensity']
        elif 'dye' in u:
            mat,p = material('Feed | '+str(mid),u['dye'])
            power = sleeve(mat,fibre(u['dye'],self.fx),u['dye'])
            keys(power,'default_value',((f,1.65+.83*v['uniforms']['flutter']) for f,v in br.samples(track)))
        elif 'circuit' in u:
            src = pixels(self.texture(row['map']))
            # Tinted metal, with the original circuit mask under a clear coat.
            rgb = src[:,:,:3].copy()
            src[:,:,:3] = rgb @ np.array([[.5,.21,.29],[.18,.45,.52],[.17,.24,.19]])
            mat,p = material('Silicon | exposure mask',(.112,.19,.29),.71,.24)
            texture(mat,generated_image('Die | RF-013',src),p['Base Color'])
            p['Coat Weight'].default_value = .57
        elif row['type']=='ShaderMaterial' and not np.allclose(rgb,WHITE):
            mat,p = material('Loom | optical fibre',rgb*.37,.35,.21)
            p['Coat Weight'].default_value = .48
            p['Emission Color'].default_value = (*rgb,1.)
            def pulse(t):
                dt=t-212.245
                return .21 if dt<0 else .78+1.85*math.exp(-19*(dt%.766))
            keys(p['Emission Strength'],'default_value',((f,pulse(v['uniforms']['clock'])) for f,v in br.samples(track)))
        elif row['type']=='ShaderMaterial':
            mat,p = material('Aisle | midnight',(.022,.036,.061),.59,.25)
            if 'clock' in u:
                y,x = np.mgrid[:512,:1536].astype(np.float32)
                seam = np.minimum(abs(x%128-64),abs(y%128-64))
                tile = .14+.13*np.clip(seam/2,0,1)
                tex = generated_image('Aisle | tiles',np.dstack((.58*tile,.77*tile,tile,np.ones(x.shape))))
                texture(mat,tex,p['Base Color'])
                # Flush guide inlays cross the tile seams at +/- 9.86m.
                distance = abs(abs((x+.5)/1536-.5)*61-9.86)
                glow = np.exp(-(distance/.064)**2)*(.25+.75*(y%128>9))
                ink = np.dstack((.13*glow,.51*glow,glow,np.ones(x.shape)))
                texture(mat,generated_image('Aisle | inlaid guides',ink),p['Emission Color'],-340)
                keys(p['Emission Strength'],'default_value',[(1,0),(190,0),(218,.86)])
        elif self.capture['shot']=='compute' and row['type']=='MeshBasicMaterial' and not row.get('map') and not np.allclose(raw['color'],WHITE):
            # Distant haze card sits beyond the last physical rack.
            mat,p = material('Horizon | low blue',(.007,.013,.021))
            p['Emission Color'].default_value = (.008,.018,.037,1.)
            p['Emission Strength'].default_value = .17
        elif row.get('map'):
            mat,p = material('Print | '+str(mid),(.143,.21,.26),.24,.32)
            color = texture(mat,self.texture(row['map']),p['Base Color'])
            mat.node_tree.links.new(color,p['Emission Color'])
            p['Emission Strength'].default_value = .23 if self.capture['shot']=='forge' else .035
        else:
            mat = super().surface(mid,tint)
        self.cache[key]=mat
        return mat


def build_mesh(row,name,lib,cache):
    data = lib.capture
    geo = data['geometry'][str(row['geometry'])]
    mid = row['materials'][0]
    src = data['materials'][str(mid)]
    u = src['track'][0]['value'].get('uniforms',{})
    if 'instances' in row:
        states = row['instances']['track']
        assert len(states)==1, 'Animated instance batch: '+name
        return br.combined_instances(name,geo,states[0]['value'],mid,lib)
    if 'face' in u:
        return br.single_mesh(name,geo,[lib.rack(mid,row)])
    if 'letters' in u:
        return None  # moving pivot, with a separate face per word below
    k = (row['geometry'],tuple(row['materials']))
    if k not in cache:
        if geo.get('color') and src.get('vertexColors') and not src.get('map'):
            pos,idx,uv,normals = br.geometry(geo)
            colors = br.floats(geo['color'],geo['colorSize'])[:,:3]
            unique,ids = np.unique(colors[idx[::3]],axis=0,return_inverse=True)
            mats = [lib.surface(mid,color) for color in unique]
            cache[k]=br.mesh_data(name,pos,idx,uv,normals,mats,ids.ravel().astype(np.int32))
        elif 'clock' in u and 'circuit' not in u and 'dye' not in u:
            pos,idx,uv,normals = br.geometry(geo)
            cache[k] = br.mesh_data(name,pos,idx,uv*[1,30],normals,[lib.surface(mid)])
        else:
            cache[k] = br.single_mesh(name,geo,[lib.surface(i) for i in row['materials']])
    return cache[k]


def display(obj,row,lib):
    mid = row['materials'][0]
    track = lib.capture['materials'][str(mid)]['track']
    geo = lib.capture['geometry'][str(row['geometry'])]
    for tex in sorted({x['value']['uniforms']['letters'] for x in track}):
        mesh = br.single_mesh('Enamel display',geo,[lib.screen(mid,tex)])
        blade = bpy.data.objects.new('Louver | '+str(tex),mesh)
        obj.users_collection[0].objects.link(blade)
        blade.parent = obj
        state = {x['start']: x['value']['uniforms']['letters']==tex for x in track}
        for x in row['visible']:
            if not x['value']:
                state[x['start']]=False
        changes = []
        for f,on in sorted(state.items()):
            if not changes or on!=changes[-1]['value']:
                changes.append({'start':f,'value':on})
        br.visibility(blade,changes)


def camera(scene,folder,capture):
    lens = bpy.data.cameras.new('Optical gate | vertical FOV')
    lens.sensor_fit = 'VERTICAL'
    lens.sensor_height = 24
    cam = bpy.data.objects.new('CAM | '+capture['shot'],lens)
    cam.rotation_mode = 'QUATERNION'
    folder.objects.link(cam)
    scene.camera = cam
    frames = capture['frames']
    keys(cam,'location',((f['frame'],br.AXIS @ Vector(f['position'])) for f in frames))
    rots=[]
    for f in frames:
        rot = br.AXIS @ br.quaternion(f['quaternion'])
        if rots and rots[-1][1].dot(rot)<0:
            rot.negate()
        rots.append((f['frame'],rot))
    keys(cam,'rotation_quaternion',rots)
    keys(lens,'lens',((f['frame'],12/math.tan(math.radians(f['fov'])/2)) for f in frames))
    keys(lens,'clip_start',((f['frame'],f['clip'][0]) for f in frames))
    keys(lens,'clip_end',((f['frame'],f['clip'][1]) for f in frames))


def lighting(folder,shot):
    def area(name,pos,target,rgb,watts,w,h,key=False):
        data = bpy.data.lights.new(name,'AREA')
        lamp = bpy.data.objects.new(name,data)
        lamp['Key'] = key
        folder.objects.link(lamp)
        lamp.location = br.AXIS @ Vector(pos)
        lamp.rotation_euler = (br.AXIS @ Vector(target)-lamp.location).to_track_quat('-Z','Y').to_euler()
        data.shape = 'RECTANGLE'
        data.size,data.size_y = w,h
        data.color,data.energy = rgb,watts
        return lamp
    if shot=='forge':
        area('Key | die press',(38,5.7,9.5),(42,.55,1),(.77,.862,1),1790,8,3.3,True)
        area('Edge | anvil',(47,-2.4,4.8),(42,1,1),(1,.32,.125),240,5,.66)
        area('Edge | punch',(42,-4,1.9),(42,.1,1),(.12,.59,1),83,8,.41)
    else:
        key = area('Key | inspection',(-5.4,-7.4,11.8),(0,0,0),(.76,.88,1),3600,9,3.1,True)
        area('Edge | backplane',(5.8,5,5.7),(-1,1,0),(.29,.58,1),310,8,.7)
        area('Edge | copper',(-6,-2.5,3),(-1,1,0),(1,.37,.115),84,3,.33)
        # The main softbox travels over the aisle, staying under the roof.
        keys(key,'location',[(1,key.location.copy()),(106,(-5.4,-7.4,11.8)),(180,(-4,-5,10)),
                            (205,(-4,-6,10)),(237,(-4,-19,15)),(270,(-4,-55,16))])
        keys(key.data,'energy',[(1,3600),(120,3600),(190,4900),(223,10300),(264,18900)])
        keys(key.data,'size',[(1,9),(194,9),(240,19)])
        keys(key.data,'size_y',[(1,3.1),(194,3.1),(261,19)])


def assemble(data,out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    br.enable_match()
    scene = bpy.context.scene
    shot,start = data['shot'],data['start']
    if shot=='compute':
        br.AXIS = br.AXIS_INV = Quaternion()
        br.AXIS_MATRIX = np.eye(3,dtype=np.float32)
    scene.name = 'Rainbow Factory | '+shot
    scene.frame_start,scene.frame_end = 1,data['count']
    scene['Timeline mapping'] = f'Song time = {start} + (frame - 1) / 30 seconds'
    world = bpy.data.worlds.new('Midnight')
    world.use_nodes = True
    world.node_tree.nodes.get('Background').inputs['Color'].default_value = (.021,.035,.068,1.)
    world.node_tree.nodes.get('Background').inputs['Strength'].default_value = .34
    scene.world = world
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -.29
    folders,objects,cache = {},{},{}
    def folder(label):
        if label not in folders:
            folders[label] = bpy.data.collections.new(label)
            scene.collection.children.link(folders[label])
        return folders[label]
    camera(scene,folder('Camera'),data)
    lighting(folder('Lighting'),shot)
    with TemporaryDirectory(prefix=shot,dir=out) as temp:
        lib = Library(data,Path(temp))
        for k,row in data['objects'].items():
            label = row['source'].split('.')[0] or 'Rig'
            name = row['name'] or f"{label} | {k}"
            mesh = build_mesh(row,name,lib,cache) if 'geometry' in row else None
            if 'light' in row:
                # Only the moving inspection head belongs to the mechanism.
                # Keep Match's existing area lights for the rest of the set.
                if name!='Inspection | die sweep':
                    continue
                track = br.samples(row['light'])
                lamp = bpy.data.lights.new(name,'POINT')
                lamp.color = track[0][1]['color']
                lamp.shadow_soft_size = .058
                lamp.use_custom_distance = True
                lamp.cutoff_distance = track[0][1]['distance']
                keys(lamp,'energy',((f,4*math.pi*v['intensity']) for f,v in track))
                obj = bpy.data.objects.new(name,lamp)
            else:
                obj = bpy.data.objects.new(name,mesh)
            objects[int(k)]=obj
            folder(label).objects.link(obj)
            obj['Three.js id'] = int(k)
            obj['Source'] = row['source']
            tr = br.samples(row['transform'])
            if shot=='compute':
                # br.transform swaps Y and Z scale channels for the Y-up kit.
                tr=[(f,v[:8]+[v[9],v[8]]) for f,v in tr]
            br.transform(obj,tr)
            br.visibility(obj,row['visible'])
            if 'geometry' in row and mesh is None:
                display(obj,row,lib)
            elif mesh:
                poses = data['geometry'][str(row['geometry'])]['positions']
                if len(poses)>1 and not mesh.shape_keys:
                    br.key_morphs(obj,[(f,br.floats(v,3)) for f,v in br.samples(poses)])
        for k,obj in objects.items():
            parent = data['objects'][str(k)]['parent']
            if parent is not None:
                obj.parent = objects[parent]
        fit_lamps(data,objects)
    br.compositor(scene)
    events = [(107.124,'In'),(107.674,'Rainbow'),(108.215,'Studio | Factory'),(109.51,'Hammer'),
              (110.931,'Soul'),(111.944,'Through')] if shot=='forge' else [
              (206,'Die'),(207.285,'Tray'),(209.205,'Fibres'),(211.29,'Cabinet'),(212.258,'Seat'),(213.55,'Aisle')]
    for t,label in events:
        scene.timeline_markers.new(label,frame=round(1+(t-start)*30))
    return scene
