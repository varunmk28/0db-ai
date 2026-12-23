import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { N, getForm } from './forms.js';
import { level, calm } from './level.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const RIPS = 6;

const TONES = {
  light: { bg: '#dfdee6', pale: '#efeef5', hemi: 2.1, key: 1.75, env: 0.0 },
  dark: { bg: '#04282b', pale: '#46757a', hemi: 0.8, key: 2.3, env: 0.3 },
};
for (const t of Object.values(TONES)) { t.bgC = new THREE.Color(t.bg); t.paleC = new THREE.Color(t.pale); }

const VERT = /* glsl */ `
attribute vec3 iPos; attribute vec3 iScl; attribute vec3 iRot; attribute vec4 iMix;
uniform float uTime, uWall, uLevel, uPush;
uniform vec3 uPtr, uPtrW;
uniform vec4 uRip[${RIPS}];
varying float vTint, vGlow, vAo, vHeat;
varying vec2 vCell;
mat3 rotE(vec3 r){
  float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z);
  return mat3(c*e, a*f+b*d*e, b*f-a*d*e, -c*f, a*e-b*d*f, b*e+a*d*f, d, -b*c, a*c);
}
vec3 cell(vec3 p){
  float k = p.z + .5, id = fract(sin(dot(iPos.xy, vec2(12.98,78.23)))*43758.5);
  vec3 c = iPos, s = iScl, r = iRot;
  float hot = clamp(-iMix.y, 0., 1.);
  float wave = 0.;
  for (int i=0;i<${RIPS};i++){
    float age = uTime - uRip[i].z;
    if (age > 0. && age < 3.2){
      float q = (distance(c.xy, uRip[i].xy) - age*8.) / .95;
      wave += exp(-q*q) * uRip[i].w * exp(-age*1.5);
    }
  }
  float d = distance(c.xy, uPtr.xy);
  wave += exp(-d*d/3.4) * uLevel * (.6+.4*sin(d*3.2 - uTime*10.)) * 1.25;
  wave *= uWall;
  s.z += wave * (.75 + .6*id);
  float taper = max(iMix.x, smoothstep(.04,.3,wave));
  p.x *= mix(1., mix(1., .06, k), taper);
  c += hot * vec3(sin(uTime*1.9+id*40.), cos(uTime*2.3+id*71.), sin(uTime*1.7+id*23.)) * .13;
  r += hot * vec3(sin(uTime*.9+id*9.), cos(uTime*.7+id*17.), sin(uTime*.8+id*5.)) * .6;
  float pulse = 0.;
  if (iMix.w >= 0.){
    float ph = fract(iMix.w) - fract(uTime*.32 + floor(iMix.w)*.137);
    pulse = pow(max(0., cos(ph*6.2832)), 26.);
    s *= 1. + pulse*.9;
  }
  vec3 q = vec3(p.x*s.x, p.y*s.y, (p.z + .5*uWall)*s.z);
  vec3 wc = (modelMatrix * vec4(c,1.)).xyz;
  vec2 dv = wc.xy - uPtrW.xy;
  vec3 push = vec3(dv/(length(dv)+.001) * exp(-dot(dv,dv)/3.) * uPush * (.4+id), 0.);
  mat3 mm = mat3(modelMatrix);
  c += transpose(mm) * push / max(dot(mm[0],mm[0]), .0001);
  vTint = iMix.y; vGlow = iMix.z + pulse*1.7; vHeat = clamp(wave*1.15, 0., 1.);
  vAo = mix(1., mix(.66, 1., smoothstep(0., .8, k)), uWall * smoothstep(.08,.6,s.z));
  vCell = c.xy;
  return c + rotE(r) * q;
}
`;

export class Chamber {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.small = Math.min(innerWidth, innerHeight) < 600;
    this.dpr = Math.min(devicePixelRatio || 1, this.small ? 2 : 1.75);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 1, 80);
    this.camera.position.z = 24;
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();

    this.hemi = new THREE.HemisphereLight('#ffffff', '#b9b6cc', 1);
    this.key = new THREE.DirectionalLight('#fffaf4', 2.4);
    this.key.position.set(-11, 13, 13);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(this.small ? 1024 : 2048);
    Object.assign(this.key.shadow.camera, { left: -15, right: 15, top: 12, bottom: -12, near: 2, far: 50 });
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.05;
    this.key.shadow.radius = 5;
    this.scene.add(this.hemi, this.key);

    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.glowLight = new THREE.PointLight('#00cdb7', 0, 9, 1.6);
    this.group.add(this.glowLight);

    this.u = {
      uTime: { value: 0 }, uWall: { value: 1 }, uLevel: { value: 0 }, uPush: { value: 0 }, uDim: { value: 0 },
      uPtr: { value: new THREE.Vector3(99, 99, 0) }, uPtrW: { value: new THREE.Vector3(99, 99, 0) },
      uRip: { value: Array.from({ length: RIPS }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uBg: { value: new THREE.Color(TONES.light.bg) }, uPale: { value: new THREE.Color(TONES.light.pale) },
      uTeal: { value: new THREE.Color('#00cdb7') }, uHot: { value: new THREE.Color('#ff6a4d') },
    };
    this.build();

    this.keys = [];
    this.f = 0;
    this.intro = 1;
    this.cur = { x: 0, y: 0, rx: 0, ry: 0, s: 1, wall: 1, dim: 0, tone: 0, free: 0 };
    this.snapView = { ...this.cur };
    this.ptr = new THREE.Vector2(0, 0);
    this.ptrS = new THREE.Vector2(0, 0);
    this.drag = 0; this.dragV = 0;
    this.ripI = 0;
    this.time = 0;
    this.ft = 16; this.slow = 0;
    this.v3 = new THREE.Vector3();
    this.inv = new THREE.Matrix4();
    this.resize();
  }

  build() {
    const box = new RoundedBoxGeometry(1, 1, 1, 1, 0.045);
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.index = box.index;
    g.setAttribute('position', box.attributes.position);
    g.setAttribute('normal', box.attributes.normal);
    g.setAttribute('uv', box.attributes.uv);
    g.instanceCount = N;
    this.st = { p: new Float32Array(N * 3), s: new Float32Array(N * 3), r: new Float32Array(N * 3), m: new Float32Array(N * 4) };
    this.snap = { p: new Float32Array(N * 3), s: new Float32Array(N * 3), r: new Float32Array(N * 3), m: new Float32Array(N * 4) };
    const at = (n, a, k) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.attrs = [at('iPos', this.st.p, 3), at('iScl', this.st.s, 3), at('iRot', this.st.r, 3), at('iMix', this.st.m, 4)];
    this.delay = new Float32Array(N);
    this.dir = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.delay[i] = 0.65 * (i / N) + 0.35 * Math.random();
      const a = Math.random() * 6.283, z = Math.random() * 2 - 1, q = Math.sqrt(1 - z * z);
      this.dir[i * 3] = Math.cos(a) * q; this.dir[i * 3 + 1] = Math.sin(a) * q; this.dir[i * 3 + 2] = z;
    }

    const hook = (m, frag) => {
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\n' + VERT)
          .replace('#include <begin_vertex>', 'vec3 transformed = cell(position);');
        if (frag) frag(sh);
      };
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true });
    hook(mat, (sh) => {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying float vTint, vGlow, vAo, vHeat; varying vec2 vCell;
          uniform vec3 uBg, uPale, uTeal, uHot; uniform float uDim, uWall;`)
        .replace('#include <color_fragment>', `
          vec3 base = mix(uPale, uTeal, clamp(vTint,0.,1.));
          base = mix(base, uHot, clamp(-vTint,0.,1.));
          base = mix(base, uHot, vHeat * .9);
          diffuseColor.rgb = base * vAo;
          totalEmissiveRadiance += uTeal * vGlow * .55 + uHot * vHeat * .16;`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float edge = smoothstep(9.6, 13.4, abs(vCell.x)) * .6 + smoothstep(5.4, 9., -vCell.y) * .8;
          float fog = clamp(uWall * edge, 0., 1.);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uBg, max(uDim, fog));`);
    });
    const depth = new THREE.MeshDepthMaterial();
    hook(depth);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.customDepthMaterial = depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
  }

  resize() {
    const w = innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.w = w; this.h = h;
    this.aspect = w / h;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.visH = 2 * 24 * Math.tan((14 * Math.PI) / 180);
    this.visW = this.visH * this.aspect;
    this.measure();
    this.dirty = true;
  }

  // Sections declare which form they want; scroll position decides the blend.
  setKeys(els, first) {
    if (this.keys.length || first) {
      for (const k of ['p', 's', 'r', 'm']) this.snap[k].set(this.st[k]);
      this.snapView = { ...this.cur };
      this.intro = calm() ? 1 : 0;
    }
    this.keys = els.map((el) => ({ el, spot: el.querySelector('.spot') || el.parentElement.querySelector(':scope > .pinned .spot'), pin: el.classList.contains('mark'), form: el.dataset.form, at: el.dataset.at || 'center', tone: el.dataset.tone === 'dark' ? 1 : 0, dim: +(el.dataset.dim || 0) }));
    this.f = -1;
    this.drag = this.dragV = 0;
    if (first) this.boot();
    this.measure();
    this.dirty = true;
    // Build the page's forms while the browser is idle, so scrolling never waits for one
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60)), queue = [...new Set(this.keys.map((k) => k.form))];
    const next = () => { const f = queue.shift(); if (f) { getForm(f, this.aspect); idle(next); } };
    idle(next);
  }

  // First paint: a loud room that goes quiet
  boot() {
    const k = this.keys[0];
    if (!k) return;
    const f = getForm(k.form, this.aspect), src = f.isWall ? f : getForm('noise', this.aspect);
    for (const a of ['p', 's', 'r', 'm']) this.snap[a].set(src[a]);
    if (f.isWall) for (let i = 0; i < N; i++) {
      const l = Math.pow(Math.random(), 1.6) * Math.min(1, 0.12 + f.s[i * 3 + 2]); // words stay readable through the noise
      this.snap.s[i * 3 + 2] = 0.3 + l * 2.2;
      this.snap.m[i * 4] = 1; this.snap.m[i * 4 + 1] = -l; this.snap.m[i * 4 + 2] = 0;
    }
    this.snapView = this.view(k);
  }

  measure() {
    const y = scrollY;
    for (const k of this.keys) {
      k.top = k.el.getBoundingClientRect().top + y;
      const r = k.spot?.getBoundingClientRect();
      k.box = r && r.height ? { y: r.top + r.height / 2 + y, h: r.height } : null;
      if (k.box && k.pin) {
        // A slot inside a sticky panel: keep its place in the panel, and the panel's range of travel
        const p = k.spot.closest('.pinned').getBoundingClientRect(), s = k.el.parentElement.getBoundingClientRect();
        k.box.y = r.top + r.height / 2 - p.top;
        k.box.from = s.top + y; k.box.to = s.bottom + y - p.height;
      }
    }
  }

  view(k) {
    const f = getForm(k.form, this.aspect), v = f.view, wide = this.aspect > 1;
    const o = { rx: v.rx, ry: v.ry, s: v.s, free: v.free, wall: f.isWall ? 1 : 0, dim: k.dim, tone: k.tone, x: 0, y: v.y || 0 };
    if (f.isWall) return o;
    if (wide) {
      const fit = clamp(this.visW / 20, 0.62, 1.12);
      o.s *= fit;
      if (f.wide && k.at !== 'center') o.s *= 0.7;
      o.x = { right: f.wide ? 0.212 : 0.225, left: -0.225, center: 0 }[k.at] * this.visW + (k.at === 'center' ? (v.x || 0) * fit : 0);
    } else {
      // Phones: the form sits in its slot in the page and scrolls with it
      o.s *= f.wide ? this.visW / 6.1 : this.visW / 8.3;
      if (k.box) {
        const cy = k.box.y + (k.pin ? Math.min(Math.max(k.box.from, scrollY), k.box.to) : 0) - scrollY;
        o.s *= Math.min(1, (k.box.h / this.h) * 2.4);
        o.y = v.y * 0.4 - (cy / this.h - 0.5) * this.visH;
      } else o.y += this.visH * 0.235;
    }
    return o;
  }

  ripple(cx, cy, strength = 1) {
    if (calm()) return;
    this.onForm(cx, cy, this.v3);
    this.u.uRip.value[this.ripI].set(this.v3.x, this.v3.y, this.time, strength);
    this.ripI = (this.ripI + 1) % RIPS;
  }

  toWorld(cx, cy, out) {
    return out.set((cx / this.w - 0.5) * this.visW, -(cy / this.h - 0.5) * this.visH, 0);
  }

  // Where the pointer's ray meets the form's own plane, in the form's coordinates
  onForm(cx, cy, out) {
    const o = (this.ro ||= new THREE.Vector3()).copy(this.camera.position).applyMatrix4(this.inv);
    this.toWorld(cx, cy, out).applyMatrix4(this.inv).sub(o);
    return out.multiplyScalar(Math.abs(out.z) > 1e-4 ? -o.z / out.z : 1).add(o);
  }

  // Screen position of a named point on the current form
  anchor(form, name) {
    const a = getForm(form, this.aspect).anchors[name];
    if (!a) return null;
    this.v3.set(a[0], a[1], a[2]).applyMatrix4(this.group.matrixWorld).project(this.camera);
    return { x: (this.v3.x * 0.5 + 0.5) * this.w, y: (-this.v3.y * 0.5 + 0.5) * this.h };
  }
  weight(form) {
    if (!this.keys.length) return 0;
    const i = Math.floor(this.f), t = this.f - i;
    const a = this.keys[i], b = this.keys[Math.min(i + 1, this.keys.length - 1)];
    return ((a?.form === form ? 1 - t : 0) + (b?.form === form ? t : 0)) * (this.intro < 1 ? ease(clamp(this.intro * 2 - 1)) : 1);
  }

  target() {
    const y = scrollY, K = this.keys;
    let f = 0;
    for (let i = 1; i < K.length; i++) {
      const p = clamp((y + this.h * 0.9 - K[i].top) / (this.h * 0.85));
      if (p <= 0) break;
      f = i - 1 + p;
    }
    return Math.min(f, K.length - 1);
  }

  compose(i, t) {
    const K = this.keys, A = getForm(K[i].form, this.aspect), B = getForm(K[Math.min(i + 1, K.length - 1)].form, this.aspect);
    const { p, s, r, m } = this.st, S = this.snap, still = A === B || t <= 0 || t >= 1;
    const intro = this.intro, busy = intro < 1, base = t >= 1 ? B : A;
    const arc = A.isWall && B.isWall ? 0 : 1.5;
    for (let n = 0; n < N; n++) {
      const a3 = n * 3, a4 = n * 4, dl = this.delay[n];
      let e = 0, bow = 0;
      if (!still) {
        e = ease(clamp(t * 1.6 - dl * 0.6));
        bow = Math.sin(e * Math.PI) * arc;
      }
      let q = 1, bq = 0;
      if (busy) { q = ease(clamp(intro * 1.7 - dl * 0.7)); bq = Math.sin(q * Math.PI) * this.introArc; }
      for (let c = 0; c < 3; c++) {
        const j = a3 + c, w = this.dir[j];
        let P = still ? base.p[j] : mix(A.p[j], B.p[j], e) + w * bow;
        let Q = still ? base.s[j] : mix(A.s[j], B.s[j], e);
        let R = still ? base.r[j] : mix(A.r[j], B.r[j], e) + w * bow * 0.9;
        if (busy) { P = mix(S.p[j], P, q) + w * bq; Q = mix(S.s[j], Q, q); R = mix(S.r[j], R, q) + w * bq; }
        p[j] = P; s[j] = Q; r[j] = R;
      }
      for (let c = 0; c < 4; c++) {
        const j = a4 + c;
        let M = still ? base.m[j] : mix(A.m[j], B.m[j], e);
        if (busy) M = mix(S.m[j], M, q);
        m[j] = M;
      }
    }
    for (const a of this.attrs) a.needsUpdate = true;
  }

  frame(dt) {
    if (!this.keys.length) return;
    dt = Math.min(dt, 0.05);
    const still = calm();
    this.time += still ? 0 : dt;
    const tf = this.target(), pf = this.f;
    this.f = this.f < 0 || still ? tf : Math.abs(tf - this.f) < 0.0008 ? tf : this.f + (tf - this.f) * (1 - Math.exp(-dt * 9));
    const i = Math.min(Math.floor(this.f), this.keys.length - 1), t = this.f - i;
    if (this.intro < 1) {
      this.introArc = this.snapView.wall && this.cur.wall ? 0 : 1.6;
      this.intro = Math.min(1, this.intro + dt / 1.7);
      this.dirty = true;
    }
    if (this.dirty || this.f !== pf) { this.compose(i, t); this.dirty = false; }

    // View: blend the two sections' camera moves
    const a = this.view(this.keys[i]), b = this.view(this.keys[Math.min(i + 1, this.keys.length - 1)]), e = ease(clamp(t)), c = this.cur;
    const q = ease(clamp(this.intro));
    for (const k in c) { const v = mix(a[k], b[k], k === 'tone' ? ease(clamp(t * 2 - 0.5)) : e); c[k] = this.intro < 1 ? mix(this.snapView[k] ?? v, v, q) : v; }

    const sm = 1 - Math.exp(-dt * 4.5);
    this.ptrS.lerp(this.ptr, sm);
    if (!this.dragging) { this.drag += this.dragV * dt; this.dragV *= Math.exp(-dt * 2.4); this.drag *= Math.exp(-dt * 0.5); }
    const px = still ? 0 : this.ptrS.x, py = still ? 0 : this.ptrS.y, g = this.group;
    const drift = still ? 0 : Math.sin(this.time * 0.35) * 0.05 * (1 - c.wall);
    g.rotation.set(c.rx + py * c.free * 0.5 + (c.wall ? py * 0.02 * c.wall : 0), c.ry + px * c.free + px * 0.035 * c.wall + this.drag + drift, 0);
    g.position.set(c.x - px * 0.25 * c.wall, c.y + (c.wall ? 0 : drift), 0);
    g.scale.setScalar(c.s);
    g.updateMatrixWorld();
    this.inv.copy(g.matrixWorld).invert();

    const U = this.u;
    U.uTime.value = this.time;
    U.uWall.value = c.wall; U.uDim.value = c.dim;
    const lv = still ? 0 : level.v;
    U.uLevel.value += (lv * c.wall - U.uLevel.value) * (1 - Math.exp(-dt * 8));
    U.uPush.value += (lv * 0.9 * (1 - c.wall) - U.uPush.value) * (1 - Math.exp(-dt * 7));
    if (this.ptrPx) {
      this.toWorld(this.ptrPx[0], this.ptrPx[1], this.v3);
      U.uPtrW.value.lerp(this.v3, 1 - Math.exp(-dt * 14));
      this.onForm(this.ptrPx[0], this.ptrPx[1], this.v3);
      if (U.uPtr.value.x > 90) U.uPtr.value.copy(this.v3);
      U.uPtr.value.lerp(this.v3, 1 - Math.exp(-dt * 14));
    }

    const L = TONES.light, D = TONES.dark, k = c.tone;
    U.uBg.value.lerpColors(L.bgC, D.bgC, k);
    U.uPale.value.lerpColors(L.paleC, D.paleC, k);
    this.renderer.setClearColor(U.uBg.value);
    this.hemi.intensity = mix(L.hemi, D.hemi, k);
    this.key.intensity = mix(L.key, D.key, k);
    this.scene.environmentIntensity = mix(L.env, D.env, k);
    const spot = this.aspect > 1 ? [6.0, 0.7] : [0.6, 3.6];
    this.glowLight.position.set(spot[0], spot[1], 1.7);
    this.glowLight.intensity = (this.keys[i].form === 'wall' ? 1 - e : 0) * 9 * (0.85 + 0.15 * Math.sin(this.time * 1.4));

    this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }

  // Trade pixels, then shadows, for frame rate on slower machines
  adapt(dt) {
    this.ft = mix(this.ft, dt * 1000, 0.06);
    if (this.time < 3) return;
    this.slow = this.ft > 27 ? this.slow + 1 : 0;
    if (this.slow < 50) return;
    this.slow = 0;
    if (this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.4); this.resize(); }
    else if (this.key.shadow.mapSize.x > 512) {
      this.key.shadow.mapSize.setScalar(512);
      this.key.shadow.map?.dispose(); this.key.shadow.map = null;
    }
  }
}
