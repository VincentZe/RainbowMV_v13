import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { reactor } from '../../src/reactor/index';
import { deck } from '../../src/reactor/approach';
import { entryPanel, exitPanel, panelAngle, mouthRadius, grateInner, grateMid, grateOuter, tankAxis, tankHeight, tankRadius } from '../../src/reactor/layout';
import { flightRenderer } from '../../src/starFlight';
import { A } from '../../src/data';
import { pigment } from '../../src/colourLoss';
import { W, H } from '../../src/util';
import { U } from '../../src/scenes/scenes3';
import { releases } from '../../src/reactor/hatch';

// Clearance guides only. Keep the two camera passages open; no animated props.
function layout() {
  const scene = new T.Scene();
  const steel = new T.MeshStandardMaterial({color: 0x455362});
  const ivory = new T.MeshStandardMaterial({color: 0xd0d6dc});
  const amber = new T.MeshStandardMaterial({color: 0xf79732});
  const box = new T.BoxGeometry();
  const add = (name, geo, mat, x, y, z) => {
    const obj = new T.Mesh(geo, mat);
    obj.name = name;
    obj.position.set(x, y, z);
    scene.add(obj);
    return obj;
  };
  function ring(name, r0, r1, y, mat) {
    const obj = add(name, new T.RingGeometry(r0, r1, 144), mat, 0, y, 0);
    obj.rotation.x = -Math.PI / 2;
  }
  ring('Deck', grateOuter, 35, deck, steel);
  ring('Numbered lip', mouthRadius, grateInner, deck, ivory);
  ring('Roof truss datum', 31.5, 33, 28.6, steel);
  const step = panelAngle(1);
  const sector = new T.RingGeometry(grateInner, grateOuter, 8, 1, -step * .49, step * .98);
  steel.side = ivory.side = amber.side = T.DoubleSide;
  for (let i = 0; i < 24; ++i) {
    const a = i * step;
    if (i === entryPanel || i === exitPanel) {
      const hole = new T.Object3D();
      hole.name = `${i === entryPanel ? 'Down' : 'Up'} ${3 * i + 1}`;
      hole.position.set(grateMid * Math.sin(a), deck, grateMid * Math.cos(a));
      scene.add(hole);
    } else {
      add(`Walkway ${i}`, sector, i ? steel : amber, 0, deck, 0)
        .rotation.set(-Math.PI / 2, a - Math.PI / 2, 0, 'YXZ');
    }
  }
  const barrel = new T.CylinderGeometry(2.08, 2.08, 9.6, 32);
  for (let i = 0; i < 6; ++i) {
    const a = tankAxis(i);
    add(`Tank 0${i + 1}`, barrel, ivory, tankRadius * Math.sin(a), tankHeight, tankRadius * Math.cos(a))
      .rotation.set(Math.PI / 2, a, 0, 'YXZ');
  }
  for (const side of [-1, 1]) {
    add(`Bridge rail ${side}`, box, amber, side * 19.75, 16.8, 0).scale.set(1.39, .93, 43);
  }
  return scene;
}

export async function capture() {
  const fps = 30, frame = t => Math.round(t * fps) + 1;
  const views = [93.2, 128.31, 129.91, 132.345, 134.12, 134.53, 134.87, 136.01, 136.38, 137.15, 137.55].map(frame);
  const clips = [
    ['hall', U.hall, U.gate], ['reactor', U.reactor - .20, U.reprise], ['proof', 154.85, 158.5],
  ].map(([name, from, to]) => ({ name, from, to, samples: [] }));
  const scene = layout(), gl = flightRenderer(), render = gl.render;
  const ctx = document.createElement('canvas').getContext('2d');
  const axis = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
  // Intercept only in the private headless page. Sample the actual final camera,
  // including the under-deck orbit, roll and transient-driven lens changes.
  let camera;
  gl.render = (_, cam) => { camera = cam; };
  try {
    for (const clip of clips) {
      let prev;
      for (let i = Math.ceil(clip.from * fps); i < clip.to * fps; ++i) {
        const t = i / fps;
        camera = null;
        reactor(ctx, t);
        if (!camera?.isPerspectiveCamera || camera.parent) throw Error(`Unexpected rig at ${t}`);
        if (views.includes(i + 1)) {
          const view = camera.clone();
          view.name = `RF_${clip.name}_F${i + 1}`;
          scene.add(view);
        }
        const q = axis.clone().multiply(camera.quaternion);
        if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        prev = q;
        const {x, y, z} = camera.position;
        clip.samples.push({frame: i + 1, xyz: [x, -z, y], wxyz: [q.w, q.x, q.y, q.z],
          vfovDeg: camera.getEffectiveFOV(), ink: Array.from({length: 6}, (_, j) => pigment(j, t))});
      }
    }
  } finally { gl.render = render; }

  const binary = await new GLTFExporter().parseAsync(scene, {binary: true});
  const decoded = await new GLTFLoader().parseAsync(binary, '');
  if (decoded.cameras.length !== views.length) throw Error('Missing reference cameras');
  const reader = new FileReader();
  const guide = await new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([binary]));
  });
  const kicks = A.onsets.kick.filter(([t,v]) => t >= 133.8 && t <= 137.2 && v >= .43)
    .map(([t, strength]) => ({ t, frame: frame(t), strength }));
  const unlocks = releases.map((t,i) => ({ sector: i+1, t, frame: frame(t) })).sort((a,b) => a.t - b.t);
  const shots = { fps, resolution: [W,H], frame1Seconds: 0, axes: 'Blender Z up (x,-z,y); GLB is standard Y up',
    camera: 'world space, quaternion WXYZ, vertical FOV degrees, square pixels',
    clipPlanes: [camera.near, camera.far], inkOrder: 'ROYGBV', views, kicks, unlocks, clips };
  return { guide, shots };
}
