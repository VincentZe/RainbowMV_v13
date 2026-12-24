// Geometry/animation format follows match_render/capture_reactor.js.
import * as T from 'three';
import { forge } from '../../src/forge/index';
import { compute } from '../../src/compute/index';
import { flightRenderer } from '../../src/starFlight';


function binary(array) {
  const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 16384) {
    raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
  }
  return btoa(raw);
}

function attr(attribute) {
  return attribute && binary(Float32Array.from(attribute.array));
}

function changes(track, frame, value, step = false) {
  const encoded = JSON.stringify(value);
  const last = track.at(-1);
  if (last && last.encoded === encoded) {
    last.end = frame;
    return;
  }
  if (last && !step && last.end !== last.start) {
    track.push({start: last.end, end: last.end, value: last.value, encoded: last.encoded});
  }
  track.push({start: frame, end: frame, value, encoded});
}

function uniformValue(value) {
  if (value?.isTexture) return value.id;
  if (Array.isArray(value)) return value.map(uniformValue);
  if (value?.toArray) return value.toArray();
  return value;
}

export function sampleScene({shot, start, end}) {
  const draw = {forge, compute}[shot];
  const fps = 30, count = Math.round((end - start)*fps);
  const times = Array.from({length: count}, (_, i) => start + i / fps);
  const data = {shot, fps, start, count, frames: [], objects: {}, geometry: {}, materials: {}, textures: {}};
  const gl = flightRenderer(), render = gl.render;
  const add = T.Object3D.prototype.add, sources = new WeakMap(), seen = new Set();
  T.Object3D.prototype.add = function (...objects) {
    if (objects.length === 1 && !sources.has(objects[0])) {
      const stack = new Error().stack || '';
      const source = stack.split('\n').find(line => /\/src\/(forge|compute|studioType|lithography)/.test(line));
      if (source) sources.set(objects[0], source.match(/\/src\/([^? :]+)(?:\?[^:]+)?:([0-9]+)/)?.slice(1).join(':') || source.trim());
    }
    return add.apply(this, objects);
  };

  function captureGeometry(geo, frame) {
    const {position, normal, uv, color} = geo.attributes;
    let row = data.geometry[geo.id];
    if (!row) {
      row = data.geometry[geo.id] = {
        type: geo.type, parameters: geo.parameters && {
          widthSegments: geo.parameters.widthSegments, heightSegments: geo.parameters.heightSegments},
        normal: attr(normal), uv: attr(uv), color: attr(color), colorSize: color?.itemSize,
        index: geo.index && binary(Uint32Array.from(geo.index.array)),
        groups: geo.groups, positions: [],
      };
    }
    if (row.positionVersion !== position.version) {
      row.positionVersion = position.version;
      changes(row.positions, frame, attr(position));
    } else {
      row.positions.at(-1).end = frame;
    }
  }

  function captureMaterial(mat, frame) {
    let row = data.materials[mat.id];
    const map = mat.map || Object.values(mat.uniforms || {}).find(u => u.value?.isTexture)?.value;
    if (map && !data.textures[map.id]) {
      const {width, height} = map.image;
      const copy = document.createElement('canvas');
      copy.width = width;
      copy.height = height;
      copy.getContext('2d').drawImage(map.image, 0, 0);
      const png = copy.toDataURL('image/png');
      data.textures[map.id] = { png: png.split(',')[1], wrap: [map.wrapS, map.wrapT] };
    }
    if (!row) {
      row = data.materials[mat.id] = {
        type: mat.type, name: mat.name, metalness: mat.metalness, roughness: mat.roughness, map: map?.id, side: mat.side, transparent: mat.transparent,
        blending: mat.blending, depthWrite: mat.depthWrite, alphaTest: mat.alphaTest,
        shininess: mat.shininess, specular: mat.specular?.toArray(),
        vertexColors: mat.vertexColors, size: mat.size, track: [],
      };
    }
    const uniforms = mat.uniforms && Object.fromEntries(Object.entries(mat.uniforms)
      .map(([name, uniform]) => [name, uniformValue(uniform.value)]));
    changes(row.track, frame, {
      color: mat.color?.toArray(), emissive: mat.emissive?.toArray(),
      emissiveIntensity: mat.emissiveIntensity, opacity: mat.opacity, uniforms,
    });
  }

  function captureObject(obj, frame) {
    seen.add(obj.id);
    let row = data.objects[obj.id];
    if (!row) {
      row = data.objects[obj.id] = {
        id: obj.id, name: obj.name, source: sources.get(obj) || '', type: obj.type,
        parent: obj.parent?.isScene ? null : obj.parent?.id,
        transform: [], visible: [],
      };
      if (obj.geometry) {
        row.geometry = obj.geometry.id;
        row.materials = [].concat(obj.material).map(mat => mat.id);
      }
      if (obj.isInstancedMesh) row.instances = {count: obj.count, track: []};
      if (obj.isLight) row.light = [];
    }
    changes(row.visible, frame, true, true);
    changes(row.transform, frame, [...obj.position, ...obj.quaternion, ...obj.scale]);
    if (obj.geometry) {
      captureGeometry(obj.geometry, frame);
      [].concat(obj.material).forEach(mat => captureMaterial(mat, frame));
    }
    if (obj.isLight) changes(row.light, frame, {
      intensity: obj.intensity, color: obj.color.toArray(), ground: obj.groundColor?.toArray(),
      target: obj.target?.position.toArray(), decay: obj.decay, distance: obj.distance,
    });
    if (row.instances) {
      const versions = [obj.instanceMatrix.version, obj.instanceColor?.version].join('/');
      if (row.instances.versions !== versions) {
        row.instances.versions = versions;
        changes(row.instances.track, frame, {
          matrices: binary(obj.instanceMatrix.array),
          colors: obj.instanceColor && binary(obj.instanceColor.array),
        });
      } else {
        row.instances.track.at(-1).end = frame;
      }
    }
  }

  let intercepted;
  gl.render = (world, camera) => {
    if (world.fog?.isFogExp2 && camera.isPerspectiveCamera) intercepted = {world, camera};
  };
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const context = canvas.getContext('2d');
    for (const time of times) {
      intercepted = null;
      draw(context, time);
      if (!intercepted) throw Error('Missing 3D render at ' + time);
      const frame = Math.round((1 + (time - start) * fps) * 1e6) / 1e6;
      const {world, camera} = intercepted;
      data.background ??= world.background.toArray();
      data.fog ??= { density: world.fog.density, color: world.fog.color.toArray() };
      data.frames.push({ frame, time, fov: camera.getEffectiveFOV(), clip: [camera.near, camera.far],
        position: camera.position.toArray(), quaternion: camera.quaternion.toArray() });
      seen.clear();
      world.traverseVisible(obj => { if (obj !== world) captureObject(obj, frame); });
      for (const row of Object.values(data.objects)) {
        if (!seen.has(row.id)) changes(row.visible, frame, false, true);
      }
    }
  } finally {
    gl.render = render;
    T.Object3D.prototype.add = add;
  }

  // Discard the comparison strings and temporary change detection counters.
  return JSON.stringify(data, (key, value) =>
    ['encoded', 'positionVersion', 'versions'].includes(key) ? undefined : value);
}
