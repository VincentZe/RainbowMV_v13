"""Translate the captured Three.js surface inputs into Blender nodes."""
import base64

import bpy
import numpy as np

WHITE = (1., 1., 1.)


def keys(owner, path, samples, group=None):
    samples = list(samples)
    setattr(owner, path, samples[0][1])
    if len(samples) == 1:
        return
    for frame, value in samples:
        setattr(owner, path, value)
        owner.keyframe_insert(data_path=path, frame=frame, group=group or '')


def png_image(name, data, directory):
    directory.mkdir(exist_ok=True)
    path = directory / (name + '.png')
    path.write_bytes(base64.b64decode(data))
    image = bpy.data.images.load(str(path), check_existing=True)
    image.pack()
    image.filepath = '//' + name + '.png'
    path.unlink()
    return image


def generated_image(name, colors):
    height, width = colors.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=True)
    image.pixels.foreach_set(np.asarray(colors, dtype=np.float32).ravel())
    image.pack()
    return image


class Nodes:
    def __init__(self, tree, prefix='ShaderNode'):
        self.tree = tree
        self.prefix = prefix

    def node(self, kind, label=''):
        prefix = 'ShaderNode' if kind in ('Math', 'Value') else self.prefix
        node = self.tree.nodes.new(prefix + kind)
        if label:
            node.label = label
        return node

    def plug(self, source, dest):
        if isinstance(source, bpy.types.NodeSocket):
            self.tree.links.new(source, dest)
        else:
            dest.default_value = source

    def math(self, op, *args):
        node = self.node('Math')
        node.operation = op
        for source, dest in zip(args, node.inputs):
            self.plug(source, dest)
        return node.outputs[0]

    def smooth(self, value, low, high):
        amount = self.math('MULTIPLY', self.math('SUBTRACT', value, low), 1 / (high - low))
        x = self.math('MINIMUM', self.math('MAXIMUM', amount, 0.), 1.)
        return self.math('MULTIPLY', self.math('MULTIPLY', x, x),
                         self.math('MULTIPLY_ADD', -2., x, 3.))

    def scalar(self, label, samples):
        value = self.node('Value', label).outputs[0]
        keys(value, 'default_value', samples)
        return value

    def uv(self):
        node = self.node('SeparateXYZ')
        self.plug(self.node('TexCoord').outputs['UV'], node.inputs[0])
        return node.outputs

    def image(self, image, extension='REPEAT'):
        node = self.node('TexImage')
        node.image = image
        node.extension = extension
        return node


class SurfaceLibrary:
    def __init__(self, capture, temp):
        self.capture = capture
        self.temp = temp
        self.cache = {}
        self.images = {}
        self.fx = {}

    def texture(self, index):
        if index not in self.images:
            self.images[index] = png_image(f'Reactor atlas {index}',
                                           self.capture['textures'][str(index)]['png'], self.temp)
        return self.images[index]

    def brushed(self, rough):
        # Tileable mill marks plus uneven oxidation at a much larger scale.
        if rough not in self.fx:
            rng = np.random.default_rng(418)
            n = 512
            noise = rng.normal(size=(n,n))
            def filtered(x, y):
                f = np.fft.fftfreq(n)
                w = np.exp(-((x*f)**2 + (y*f[:,None])**2))
                result = np.fft.ifft2(w*np.fft.fft2(noise)).real
                return result / result.std()
            r = rough + .028*filtered(46,2) + .037*filtered(85,60) + .014*noise
            rgba = np.ones((n,n,4), np.float32)
            rgba[:,:,:3] = np.clip(r,.18,.45)[:,:,None]
            image = bpy.data.images.new(f'Mill finish | {rough}',n,n,float_buffer=False)
            image.colorspace_settings.name = 'Non-Color'
            image.pixels.foreach_set(rgba.ravel())
            image.pack()
            self.fx[rough] = image
        return self.fx[rough]

    def surface(self, mat_id, tint=WHITE):
        row = self.capture['materials'][str(mat_id)]
        track = row['track']
        state = track[0]['value']
        mode = row['type']
        tint = tuple(round(float(x), 6) for x in tint)
        if mode == 'ShaderMaterial':
            cache = ('custom', mat_id)
        elif len(track) == 1:
            cache = (mode, row.get('map'), row.get('shininess'), tuple(row.get('specular', ())),
                     row.get('transparent'), row.get('alphaTest'), row.get('blending'),
                     tuple(state.get('color', WHITE)), state['opacity'], tint)
        else:
            cache = (mat_id, tint)
        if cache in self.cache:
            return self.cache[cache]
        rgb = tuple(a*b for a,b in zip(state.get('color', WHITE),tint))
        code = ''.join('%02x' % round(255*(1.055*v**(1/2.4)-.055 if v>.00313 else 12.92*v)) for v in rgb)
        mapped = row.get('map') is not None
        glass = code in ('5598a9','264553')
        lit = mode in ('MeshBasicMaterial','PointsMaterial') and not mapped
        # The original unlit kit includes nonluminous steel, gaskets and dark insets.
        lit &= code not in ('08131b','243741','587380','182d3a','9ab3bc')
        pure = mode == 'ShaderMaterial' or lit
        label = 'Emitter' if pure else 'Laminated glass' if glass else 'Stencil' if mapped else 'Alloy'
        material = bpy.data.materials.new(f'{label} | {code} | {mat_id}')
        self.cache[cache] = material
        material.use_nodes = True
        material.node_tree.nodes.clear()
        nodes = Nodes(material.node_tree)
        output = nodes.node('OutputMaterial')
        output.location = (410,160)
        shader = nodes.node('Emission' if pure else 'BsdfPrincipled')
        shader.location = (50,160)
        material.diffuse_color = (*rgb,1.)
        if mode == 'ShaderMaterial':
            self.custom(nodes, shader, track)
        elif lit:
            dye = code in ('ff4054','ff7832','ffd348','13caa5','2988f7','9358ed')
            energy = {'fff2d7':3.7, 'd7ddd5':2.1, '79f4f6':5., 'ff5422':7., 'ffad25':15.}.get(code, 4.6 if dye else 3.)
            pigment = tuple(v**(1.65 if dye else 1.18) for v in rgb)
            shader.inputs[0].default_value = (*pigment,1.)
            if row.get('transparent'):
                keys(shader.inputs[1], 'default_value', ((x['start'],energy*x['value']['opacity']) for x in track))
            else:
                shader.inputs[1].default_value = energy
        else:
            p = shader.inputs
            if glass:
                p['Base Color'].default_value = (.68,.9,.96,1.)
                p['Roughness'].default_value = .066
                p['IOR'].default_value = 1.51
                p['Transmission Weight'].default_value = .97
            elif mapped:
                image = nodes.image(self.texture(row['map']))
                image.location = (-310,120)
                nodes.plug(image.outputs['Color'],p['Base Color'])
                p['Roughness'].default_value = .36
                p['Metallic'].default_value = .23
                p['Coat Weight'].default_value = .22
                if row.get('alphaTest'):
                    nodes.plug(nodes.math('GREATER_THAN',image.outputs['Alpha'],row['alphaTest']),p['Alpha'])
            else:
                # Linear reflectances for the furnace hall kit, indexed by source swatch.
                finish = {
                    '08131b': ((.046,.061,.075),.76,.405),
                    '243741': ((.136,.183,.214),.85,.34),
                    '587380': ((.348,.421,.468),.89,.28),
                    '374957': ((.195,.238,.29),.79,.305),
                    'abb7b9': ((.61,.65,.66),.94,.22),
                    'fff1c9': ((.66,.535,.335),.78,.25),
                    'd7ddd5': ((.65,.68,.633),.09,.42),
                    'fff2d7': ((.75,.635,.476),.24,.33),
                    'ffffff': ((.096,.128,.143),.75,.33),
                }.get(code)
                if finish is None:
                    finish = (rgb,.42,.32) if rgb[0]>rgb[2]*1.3 else (tuple(.052+.81*v for v in rgb),.84,.305)
                base,metal,rough = finish
                p['Base Color'].default_value = (*base,1.)
                p['Metallic'].default_value = metal
                p['Roughness'].default_value = rough
                p['Coat Weight'].default_value = .25 if metal<.7 or code=='374957' else .08
                p['Coat Roughness'].default_value = .21
                if metal>=.75:
                    tex = nodes.image(self.brushed(rough))
                    tex.location = (-305,60)
                    nodes.plug(tex.outputs['Color'],p['Roughness'])
                material.diffuse_color = (*base,1.)
        nodes.plug(shader.outputs[0],output.inputs['Surface'])
        return material

    def custom(self, nodes, shader, track):
        uniforms = track[0]['value']['uniforms']
        samples = lambda key: ((s['start'], s['value']['uniforms'][key]) for s in track)
        if 'dye' in uniforms:
            self.pipe(nodes, shader, uniforms, samples)
        elif 'tint' in uniforms:
            shader.inputs[0].default_value = tuple(uniforms['tint']) + (1.,)
            keys(shader.inputs[1], 'default_value', ((f, power*115.) for f, power in samples('level')))
        elif 'dyes' in uniforms:
            self.funnel(nodes, shader, uniforms, samples)
        else:
            shader.inputs[0].default_value = (.16, .58, .23, 1.)
            return nodes.scalar('Shaft intensity', samples('level'))
        return None

    def pipe(self, nodes, shader, u, samples):
        shader.inputs[0].default_value = (*(x**1.55 for x in u['dye']), 1.)
        if u['riser']:
            shader.inputs[1].default_value = .48
        else:
            keys(shader.inputs[1], 'default_value', ((f, 2.8+3.2*p) for f, p in samples('pulse')))

    def funnel(self, nodes, shader, u, samples):
        if 'dyes' not in self.fx:
            t = np.linspace(0, 1, 512, endpoint=False)
            band = (t * 6).astype(int)
            f = t * 6 - band
            colors = np.asarray(u['dyes'])[band] * (.67 + .34 * np.sin(np.pi * f[:, None]))
            lobe = .48 * np.exp(-((f - .12)/.019)**2)
            rgba = np.ones((4,512,4), dtype=np.float32)
            rgba[:, :, :3] = np.clip(colors + lobe[:, None], 0, 1)
            self.fx['dyes'] = generated_image('Funnel pigment bands', rgba)
        x, y = nodes.uv()[:2]
        m = nodes.math
        turn = nodes.scalar('Vortex spin', samples('spin'))
        radius = m('POWER', m('SUBTRACT', 1., y), 1.52)
        twist = m('MULTIPLY_ADD', radius, .685, x)
        uv = nodes.node('CombineXYZ')
        nodes.plug(m('MULTIPLY', 2., m('ADD', twist, turn)), uv.inputs[0])
        image = nodes.image(self.fx['dyes'])
        nodes.plug(uv.outputs[0], image.inputs['Vector'])
        nodes.plug(image.outputs['Color'], shader.inputs[0])
        nodes.plug(m('MULTIPLY_ADD', .91, nodes.smooth(y, 0., .43), .09), shader.inputs[1])
