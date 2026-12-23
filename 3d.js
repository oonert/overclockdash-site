import {THREE, OrbitControls, GLTFLoader, MeshoptDecoder} from './lib/three-viewer.js?v=20261109a';   // Three.js 0.169 and its loaders, bundled

const V = '20261223e', BASE = '3d/';
const FW = { base: 'dist/', v: '2026-12-23a', fw: 'v2' };   // the site's own firmware files (the V2 demo build)
const CLOCKS = ['4runner', 'tacoma', 'lc80'], MODES = [...CLOCKS, 'board'];
const LAYER = 0.0002;   // print layer height, metres
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;

const SCREENS = {
  land: ['clock', 'gauges', 'temp', 'fuel', 'health', 'speed', 'starter'].map(f => 'screens/v2-' + f + '.webp'),
  port: ['clock', 'gauges', 'temp', 'fuel', 'health', 'speed', 'starter'].map(f => 'screens/portrait/v2-' + f + '.webp') };
const TEXT = {
  screen: ['Live screen', 'The real OVERCLOCK firmware, running in your browser and turning through its pages.'],
  sma: ['GPS antenna port', 'Standard SMA screw-on antenna. GPS sets the time and tracks speed and altitude.'],
  oem: ['Factory plug', 'The original clock connector plugs straight in. No cutting or splicing.'],
  terminals: ['Pressure and temp probes', 'One plug for a pressure sender. One plug for up to four temperature probes. The label shows the wire colors.'],
  trans: ['Trans temp', 'A two-wire plug for a transmission temperature sender.'],
  knob: ['Knob', 'The rotary knob plugs in here. It fits only one way.'],
  expansion: ['Expansion', 'A port for add-ons.'],
  serial: ['Serial label', 'The truck model, the serial number and the build date.'],
  ties: ['Zip-tie anchors', 'Loops on the case keep the wiring tidy behind the dash.'],
  U302: ['Coprocessor', 'A second ESP32 that does all the Bluetooth: the Bluetooth OBD2 dongle, solar gear and smart batteries. It also runs the expansion port.'],
  U301: ['Main processor', 'ESP32 with 16 MB flash. Runs the screen, the gauges, the sensors, the logging and WiFi.'],
  U601: ['GPS receiver', 'u-blox M10. Sets the time and tracks speed, heading and altitude.'],
  J601: ['GPS antenna jack', 'Wired to the SMA connector on the case.'],
  F101: ['2 A micro blade fuse', 'Protects the board and the truck. Mounted on the underside.'],
  J705: ['Pressure input', 'A plug-in terminal: 5 V, A− and A+ for a pressure sender. The wires screw into a plug that pushes into the board.'],
  J702: ['Temperature probes', 'A plug-in terminal: 3V3, GND and DATA. Up to four digital temperature probes, wired in parallel on this one port.'],
  J706: ['Trans temp input', 'Two terminals for a transmission temperature sender.'],
  J701: ['Knob connector', 'Plug for the rotary knob that drives the menus.'],
  J704: ['Expansion port', 'A port for add-ons.'],
  U402: ['Motion sensor', 'Gyro and accelerometer for tilt and g-force.'],
  U404: ['Barometer', 'Air pressure for altitude and weather trends.'],
  U401: ['Real-time clock', 'Keeps time with the key off.'],
  J502: ['microSD slot', 'Trip logs and map data.'],
  J501: ['Screen connector', 'Ribbon cable to the display.'],
  P701: ['Factory plug pins', 'The four original clock pins solder here.'],
};
// "Take apart": how far each group slides along the clock, metres
const APART = { screws: .072, bezel: .055, screen: .028, board: 0, case: -.092 };
const GROUP = { screws: 'screws', bezel: 'bezel', lcd_frame: 'screen', lcd_glass: 'screen', ribbon: 'screen', screen: 'screen', pins: 'board' };

/* ---------- renderer and studio light ---------- */
const canvas = $('c'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
function studio() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0x0d0e10 })); s.add(room);
  const box = (x, y, z, w, h, k, tint = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(-1.5, 6, 2.2, 5.5, 3.2, 7);              // overhead softbox
  box(-6, 1.2, 2, 2.6, 5.5, 5, 0xfff4e6);      // left strip
  box(6, 2.2, 0.5, 1.1, 5.5, 6, 0xe8f0ff);     // right strip
  box(3.5, 2.6, -6, 5, 1.1, 7, 0xe8f0ff);      // back edge light
  box(-4, 1, -5.5, 1, 4, 4);
  box(3.2, 1.5, 6.5, 2.6, 4.5, 2.6);           // front fill, off to the right so the face gets a slow fade
  box(-3.5, .6, 6.5, 1.4, 3.5, 1.5);
  box(0, -6, 0, 7, 7, .35);                    // bounce from the table
  return s;
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(studio(), 0.012).texture; scene.environmentIntensity = 2.1;
const rig = new THREE.Group(); scene.add(rig);                       // the lights stay with the viewer, like a turntable
const key = new THREE.DirectionalLight(0xffffff, 3.6); key.position.set(-.16, .34, .2); rig.add(key, key.target);
key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 5; key.shadow.bias = -.0004; key.shadow.normalBias = .0004;
Object.assign(key.shadow.camera, { left: -.17, right: .17, top: .17, bottom: -.17, near: .05, far: .8 });
const edge = new THREE.DirectionalLight(0xdfe9ff, 3); edge.position.set(.25, .2, -.3); rig.add(edge, edge.target);
const camera = new THREE.PerspectiveCamera(28, 1, 0.002, 5);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
controls.autoRotate = !calm; controls.autoRotateSpeed = 0.9;

/* ---------- materials ---------- */
const texLoad = new THREE.TextureLoader(), aniso = renderer.capabilities.getMaxAnisotropy(), texCache = {};
const tex = (src, srgb = true) => texCache[src] || (texCache[src] = new Promise(res => texLoad.load(BASE + src, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; res(t); }, undefined, () => res(null))));
// 3D printed plastic: fine layer lines along the print direction, a little grain, no picture files
function printed(m, slide, bed) {   // bed: the front face was printed on a textured bed
  m.onBeforeCompile = (s) => {
    s.uniforms.uSlide = slide;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uSlide;
      float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
      vec3 c3(vec3 p){float e=.5;return vec3(n3(p+vec3(e,0,0))-n3(p-vec3(e,0,0)),n3(p+vec3(0,e,0))-n3(p-vec3(0,e,0)),0.);}
      vec3 g3(vec3 p){float e=.35,a=n3(p);return vec3(n3(p+vec3(e,0,0))-a,n3(p+vec3(0,e,0))-a,n3(p+vec3(0,0,e))-a)/e;}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      vec3 pw=vec3(vW.xy,vW.z-uSlide); roughnessFactor*=.95+.1*n3(pw*5200.);
      float bed=${bed ? 'smoothstep(-.00012,-.00006,pw.z)*smoothstep(.93,.98,inverseTransformDirection(normalize(vNormal),viewMatrix).z)' : '0.'};
      roughnessFactor=mix(roughnessFactor,.5,bed);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 wn=inverseTransformDirection(normal,viewMatrix);
        float side=1.-abs(wn.z), L=pw.z/${LAYER.toFixed(6)}, fw=fwidth(L);
        float line=cos(6.28318*L)*.42*(1.-smoothstep(.2,.5,fw));
        float vary=(n1(L*.9)-.5)*.07*(1.-smoothstep(.3,1.2,fw))+(n1(L*.05+7.)-.5)*.012;
        wn.z+=(line+vary)*side;
        float gf=length(fwidth(pw))*2600.;
        wn+=g3(pw*2600.)*.03*(1.-smoothstep(.3,1.,gf));
        if(bed>.001){ vec3 q=vec3(pw.xy,0.); float ga=length(fwidth(q));
          vec3 g=c3(q*3600.)*.2*(1.-smoothstep(.5,1.3,ga*3600.))+c3(vec3(q.x*.8-q.y*.6,q.x*.6+q.y*.8,3.)*6100.)*.15*(1.-smoothstep(.5,1.3,ga*6100.));
          wn.xy+=g.xy*bed; }
        normal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => bed ? 'printed-bed' : 'printed';
  return m;
}
const metal = (c, r) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r });
const own = [];   // materials with their own, softer share of the studio light
const soft = (m, k) => { m.envMap = scene.environment; m.envMapIntensity = k; own.push(m); return m; };
const M = { screw: metal(0x2b2b2e, .34), gold: metal(0xf6cf7a, .2), nickel: metal(0xcfc9c0, .24), tin: metal(0xd9d9d6, .26), lcd_frame: metal(0xb9bcc0, .36),
  ptfe: new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: .45 }), coax: new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: .5 }),
  ribbon: new THREE.MeshPhysicalMaterial({ color: 0x8a4a12, roughness: .35, clearcoat: .5 }), lcd_glass: new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }) };
const GLB = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = (f) => GLB.loadAsync(`${BASE}${f}?v=${V}`).then(g => g.scene);

let boardP = null;
function board() {
  return boardP || (boardP = load('board.glb').then(b => {
    const metals = { mat_0: .25, mat_1: .3, mat_2: .3, mat_12: .3, mat_14: .28, mat_18: .38, mat_21: .3, mat_28: .34, mat_33: .4 };
    b.traverse(o => {
      if (!o.isMesh) return; const m = o.material, n = m.name; o.receiveShadow = true; soft(m, n in metals || n === 'mat_34' ? 1.3 : .5);
      if (n in metals) { m.metalness = 1; m.roughness = metals[n]; m.color.multiplyScalar(1.15); }
      else if (n === 'mat_34') { m.metalness = 1; m.roughness = .3; m.color.set(0xe0b25c); }                       // gold pads
      else if (n === 'mat_37') { m.metalness = 0; m.roughness = .36; m.color.setRGB(.006, .05, .022); m.transparent = false; m.depthWrite = true; }   // solder mask
      else if (n === 'mat_35') { m.metalness = 0; m.roughness = .6; m.color.setRGB(.62, .62, .58); }
      else if (n === 'mat_39') { m.roughness = .7; }
      else { m.metalness = 0; m.roughness = Math.min(Math.max(m.roughness, .42), .6); const q = m.color; if (q.g > q.r * 1.4 && q.g > q.b * 1.2) q.setRGB(.012, .2, .045); else q.multiplyScalar(.62); }
    });
    return b;
  }));
}
// the board file's own place, turned into each clock's place
function boardMatrix(k) {
  const a = new THREE.Matrix4().set(-1, 0, 0, -.02898, 0, 1, 0, .01237, 0, 0, -1, -.04961, 0, 0, 0, 1);
  if (k === 'lc80') a.premultiply(new THREE.Matrix4().makeTranslation(-.0036, -.00125, 0));
  if (k === 'tacoma') a.premultiply(new THREE.Matrix4().set(0, -1, 0, -.005265, 1, 0, 0, .060902, 0, 0, 1, .00082, 0, 0, 0, 1));
  return a;
}
const LABEL = { label_pt: 'pt', label_tt: 'tt', label_kn: 'kn', label_ex: 'ex' };
async function buildClock(k) {
  const [src, brd, ao, floor, serial, ...lab] = await Promise.all([load(`clock_${k}.glb`), board(), tex(`tex/ao_${k}.webp?v=${V}`, false), tex(`tex/floor_${k}.webp?v=${V}`), tex(`tex/serial_${k}.webp?v=${V}`), ...Object.values(LABEL).map(n => tex(`tex/${n}.webp?v=${V}`))]);
  const root = new THREE.Group(), parts = {}, info = { root, parts, screen: null, floor: null, slide: {} };
  for (const g in APART) { parts[g] = new THREE.Group(); root.add(parts[g]); info.slide[g] = { value: 0 }; }
  src.updateMatrixWorld(true);
  const list = []; src.traverse(o => { if (o.isMesh) list.push(o); });
  for (const o of list) {
    const n = o.material.name, id = (o.name || o.parent.name).replace(/\.\d+$/, ''), g = GROUP[id] || (n === 'floor' ? null : 'case');
    const mesh = new THREE.Mesh(o.geometry); mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld);
    if (n === 'case') {
      mesh.material = printed(new THREE.MeshPhysicalMaterial({ color: 0x121213, roughness: .38, aoMap: ao, aoMapIntensity: 1, specularIntensity: 1 }), info.slide[g], g === 'bezel');
      mesh.castShadow = mesh.receiveShadow = true;
    } else if (n === 'screen') {
      mesh.material = info.screen = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 1, roughness: .3, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .55, toneMapped: false });
      mesh.position.z += 0; mesh.userData.screen = true;
    } else if (n === 'floor') {
      mesh.material = new THREE.MeshBasicMaterial({ map: floor, transparent: true, depthWrite: false, toneMapped: false }); info.floor = mesh.material; root.add(mesh); continue;
    } else if (n === 'label_serial' || LABEL[n]) {
      mesh.material = new THREE.MeshPhysicalMaterial({ map: n === 'label_serial' ? serial : lab[Object.keys(LABEL).indexOf(n)], roughness: .42 }); soft(mesh.material, .7); mesh.receiveShadow = true;
    } else { mesh.material = M[n] || M.coax; mesh.castShadow = n === 'gold' || n === 'nickel'; mesh.receiveShadow = true; }
    parts[g].add(mesh);
  }
  const b = brd.clone(); const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(boardMatrix(k)); holder.add(b); parts.board.add(holder);
  return info;
}
async function buildBoard() {
  const root = new THREE.Group(); root.add((await board()).clone());
  return { root, parts: { board: root }, screen: null, floor: null, slide: {} };
}

/* ---------- the live firmware on the 3D screen ---------- */
const live = {}, cache = {};
let cur = null, mode = '4runner', screenIdx = 0, back = false, apart = false, amount = 0, showLabels = true, idleTimer, liveTex = null, liveClock = null;
const turned = (m) => m === 'tacoma' ? 'portrait' : 'landscape';
function startLive(m) {
  const o = turned(m);
  if (!live[o]) live[o] = (async () => {
    if (!window.OverclockClock) throw new Error('no firmware');
    const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;opacity:0.001;pointer-events:none;z-index:-1'; host.setAttribute('aria-hidden', 'true'); host.inert = true; document.body.appendChild(host);
    const clk = await OverclockDemoTruck.mount(host, { orientation: o, base: FW.base, v: FW.v, fw: FW.fw, scale: 1, dial: false, storage: null, backlight: false, alerts: { storm: false } });
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    while (clk.skipping()) await wait(60);
    await wait(400);
    // past the safety page; the still pictures show until it is gone, also on a slow phone
    const look = () => { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(clk.canvas, 0, 0, 48, 48); return x.getImageData(0, 0, 48, 48).data; };
    const first = look(), lit = []; for (let i = 0; i < first.length; i += 4) if (first[i] + first[i + 1] + first[i + 2] > 120) lit.push(i);
    const same = () => { const d = look(); let n = 0; for (const i of lit) if (Math.abs(d[i] - first[i]) + Math.abs(d[i + 1] - first[i + 1]) + Math.abs(d[i + 2] - first[i + 2]) < 60) n++; return n / (lit.length || 1); };
    clk.click(); for (let i = 0; i < 300 && same() > .25; i++) await wait(200);
    await wait(900);
    const t = new THREE.CanvasTexture(clk.canvas); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return { clk, t };
  })();
  return live[o];
}
async function still(i) {
  if (!cur || !cur.screen || liveClock) return;
  const list = SCREENS[mode === 'tacoma' ? 'port' : 'land'], me = cur; screenIdx = (i + list.length) % list.length;
  const t = await tex(list[screenIdx]); if (t && !liveClock && me === cur) { cur.screen.emissiveMap = t; cur.screen.needsUpdate = true; }
}
async function goLive(m) {
  for (const k in live) live[k].then(x => x.clk.pause()).catch(() => {});
  liveClock = null; liveTex = null;
  if (m === 'board') return;
  try {
    const { clk, t } = await startLive(m); if (mode !== m) return;
    clk.resume(); liveClock = clk; liveTex = t; cur.screen.emissiveMap = t; cur.screen.needsUpdate = true;
  } catch (e) { console.warn('live firmware unavailable, showing still screens', e); }
}
const PAGES = ['Clock', 'Gauges', 'Temp', 'Fuel', 'Health', 'Speed', 'Solar', 'Starter', 'Maint']; let page = 0;
setInterval(() => { if (document.hidden) return; if (liveClock) { if (!(liveClock.skipping && liveClock.skipping())) liveClock.goto(PAGES[page++ % PAGES.length]); } else still(screenIdx + 1); }, 2500);

/* ---------- camera ---------- */
const boxOf = (info) => { const b = new THREE.Box3(); for (const g in info.parts) b.expandByObject(info.parts[g]); return b; };
function frame(dir, keep) {
  const box = boxOf(cur), c = box.getCenter(new THREE.Vector3());
  dir = (keep ? camera.position.clone().sub(controls.target) : dir.clone()).normalize();
  // fit the eight corners of the box to the stage, not a sphere round it
  const f = dir.clone().negate(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * camera.aspect; let d = 0; const p = new THREE.Vector3();
  for (let i = 0; i < 8; i++) { p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); const z = p.dot(f); d = Math.max(d, Math.abs(p.dot(r)) / th - z, Math.abs(p.dot(u)) / tv - z); }
  d *= 1.03;
  controls.target.copy(c); camera.position.copy(c).add(dir.multiplyScalar(d));
  controls.minDistance = d * .28; controls.maxDistance = d * 2.2; camera.near = d / 60; camera.far = d * 10; camera.updateProjectionMatrix(); controls.update();
  rig.position.copy(c);
}
const homeDir = () => mode === 'board' ? (back ? new THREE.Vector3(.35, -1, -.55) : new THREE.Vector3(.35, 1, .55)) : apart ? new THREE.Vector3(-1, .42, .62) : back ? new THREE.Vector3(.62, .5, -1) : new THREE.Vector3(-.62, .34, 1);

/* ---------- show one model ---------- */
async function show(m) {
  mode = m; back = apart = false; amount = 0; hideCard();
  for (const b of MODES) $('m-' + b).setAttribute('aria-pressed', String(b === m));
  $('apart').hidden = m === 'board'; $('soon').hidden = m !== 'lc80'; words();
  $('loading').hidden = false; $('loading').textContent = 'Loading the model...';
  if (!cache[m]) cache[m] = m === 'board' ? buildBoard() : buildClock(m);
  let info; try { info = await cache[m]; } catch (e) { delete cache[m]; if (m === 'board' || !cur) boardP = null; if (mode === m) $('loading').textContent = 'The model did not load. Reload the page to try again.'; console.error(e); return; }
  if (mode !== m) return;
  if (cur) scene.remove(cur.root); cur = info; scene.add(info.root); slide(0);
  $('loading').hidden = true; liveClock = null; liveTex = null; screenIdx = 0; still(0);
  frame(homeDir()); buildDots(); goLive(m);
}
function slide(a) {
  amount = a; if (!cur) return;
  for (const g in cur.slide) { cur.parts[g].position.z = APART[g] * a; cur.slide[g].value = APART[g] * a; }
  if (cur.floor) cur.floor.opacity = Math.max(0, 1 - a * 2.5) * .9;
}
function words() {
  $('flip').textContent = mode === 'board' ? (back ? 'Show top' : 'Show bottom') : (back ? 'Show front' : 'Show back');
  $('apart').textContent = apart ? 'Assemble' : 'Take apart'; $('apart').setAttribute('aria-pressed', String(apart));
}
let anim = 0;
function takeApart() {
  apart = !apart; back = false; words(); hideCard(); pauseSpin();
  const from = amount, to = apart ? 1 : 0, t0 = performance.now(), dur = calm ? 1 : 900, id = ++anim, me = cur, dir0 = camera.position.clone().sub(controls.target).normalize(), dir1 = homeDir().normalize();
  const step = (now) => {
    if (id !== anim || me !== cur) return;
    const k = Math.min(1, Math.max(0, (now - t0) / dur)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    slide(from + (to - from) * e); frame(dir0.clone().lerp(dir1, e)); if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- dots ---------- */
let LABELS = {}, dots = []; const dotsEl = $('dots'), card = $('card');
function buildDots() {
  dotsEl.innerHTML = ''; dots = [];
  for (const l of (LABELS[mode] || [])) {
    const b = document.createElement('button'), t = TEXT[l.id] || [l.id, '']; b.className = 'dot'; b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-label', t[0]); b.title = t[0];
    b.onclick = (e) => { e.stopPropagation(); openCard(l.id, b); }; dotsEl.appendChild(b);
    dots.push({ el: b, p: new THREE.Vector3(...l.p), n: new THREE.Vector3(...l.n), g: l.g || (mode === 'board' ? '' : 'case') });
  }
  dotsEl.hidden = !showLabels;
}
function openCard(id, btn) {
  const t = TEXT[id] || [id, '']; $('ct').textContent = t[0]; $('cb').textContent = t[1];
  $('cr').textContent = /^[A-Z]+\d+$/.test(id) ? 'Board reference ' + id : '';
  card.hidden = false; dots.forEach(d => d.el.setAttribute('aria-expanded', String(d.el === btn))); pauseSpin();
}
function hideCard() { card.hidden = true; dots.forEach(d => d.el.setAttribute('aria-expanded', 'false')); }
$('cardx').onclick = hideCard;
const v = new THREE.Vector3(), toCam = new THREE.Vector3(), wp = new THREE.Vector3();
function placeDots() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const d of dots) {
    wp.copy(d.p); if (d.g) wp.z += (APART[d.g] || 0) * amount;
    v.copy(wp).project(camera); toCam.copy(camera.position).sub(wp).normalize();
    const away = !(toCam.dot(d.n) > .16 && v.z < 1);
    d.el.style.left = ((v.x + 1) / 2 * w) + 'px'; d.el.style.top = ((1 - v.y) / 2 * h) + 'px';
    if (away !== d.away) { d.away = away; d.el.classList.toggle('away', away); d.el.tabIndex = away ? -1 : 0; }
  }
}

/* ---------- buttons ---------- */
function pauseSpin() { controls.autoRotate = false; clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (card.hidden && !apart) controls.autoRotate = !calm; }, 9000); }
controls.addEventListener('start', () => { pauseSpin(); $('hint').style.opacity = 0; });
$('flip').onclick = () => { back = !back; if (apart) { apart = false; anim++; slide(0); } if (cur) frame(homeDir()); words(); hideCard(); pauseSpin(); };
$('apart').onclick = takeApart;
$('reset').onclick = () => { back = apart = false; anim++; slide(0); if (cur) frame(homeDir()); words(); hideCard(); };
$('labels').onclick = (e) => { showLabels = !showLabels; dotsEl.hidden = !showLabels; e.currentTarget.textContent = showLabels ? 'Hide labels' : 'Show labels'; e.currentTarget.setAttribute('aria-pressed', String(showLabels)); if (!showLabels) hideCard(); };
for (const m of MODES) $('m-' + m).onclick = () => { if (location.hash !== '#' + m) history.replaceState(null, '', '#' + m); show(m); };
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) hideCard(); });

let sized = false;
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (cur && !sized) frame(homeDir()); sized = !!cur; }
new ResizeObserver(resize).observe(stage); resize();
let lastTex = 0;
function draw(now) {
  controls.update();
  const az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z); rig.rotation.y = az; scene.environmentRotation.y = az; for (const m of own) m.envMapRotation.y = az;
  if (liveTex && now - lastTex > 33) { liveTex.needsUpdate = true; lastTex = now; }
  renderer.render(scene, camera); if (showLabels) placeDots();
}
renderer.setAnimationLoop(draw);
window.viewer3d = { camera, controls, ready: () => !!cur && !!cur.screen, spin: (on) => { controls.autoRotate = on; } };
LABELS = await (await fetch(BASE + 'labels.json?v=' + V)).json();
const fromHash = () => MODES.includes(location.hash.slice(1)) ? location.hash.slice(1) : null;
addEventListener('hashchange', () => { const h = fromHash(); if (h && h !== mode) show(h); });
show(fromHash() || '4runner');
