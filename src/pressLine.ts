import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { type Ctx, fillBg } from './draw';
import { land, rhythm } from './rhythm';
import { paper, six, tau, type } from './spectrum';
import { arcPrint, barPrint, swatch } from './core/registration';
import { inspection } from './return/inspection';
import { arcY, dock, inspectionStart, paperTravel, paperView, transfer, unitX, unitY } from './return/path';
import { reactor, returnPose } from './reactor';
import { smooth, W, H } from './util';

const dark = '#0c1722', steel = '#385063', alloy = '#96b3c1', ceramic = '#eee5c9';
const amber = '#ff511c', cyan = '#84fffb', black = '#030912';
export const pressFinish = { dark, steel, alloy, ceramic, amber, cyan, black };
const half = Math.PI / 2;

function proof(c: Ctx, rows: number) {
  fillBg(c, paper);
  c.save(); c.translate(W/2,H/2); c.scale(unitX*W/8,unitY*H/4.5);
  swatch(c,13,true,rows);
  c.restore();
}

function surface(draw: (c: Ctx) => void, w = W, h = H) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return map;
}

// The web moves along -Z, from the guide rollers to the two stamping heads.
function makeLine() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(W, H, false); renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const world = new T.Scene(), cam = new T.PerspectiveCamera(44, W / H, 0.08, 90);
  world.background = new T.Color('#101f2c'); world.fog = new T.FogExp2('#172f40', 0.038);
  world.add(new T.HemisphereLight('#f1faff', '#495074', 1.65));
  const key = new T.DirectionalLight('#fff2db', 2.25);
  key.position.set(-9, 18, 0); key.target.position.z = -5; key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 17, bottom: -17, near: 0.2, far: 48 });
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.014;
  world.add(key, key.target);
  const rim = new T.DirectionalLight('#72eaff', 2.05); rim.position.set(5, 3, -9); world.add(rim);

  const cube = new T.BoxGeometry(), cyl = new T.CylinderGeometry(1, 1, 1, 56);
  const bevels = new Map<string, T.BufferGeometry>(), materials = new Map<string, T.Material>();
  function finish(col: string) {
    if (!materials.has(col)) materials.set(col, col === cyan || six.includes(col)
      ? new T.MeshBasicMaterial({ color: col })
      : new T.MeshStandardMaterial({ color: col, roughness: col===alloy?.26:col===steel?.37:col===amber?.32:.52, metalness: col===alloy?.84:col===steel?.73:col===dark?.48:.08 }));
    return materials.get(col)!;
  }
  function group(parent: T.Object3D, x: number, y: number, z: number) {
    const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g;
  }
  function solid(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const mesh = new T.Mesh(geo, mat); mesh.position.set(x, y, z); parent.add(mesh);
    mesh.castShadow = mesh.receiveShadow = true; return mesh;
  }
  function box(p: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, col: string, r = 0) {
    const id = `${w},${h},${d},${r}`;
    if (r && !bevels.has(id)) bevels.set(id, new RoundedBoxGeometry(w, h, d, 2, r));
    const m = solid(p, r ? bevels.get(id)! : cube, finish(col), x, y, z);
    if (!r) m.scale.set(w, h, d);
    return m;
  }
  function shaft(p: T.Object3D, x: number, y: number, z: number, r: number, width: number, col: string, axis = 'x') {
    const m = solid(p, cyl, finish(col), x, y, z); m.scale.set(r, width, r);
    if (axis === 'x') m.rotation.z = half;
    if (axis === 'z') m.rotation.x = half;
    return m;
  }
  function badge(p: T.Object3D, text: string, x: number, y: number, z: number, w: number, h: number, flat = false) {
    const map = surface(g => { fillBg(g, dark); type(g, text, 384, 96, 666, 124, paper); }, 768, 192);
    const m = solid(p, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }), x, y, z);
    if (flat) m.rotation.x = -half;
    m.castShadow = false;
  }
  const rollers: { wheel: T.Group; rate: number }[] = [];
  function drum(p: T.Object3D, x: number, y: number, z: number, r: number, w: number, tint: string, side = 1) {
    const wheel = group(p, x, y, z);
    rollers.push({ wheel, rate: side / r });
    shaft(wheel, 0, 0, 0, r, w, steel);
    for (let j = 0; j < 16; j++) {
      const a = j * tau / 16;
      box(wheel, 0, r * Math.cos(a), r * Math.sin(a), w * 0.92, 0.009, r * (j % 4 ? 0.022 : 0.12), j % 4 ? alloy : tint).rotation.x = a;
    }
    for (const s of [-1, 1]) {
      const end = s * w / 2;
      shaft(wheel, end, 0, 0, r * 1.075, 0.1, tint);
      shaft(wheel, end + 0.068 * s, 0, 0, 0.84 * r, 0.067, black);
      shaft(wheel, end + 0.12 * s, 0, 0, r * 0.51, 0.092, alloy);
      shaft(wheel, end + 0.18 * s, 0, 0, r * 0.28, 0.05, dark);
      for (let j = 0; j < 8; j++) {
        const a = j * tau / 8;
        shaft(wheel, end + 0.112 * s, r * 0.695 * Math.cos(a), r * 0.695 * Math.sin(a), 0.057 * r, 0.05, j ? alloy : cyan);
      }
    }
    return wheel;
  }

  // Deep service pit, pipe runs and alternating bays give the moving lens
  // foreground occluders and a distant reference for scale.
  box(world, 0, -3.65, -7, 65, 0.5, 68, black);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      shaft(world, s * (5.7 + 0.49 * i), -1.36 - i * 0.18, -6, 0.17, 44, [steel, amber, alloy, steel, ceramic][i], 'z');
    }
    for (let j = -6; j <= 3; j++) {
      const bay = group(world, s * 9, -1.6, j * 4.3);
      box(bay, 0, 0, 0, 1.4, 8, 1.3, steel, 0.12);
      box(bay, 0, 2.6, 0, 1.53, 0.21, 1.41, amber);
      box(bay, -s * 0.72, 0.36, 0, 0.05, 3.76, 0.15, cyan);
      box(bay, -s * 2.7, -0.35, 0, 6, 0.41, 0.63, dark);
      box(bay, s * 4, 0, 0, 6, 14, 4.26, dark);
      for (let k = 0; k < 5; k++) box(bay, s * 0.96, k * 1.66 - 3, 0, 0.12, 0.11, 2.92, k % 3 ? steel : cyan);
    }
    box(world, 5.13 * s, -0.79, -6, 0.44, 1.14, 41, steel, 0.06);
    box(world, 5.13 * s, -0.19, -6, 0.14, 0.044, 41, cyan);
    for (let k = 0; k < 53; k++) box(world, s * 5.38, -0.53, 12 - k * 0.69, 0.085, 0.68, 0.28, k % 6 ? dark : amber);
  }
  const nip = group(world, 0, 0, 6);
  const top = drum(nip, 0, 1.05, 0, 1, 4.63, amber, -1);
  drum(nip, 0, -1.04, 0, 1, 4.63, ceramic);
  for (const s of [-1, 1]) {
    box(nip, s * 3.35, 0.24, 0, 1.5, 5.35, 1.84, ceramic, 0.18);
    box(nip, s * 3.35, 0.38, 0.93, 0.99, 4.31, 0.14, dark, 0.06);
    for (let j = 0; j < 8; j++) box(nip, s * 3.35, -1.36 + j * 0.28, 1.02, 0.64, 0.095, 0.08, j < 6 ? cyan : amber);
    shaft(nip, s * 3.35, 3.5, 0, 0.32, 1.3, alloy, 'y');
    box(nip, s * 3.35, 4.34, 0, 1.36, 0.66, 1.72, amber, 0.1);
    badge(nip, s < 0 ? 'RF' : '13', s * 3.35, 1.76, 1.016, 0.89, 0.76);
  }
  const bed = group(world, 0, 0, -11);
  box(bed, 0, -0.51, -3, 9.62, 0.89, 20, dark, 0.1);
  for (let i = 0; i < 37; i++) shaft(bed, 0, -0.16, 3.24 - i * 0.44, 0.21, 8.94, i % 5 ? steel : alloy);
  for (const s of [-1, 1]) {
    box(bed, 4.53 * s, 0.012, -3, 0.34, 0.28, 19, amber, 0.05);
    for (let j = 0; j < 42; j++) box(bed, 4.54 * s, 0.158, 4 - 0.38 * j, 0.31, 0.021, 0.19, dark).rotation.y = 0.36;
  }
  const stages = Array.from({ length: 6 }, (_, i) => {
    const x = (i - 2.5) * 1.61;
    const lift = group(world, x, 0, -0.9);
    drum(lift, 0, -0.54, 0, 0.51, 0.99, six[i]);
    for (const s of [-1, 1]) {
      shaft(lift, 0.61 * s, -2.27, 0, 0.085, 3.29, alloy, 'y');
      box(lift, 0.61 * s, -0.51, 0, 0.19, 0.74, 0.86, dark, 0.07);
    }
    box(world, x, -1.9, -0.9, 1.47, 1.24, 2.1, steel, 0.15);
    box(world, x, 0, -5.99, 1.39, 0.63, 1.07, ceramic, 0.08);
    box(world, x, 0.33, -5.99, 1.23, 0.04, 0.76, six[i]);
    badge(world, `0${i + 1}`, x, 0.353, -5.99, 0.97, 0.52, true);
    const map = surface(g => {
      fillBg(g, six[i]); g.fillStyle = '#ffffff87'; g.fillRect(11, 0, 3, 512);
      g.fillStyle = '#15103040'; g.fillRect(112, 0, 15, 512);
      for (let j = 0; j < 4; j++) {
        g.fillStyle = paper; g.fillRect(26 + 17 * j, (i * 113 + 153 * j) % 470, j % 2 ? 3 : 6, 37 + 29 * j);
      }
    }, 128, 512);
    map.wrapT = T.RepeatWrapping; map.repeat.y = 4.8;
    const geo = new T.PlaneGeometry(1, 1, 1, 144);
    const tape = solid(world, geo, new T.MeshBasicMaterial({ map, side: T.DoubleSide }), 0, 0, 0);
    tape.frustumCulled = false;
    return { lift, map, pos: geo.getAttribute('position') };
  });

  // The contact faces and the printed UVs are in the same paper coordinates.
  // Their local y=0 is the point of contact, including the rubber pads.
  const { radius, stroke, pitch } = arcPrint;
  const outer=radius+stroke/2, inner=radius-5*pitch-stroke/2;
  // A fixed casting rides on a rotary bearing. Only the six sliding shoes
  // telescope as the radial span shortens near the top of the ellipse.
  const centre=(outer+inner)/2, brush=group(bed,0,0,0);
  const shoes=group(brush,0,0,0);
  for(let j=0;j<6;j++){
    const x=(radius-j*pitch-centre)*unitX;
    box(shoes,x,.045,0,stroke*unitX,.09,.123,black,.007).name='Brush | pad '+(j+1);
    box(shoes,x,.118,0,stroke*unitX-.018,.068,.21,alloy,.01);
    box(shoes,x,.155,0,stroke*unitX-.052,.014,.235,j===5?steel:six[j],.005);
  }
  box(brush,0,.203,0,2.36,.097,.27,dark,.02);
  box(brush,0,.344,0,2.43,.2,.38,ceramic,.044);
  box(brush,0,.446,0,2.19,.056,.295,steel,.018);
  for(const s of [-1,1]){
    box(brush,1.165*s,.347,0,.11,.215,.39,amber,.026);
    for(let j=0;j<4;j++)
      box(brush,s*(.51+.125*j),.482,0,.062,.019,.218,alloy).rotation.y=s*.28;
    shaft(brush,s*1.029,.482,0,.048,.024,black,'y');
  }
  const bearing=group(brush,0,0,0);
  shaft(bearing,0,.512,0,.249,.16,dark,'y');
  shaft(bearing,0,.611,0,.208,.075,amber,'y');
  shaft(bearing,0,.864,0,.136,.44,alloy,'y');
  shaft(bearing,0,1.11,0,.198,.125,steel,'y');
  shaft(bearing,0,1.18,0,.153,.022,black,'y');
  shaft(bearing,0,1.195,0,.094,.012,cyan,'y');
  const barWidth=(barPrint.pitch*5+barPrint.w)*unitX;
  const barX=barPrint.x*unitX+barWidth/2;
  const keyHead=group(bed,barX,0,(barPrint.y+barPrint.h/2)*unitY);
  for(let j=0;j<6;j++){
    const x=(j-2.5)*barPrint.pitch*unitX;
    box(keyHead,x,.055,0,barPrint.w*unitX,.11,barPrint.h*unitY,black,.008).name='Die 02 | block '+(j+1);
    box(keyHead,x,.156,0,barPrint.w*unitX,.092,barPrint.h*unitY,alloy,.014);
  }
  box(keyHead,0,.383,0,barWidth+.09,.37,.57,amber,.049);
  box(keyHead,0,.6,0,barWidth-.13,.078,.46,dark,.026);
  badge(keyHead,'02   /   KEY',0,.643,0,2.05,.426,true);
  for(const s of [-1,1]){
    const x=s*2.68;
    shaft(keyHead,x,.752,0,.236,.24,steel,'y');
    shaft(keyHead,x,1.167,0,.156,.6,alloy,'y');
    shaft(keyHead,x,1.567,0,.203,.2,dark,'y');
    shaft(keyHead,x,1.674,0,.127,.026,cyan,'y');
    for(let j=0;j<4;j++)
      box(keyHead,s*(1.64+j*.12),.652,0,.053,.017,.34,amber).rotation.y=.33;
  }
  const sheet = group(bed, 0, 0.1, 0);
  const fronts = [0, 1, 2].map(i => surface(c => proof(c, i)));
  // A signed distance on the sheet controls where the trailing ink ends.
  // Export the exact same moving boundary with the Cycles material.
  const brushPlane=new T.Vector3(0,0,-1);
  const face=new T.ShaderMaterial({
    uniforms:{
      stock:{value:fronts[0]},pigment:{value:fronts[1]},proof:{value:fronts[2]},
      brushPlane:{value:brushPlane},keyDown:{value:0},
    },
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D stock,pigment,proof;
      uniform vec3 brushPlane;
      uniform float keyDown;
      void main(){
        float d=dot(brushPlane,vec3(st,1.));
        vec4 ink=mix(texture2D(stock,st),texture2D(pigment,st),smoothstep(-.003,.003,d));
        gl_FragColor=mix(ink,texture2D(proof,st),keyDown);
        #include <colorspace_fragment>
      }`,
  });
  const check=inspection(world,fronts[2]);
  const page = new T.PlaneGeometry(8, 4.5);
  solid(sheet, page, face, 0, 0.016, 0).rotation.x = -half;
  box(sheet, 0, 0, 0, 8, 0.03, 4.5, ceramic);

  function animate(t: number) {
    const testing=t>=inspectionStart;
    check.root.visible=testing;sheet.visible=!testing;
    cam.near=testing ? .006 : .08;cam.fov=44;
    cam.up.set(0, 1, 0);
    const a = t - 112.3465, { drive, kick, hat, bass } = rhythm(t);
    const buckle = land(t-114.23,0.34), loose = land(t-115.428,1.14);
    const travel = 2.38*a + 0.66*drive + 2.4*land(t-113.891,0.77);
    top.position.y = 1.035 + 0.61*(1-land(t-112.74,.29)) + 0.23*Math.sin(Math.PI*smooth((t-112.74)/.28));
    for (const { wheel, rate } of rollers) wheel.rotation.x = -travel * rate;
    const split = land(t-113.322,.69);
    stages.forEach(({ lift, pos, map }, i) => {
      const h = 0.2 + 0.12 * kick + (0.83 + 0.71 * Math.sin(i * 1.22 - 3.7 * a)) * split
        + 0.52 * (1 - smooth(Math.abs(a-i*.27)/.26));
      lift.position.y = h; map.offset.y = i * 0.124 - travel * 0.22;
      for (let j = 0; j <= 144; j++) {
        const z = -8.77 + 25 * j / 144;
        const spread = smooth((5.28 - z) / 5.42) * (1 - smooth((-z - 6.12) / 2.64));
        const free = i === 5 ? buckle * smooth((4.84-z)/4.91) : 0;
        const flap = free * Math.sin(z*1.24 + t*8);
        const x = (i - 2.5) * (0.62 + 0.99 * spread) + free * (1.85+loose*3) + flap*0.43;
        // Before the misfeed, a short ripple travels up the violet strip to the nip.
        const tremor=i===5 ? .35*smooth((z-6.08)/2.24)*(1-smooth((t-112.59)/.46))*Math.sin(z*2.8-19*a) : 0;
        const y = tremor + h * (1 - smooth(Math.abs(z + 0.9) / 5.08)) + 0.092 * smooth((-z - 6) / 1.9)
          + free * (1.93 + 1.6*loose + 0.62*kick) + 0.89*flap;
        for (let n = 0; n < 2; n++) pos.setXYZ(j * 2 + n, x + (n - 0.5) * (0.618 + 0.19 * spread), y, z);
      }
      pos.needsUpdate = true;
    });
    const send = smooth((t-117.78)/.74);
    const age=t-116.964, sweepDuration=.51, end=age-sweepDuration;
    const turn=Math.PI*smooth(age/sweepDuration);
    const dx=-Math.cos(turn)*unitX, dz=-Math.sin(turn)*unitY;
    const enter=1-smooth(1+age/.235), exit=smooth((end-.035)/.295);
    brush.position.set(centre*dx-6*enter+6*exit,.116+1.12*enter+1.27*smooth(end/.156),
      -arcY+centre*dz-1.55*exit);
    brush.rotation.y=Math.atan2(-dz,dx);
    // Normal to the physical edge through the rainbow's centre in paper UV.
    const span=Math.hypot(dx,dz), nx=dz/span, nz=-dx/span;
    shoes.scale.x=span/unitX;
    if(age<=0||end>=0)brushPlane.set(0,0,end>=0?1:-1);
    else brushPlane.set(8*nx,-4.5*nz,-4*nx+(2.25+arcY)*nz);
    const d=t-117.718;
    keyHead.position.y=.116+1.12*(1-smooth(1+d/.152))+.91*smooth((d-.038)/.158);
    keyHead.position.x=barX-9*(1-smooth((t-117.322)/.288))+10.1*smooth((d-.091)/.356);
    face.uniforms.keyDown.value=Number(d>=0);
    const pageZ=dock-paperTravel(t);
    sheet.position.set(0,.1,pageZ-bed.position.z);
    function aim(x: number, y: number, z: number, tx: number, ty: number, tz: number, roll: number) {
      cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.rotateZ(roll);
    }
    if (testing) {
      check.update(t);
      const [x,y,z,u,v,w,bank,fov]=paperView(returnPose(t,kick));
      const s=smooth((t-inspectionStart)/.18),h=8.2-.22*kick-.62*send;
      cam.up.set(0,0,-1);cam.fov=fov;
      aim(x*s,h+(.116+z-h)*s,pageZ+.01-(y+.01)*s,u*s,.1+(.016+w)*s,pageZ-v*s,.1+(bank-.1)*s);
    } else if (t < 113.121) {
      const u = smooth(a/.775);
      aim(-0.6 + 3.04 * u, 4.16 - 2.43 * u, 12.47 - 2.52 * u + 0.23 * kick, 0, 0.35, 6.46, 0.27 - 0.38 * u);
    } else if (t < 113.891) {
      const u = (t-113.121)/.77;
      cam.up.set(0,0,-1);
      aim(-1.95 + 2.56 * u, 8.88 - 1.98 * u, 2.24 - 4.1 * u, 0, 0.1, 0.45 - 3.7 * u, 0.83 - 1.02 * smooth(u));
    } else if (t < 115.428) {
      const u = smooth((t-113.891)/1.537);
      cam.up.set(0,0,-1);
      aim(1.38+5.41*u,8.82-2.77*u,0.52+3.66*u, 0.94+6.5*u, 0.8+1.55*u,-1.23+0.63*u,0.15-0.43*u+0.03*kick);
    } else if (t < 116.704) {
      const u = (t-116.182)/.648;
      aim(-3.58 + 2.4 * u, 1.88 + 2.93 * u, -2.8 - 3.65 * u, 0, 0.42, -6.42 - 4.57 * u, 0.15 - 0.26 * u);
    } else {
      const u=(t-116.182)/.648;
      aim(-3.58+2.4*u,1.88+2.93*u,-2.8-3.65*u,0,.42,-6.42-4.57*u,.15-.26*u);
      const from=cam.position.clone(),rotation=cam.quaternion.clone();
      const blend=smooth((t-116.704)/.26);
      cam.up.set(0, 0, -1);
      const crane=smooth((t-116.83)/1.55);
      aim(2.28*(1-crane),8.2-.22*kick-.62*send,pageZ+3.68-3.67*crane,0,.1,pageZ,-.13+.23*crane);
      cam.position.lerp(from,1-blend);
      cam.quaternion.slerp(rotation,1-blend);
    }
    rim.color.set('#72eaff').lerp(new T.Color('#ff4025'),buckle);
    rim.intensity = 1.92 + 1.23 * bass + 0.52 * hat + 4*buckle*kick;
    cam.updateProjectionMatrix();
    // Once the sheet fills the image, the reel room is visible only through
    // the cut. Keep the paper and its tools in front at their actual depths.
    renderer.render(t>=transfer?check.root:world, cam);
  }
  return { renderer, animate };
}

let line: ReturnType<typeof makeLine> | undefined;
export function warmPressLine() {
  if (line) return;
  line = makeLine();
  line.animate(112.3465);
}

export function pressLine(c: Ctx, t: number) {
  line ??= makeLine();
  if(t>=transfer)reactor(c,t);
  line.animate(t);
  c.drawImage(line.renderer.domElement, 0, 0);
}
