// A cut-away road that can be broken, rewound and repaired. It illustrates each cause; it is not a measurement.
{
const S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = S(0, 1, x - i), v = S(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const cell = (x, y) => { let a = 9, b = 9; const i = Math.floor(x), j = Math.floor(y); for (let m = -1; m < 2; m++) for (let n = -1; n < 2; n++) { const d = Math.hypot(i + m + hash(i + m, j + n) - x, j + n + hash(j + n, i + m + 7) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; };
const X = 5, Z = 3, NX = 150, NZ = 80, TH = .36, BASE = -1.25, BOTTOM = -2.5;
const SHAPE = {
  drainage: { cx: 1.5, cz: 2.2, rx: 1.9, rz: 1.6, sag: .16, wet: 1 }, joint: { cx: .8, cz: 1.4, rx: .75, rz: 3.4, sag: .08, wet: .7 },
  edge: { cx: 3, cz: 1.8, rx: 1.5, rz: 2.3, sag: .04, wet: .1 }, settlement: { cx: .4, cz: 1.8, rx: 2.4, rz: 2, sag: .55, wet: .2 },
  fatigue: { cx: .2, cz: 1.9, rx: 1.7, rz: 1.5, sag: .12, wet: .15 }, utility: { cx: -.2, cz: 1.8, rx: .95, rz: 2.6, sag: .3, wet: .4 },
  undetermined: { cx: .3, cz: 2, rx: 1.4, rz: 1.3, sag: .06, wet: 0 } };

class RoadScene {
  constructor(canvas) {
    const T = THREE; this.canvas = canvas; this.cause = 'drainage'; this.dmg = 1; this.tDmg = 1; this.patch = 0; this.fixed = false; this.marks = 0;
    this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; this.yaw = -.42; this.pitch = .5; this.vyaw = 0;
    // Render scale starts modest and drops further if frames run slow. Scroll moves the camera.
    this.q = Math.min(devicePixelRatio || 1, 1.25); this.scroll = this.sc = this.page = this.pg = 0; this.nf = this.slow = 0;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.25;
    const s = this.s = new T.Scene(); s.background = new T.Color('#0d0f16'); s.fog = new T.Fog('#0d0f16', 16, 46);
    this.cam = new T.PerspectiveCamera(36, 1, .1, 100);
    s.add(new T.HemisphereLight('#b9c8e6', '#2a2024', 1.15));
    const key = new T.DirectionalLight('#fff2dd', 2.3); key.position.set(-4, 9, 7); s.add(key);
    this.red = new T.PointLight('#ff2338', 0, 26, 1.4); this.blue = new T.PointLight('#2467ff', 0, 26, 1.4); s.add(this.red, this.blue);
    this.world = new T.Group(); s.add(this.world);
    const grain = (base, dots, n, size) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.beginPath(); g.ellipse(hash(i, 1) * 256, hash(i, 2) * 256, size * (.4 + hash(i, 3)), size * (.3 + hash(i, 4) * .7), hash(i, 5) * 3, 0, 7); g.fill(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; };
    // Top surface
    const g = this.top = new T.PlaneGeometry(1, 1, NX, NZ), n = (NX + 1) * (NZ + 1); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
    const uv = g.attributes.uv; this.pre = [];
    for (let k = 0; k < n; k++) { const x = -X + 2 * X * (k % (NX + 1)) / NX, z = -Z + 2 * Z * Math.floor(k / (NX + 1)) / NZ; uv.setXY(k, x / 2, z / 2); this.pre.push([x, z, noise(x * 1.7 + 9, z * 1.7), noise(x * 7, z * 7), cell(x * 2.1 + 3, z * 2.1)]); }
    this.topMat = new T.MeshStandardMaterial({ map: grain('#d8d8dc', ['#ffffff', '#a9aab2', '#8d8e98', '#eeeef2'], 1500, 2.2), vertexColors: true, roughness: .5, metalness: .12 });
    this.world.add(new T.Mesh(g, this.topMat));
    // Cut faces: asphalt, base, subgrade
    const mat = (m) => new T.MeshStandardMaterial({ map: m, vertexColors: true, roughness: .92, side: T.DoubleSide });
    const mats = [mat(grain('#3b3d46', ['#24252c', '#555863', '#6f7280'], 900, 3)), mat(grain('#8b7a69', ['#b3a594', '#6b5c4f', '#cbbfae', '#544a42'], 420, 9)), mat(grain('#6e452f', ['#7f5239', '#5b3725', '#8c6147'], 700, 4))];
    this.faces = [];
    for (const [side, N] of [['f', NX], ['l', NZ], ['r', NZ]]) for (let L = 0; L < 3; L++) {
      const q = new T.PlaneGeometry(1, 1, N, 4); q.setAttribute('color', new T.BufferAttribute(new Float32Array(q.attributes.position.count * 3), 3)); this.world.add(new T.Mesh(q, mats[L])); this.faces.push({ side, N, L, g: q });
    }
    // Ground pool, water, chalk, rubble
    const floor = new T.Mesh(new T.CircleGeometry(40, 48), new T.MeshStandardMaterial({ color: '#171a24', roughness: .32, metalness: .55 })); floor.rotation.x = -Math.PI / 2; floor.position.y = BOTTOM - .02; s.add(floor);
    this.water = new T.Mesh(new T.PlaneGeometry(1, 1, 90, 50), new T.MeshStandardMaterial({ color: '#3f8fd0', roughness: .08, metalness: .35, transparent: true, opacity: .72, depthWrite: false })); this.water.rotation.x = -Math.PI / 2; this.world.add(this.water);
    this.chalkG = new T.BufferGeometry(); this.chalkG.setAttribute('position', new T.BufferAttribute(new Float32Array(2 * 121 * 3), 3)); const ix = []; for (let i = 0; i < 120; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); this.chalkG.setIndex(ix);
    this.chalk = new T.Mesh(this.chalkG, new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, transparent: true, opacity: .92 })); this.chalk.frustumCulled = false; this.world.add(this.chalk);
    this.rocks = new T.InstancedMesh(new T.IcosahedronGeometry(.11, 0), new T.MeshStandardMaterial({ color: '#5a5c66', roughness: .9, flatShading: true }), 80); this.rocks.frustumCulled = false; this.world.add(this.rocks);
    const conc = new T.MeshStandardMaterial({ color: '#b9bcc4', roughness: .85 });
    this.kerb = new T.Mesh(new T.BoxGeometry(.7, .75, 2 * Z + .06), conc); this.kerb.position.set(X - .35, .02, 0); this.world.add(this.kerb);
    this.pipe = new T.Group(); const pm = new T.MeshStandardMaterial({ color: '#46c8a0', roughness: .4, metalness: .2, side: T.DoubleSide }); const tube = new T.Mesh(new T.CylinderGeometry(.24, .24, 2 * Z + .7, 28, 1, true), pm); tube.rotation.x = Math.PI / 2; this.pipe.add(tube); this.world.add(this.pipe);
    // Wheel
    this.wheel = new T.Group(); const rub = new T.MeshStandardMaterial({ color: '#23252d', roughness: .75 });
    const ty = new T.Mesh(new T.TorusGeometry(.62, .27, 16, 44), rub); ty.scale.z = 1.25; this.wheel.add(ty);
    const rim = new T.Mesh(new T.CylinderGeometry(.42, .42, .3, 28), new T.MeshStandardMaterial({ color: '#d5d9e2', roughness: .25, metalness: .8 })); rim.rotation.x = Math.PI / 2; this.wheel.add(rim);
    for (let i = 0; i < 5; i++) { const h = new T.Mesh(new T.CylinderGeometry(.075, .075, .34, 10), rub); h.rotation.x = Math.PI / 2; h.position.set(Math.cos(i * 1.257) * .25, Math.sin(i * 1.257) * .25, 0); this.wheel.add(h); } this.world.add(this.wheel);
    // Evidence markers
    this.tents = []; for (let i = 0; i < 5; i++) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#ffd400'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#14151a'; q.font = '800 96px "Saira Extra Condensed",Arial Narrow,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(i + 1, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
      const G = new T.Group(), m = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .5, emissive: '#ffd400', emissiveIntensity: .14 }); for (const d of [1, -1]) { const p = new T.Mesh(new T.PlaneGeometry(.5, .62), m); p.position.set(0, .28, d * .13); p.rotation.x = -d * .42; if (d < 0) p.rotation.y = Math.PI; G.add(p); } this.world.add(G); this.tents.push(G); }
    // Rain, seepage and far lights
    this.rainN = 420; const rp = new Float32Array(this.rainN * 6); this.rain = Array.from({ length: this.rainN }, (_, i) => [hash(i, 1) * 26 - 13, hash(i, 2) * 12 - 2, hash(i, 3) * 18 - 11, 9 + hash(i, 4) * 6]);
    this.rainL = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(rp, 3)), new T.LineBasicMaterial({ color: '#9db8e8', transparent: true, opacity: .26 })); this.rainL.frustumCulled = false; s.add(this.rainL);
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); const dot = new T.CanvasTexture(c);
    this.dropN = 90; this.drops = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(this.dropN * 3), 3)), new T.PointsMaterial({ map: dot, color: '#7fd0ff', size: .17, transparent: true, depthWrite: false })); this.drops.frustumCulled = false; this.world.add(this.drops);
    const bp = [], bc = [], pal = ['#ffb066', '#ff5a6e', '#6fa0ff', '#ffe2b0']; for (let i = 0; i < 90; i++) { bp.push((hash(i, 9) - .5) * 62, BOTTOM + hash(i, 10) ** 2 * 11, -16 - hash(i, 11) * 16); const k = new T.Color(pal[i % 4]); bc.push(k.r, k.g, k.b); }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); this.city = new T.Points(bg, new T.PointsMaterial({ map: dot, size: 1.5, vertexColors: true, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.add(this.city);
    this.flare = ['#ff2338', '#2467ff'].map(col => { const p = new T.Sprite(new T.SpriteMaterial({ map: dot, color: col, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); p.scale.setScalar(7); s.add(p); return p; });
    this.flare[0].position.set(-7.5, 1.5, -11); this.flare[1].position.set(-3.5, 1.5, -11);
    // Drag to turn
    let last = null; canvas.addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!last) return; this.vyaw = (e.clientX - last[0]) * .006; this.yaw += this.vyaw; this.pitch = Math.min(1.25, Math.max(.12, this.pitch + (e.clientY - last[1]) * .004)); last = [e.clientX, e.clientY]; });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { last = null; }); this.dragging = () => !!last;
    addEventListener('resize', () => this.size()); this.size(); this.build(); this.t0 = performance.now(); this.prev = this.t0;
    const loop = now => { requestAnimationFrame(loop); if (!document.hidden && !this.hold) this.frame(now); }; requestAnimationFrame(loop);
  }
  size() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return; this.r.setPixelRatio(this.q); this.r.setSize(w, h, false); this.w = w; this.h = h; this.cam.aspect = w / h; const wide = w >= 1000;
    this.off = wide ? [w * .155, h * .075] : [0, h * .19]; this.offK = -1; this.dist = wide ? Math.max(18.2, 31 / (w / h)) : Math.max(15, 19 / Math.min(1, w / (h * .62))); this.view(); }
  // In the hero the road sits beside the panels; further down the page it moves to the centre.
  view() { const k = 1 - this.sc; if (Math.abs(k - this.offK) < .002) return; this.offK = k; this.cam.setViewOffset(this.w, this.h, this.off[0] * k, this.off[1] * k, this.w, this.h); this.cam.updateProjectionMatrix(); }
  set(cause, marks) { this.cause = SHAPE[cause] ? cause : 'undetermined'; this.marks = marks; this.patch = 0; this.fixed = false; this.build(); }
  // Heights of each layer at one point
  at(x, z, nz) {
    const c = this.cause, p = SHAPE[c], t = this.dmg, open = S(.55, .97, t) , r = Math.hypot((x - p.cx) / p.rx, (z - p.cz) / p.rz) + (nz - .5) * .42, b = S(1, .5, r);
    const wide = Math.exp(-(((x - p.cx) / p.rx) ** 2 + ((z - p.cz) / p.rz) ** 2) * .8); let sag = p.sag * S(.2, .8, t) * wide, sub = 0;
    if (c === 'settlement') sub = sag * .9; if (c === 'utility') { sag = .3 * S(.45, .9, t) * S(1.15, .8, Math.abs(x + .2)); }
    let th = TH * (1 - Math.min(1, b * open * 1.5)), base = -TH - sag - .5 * b * open * (c === 'settlement' ? .35 : 1);
    if (c === 'settlement') th = Math.max(th, TH * .55);
    if (c === 'joint') { const gap = S(.1, .02, Math.abs(x - .8)) * S(.12, .4, t); th *= 1 - gap; }
    if (c === 'edge' && x > 3 + (nz - .5) * .3) { th = 0; base = -.05 - .42 * S(.1, .55, t) - .2 * b * open; }
    if (this.patch) { const f = this.patch; th = th + Math.max(0, (.0 - base) - th) * f * (b > .02 || sag > .02 ? 1 : 0); }
    return { top: base + th, base, sub: BASE - sub, th, b, open, wide };
  }
  build() {
    const pos = this.top.attributes.position, col = this.top.attributes.color, c = this.cause, t = this.dmg;
    this.pre.forEach(([x, z, n1, n2, ce], k) => {
      const a = this.at(x, z, n1); pos.setXYZ(k, x, a.top + (a.th < .05 ? (n2 - .5) * .09 : 0), z);
      let r = .085 + n2 * .035, g = r, b = r * 1.13;
      if (c === 'settlement') { const row = Math.floor(z / .42), u = ((x + (row & 1) * .42) / .84 % 1 + 1) % 1, v = (z / .42 % 1 + 1) % 1, line = u < .09 || v < .17, q = .75 + .35 * hash(Math.floor((x + (row & 1) * .42) / .84), row); r = line ? .1 : .52 * q; g = line ? .09 : .33 * q; b = line ? .09 : .27 * q; }
      else if (Math.abs(z + 1.3) < .08 && (x + 20) % 2.2 < 1.3) r = g = b = .85;
      if (c === 'joint' && x > .8) r = g = .55 + n2 * .1, b = r * 1.02;
      if (c === 'utility' && Math.abs(x + .2) < 1 && t > .18) { r = g = .09 + n2 * .04; b = r * 1.1; }
      if (c === 'fatigue' && a.wide > .25) { const k = S(.09, .02, ce) * S(.25, .6, t) * S(.25, .5, a.wide); r *= 1 - .85 * k; g *= 1 - .85 * k; b *= 1 - .85 * k; }
      if (a.th < .06) { const m = .8 + n2 * .5; r = .36 * m; g = .29 * m; b = .23 * m; }
      if (c === 'edge' && x > 3 + (n1 - .5) * .3) { const m = .75 + n2 * .5; r = .42 * m; g = .31 * m; b = .19 * m; }
      const dampen = SHAPE[c].wet * S(.1, .5, t) * a.wide * .4 * (this.fixed ? 0 : 1); r *= 1 - dampen; g *= 1 - dampen * .8; b *= 1 - dampen * .45;
      if (this.patch > .5 && a.b > .02 && c !== 'settlement') { r = g = .07; b = .08; }
      col.setXYZ(k, r, g, b);
    }); pos.needsUpdate = col.needsUpdate = true; this.top.computeVertexNormals();
    const wet = SHAPE[c].wet * S(.12, .55, t) * (this.fixed ? 0 : 1);
    for (const f of this.faces) { const p = f.g.attributes.position, q = f.g.attributes.color, uv = f.g.attributes.uv;
      for (let i = 0; i <= f.N; i++) { const s = i / f.N, x = f.side === 'f' ? -X + 2 * X * s : f.side === 'l' ? -X : X, z = f.side === 'f' ? Z : -Z + 2 * Z * s, a = this.at(x, z, noise(x * 1.7 + 9, z * 1.7)), hi = [a.top, a.base, a.sub][f.L], lo = [a.base, a.sub, BOTTOM][f.L];
        for (let j = 0; j < 5; j++) { const k = j * (f.N + 1) + i, y = hi + (lo - hi) * j / 4; p.setXYZ(k, x, y, z); uv.setXY(k, (x + z) / 2.4, y / 2.4); const w = f.L ? wet * a.wide * (f.L === 1 ? 1 : 1 - j / 5) : 0; q.setXYZ(k, 1 - .72 * w, 1 - .5 * w, 1 - .12 * w); } }
      p.needsUpdate = q.needsUpdate = uv.needsUpdate = true; f.g.computeVertexNormals(); }
    const sh = SHAPE[c], cp = this.chalkG.attributes.position; for (let i = 0; i <= 120; i++) { const an = i / 120 * Math.PI * 2; for (let d = 0; d < 2; d++) { const m = 1.2 + d * .055 / Math.min(sh.rx, sh.rz) * 1.4 + noise(i * .12, 4) * .1, x = Math.min(X - .05, Math.max(-X + .05, sh.cx + Math.cos(an) * sh.rx * m)), z = Math.min(Z - .02 - d * .001, Math.max(-Z + .05, sh.cz + Math.sin(an) * sh.rz * m)); cp.setXYZ(2 * i + d, x, this.at(x, z, noise(x * 1.7 + 9, z * 1.7)).top + .035, z); } } cp.needsUpdate = true; this.chalk.visible = t > .9 && !this.patch;
    const o = new THREE.Object3D(), op = S(.6, .95, t) * (1 - this.patch); for (let i = 0; i < 80; i++) { const an = hash(i, 21) * 6.283, m = .35 + hash(i, 22) * 1.05, x = Math.max(-4.8, Math.min(4.8, sh.cx + Math.cos(an) * sh.rx * m)), z = Math.min(2.9, Math.max(-2.8, sh.cz + Math.sin(an) * sh.rz * m)); o.position.set(x, this.at(x, z, noise(x * 1.7 + 9, z * 1.7)).top + .03, z); o.rotation.set(i, i * 2, i * 3); o.scale.setScalar(op * (.3 + hash(i, 23) * .95) + .0001); o.updateMatrix(); this.rocks.setMatrixAt(i, o.matrix); } this.rocks.instanceMatrix.needsUpdate = true;
    this.kerb.visible = c === 'drainage'; this.pipe.visible = c === 'utility' || (this.fixed && c === 'drainage'); this.pipe.position.set(c === 'utility' ? -.2 : 3.6, c === 'utility' ? -1.75 : -.85, 0);
    const w = c === 'drainage' ? 1 : c === 'joint' ? .45 : 0, lvl = w * S(.1, .5, t) * (this.fixed ? 0 : 1) * (this.patch ? 1 - this.patch * .85 : 1); this.water.visible = lvl > .02;
    if (this.water.visible) { const W = c === 'joint' ? 1.5 : 3.9, D = 5.98; this.water.scale.set(W, D, 1); this.water.position.set(c === 'joint' ? .8 : X - .7 - W / 2, 0, 0); this.lvl = c === 'joint' ? -.42 : -.36 + .3 * lvl - .12 * S(.6, 1, t); this.water.position.y = this.lvl; }
    this.wet = wet; this.tents.forEach((T, i) => { const an = 3.5 + i * 1.05, x = Math.max(-4.4, Math.min(c === 'drainage' ? 3.8 : 4.5, sh.cx + Math.cos(an) * (sh.rx * 1.35 + .45))), z = Math.max(-2.4, Math.min(2.5, sh.cz + Math.sin(an) * (sh.rz * 1.25 + .3))); T.position.set(x, this.at(x, z, .5).top, z); T.visible = i < this.marks && t > .9 && !this.patch; });
  }
  frame(now) {
    const raw = now - this.prev, dt = Math.min(.05, raw / 1000), T = (now - this.t0) / 1000, mv = !this.still; this.prev = now;
    if (T > 2.5 && raw < 200 && this.q > .75) { this.nf++; this.slow += raw; if (this.nf === 90) { if (this.slow / 90 > 24) { this.q = Math.max(.75, this.q - .25); this.size(); } this.nf = this.slow = 0; } }
    const e = Math.min(1, dt * 5); this.sc += (this.scroll - this.sc) * e; this.pg += (this.page - this.pg) * e; if (this.w) this.view(); this.r.toneMappingExposure = 1.25 - .3 * this.sc;
    if (Math.abs(this.tDmg - this.dmg) > .002) { this.dmg += (this.tDmg - this.dmg) * Math.min(1, dt * 9); if (Math.abs(this.tDmg - this.dmg) <= .002) this.dmg = this.tDmg; this.build(); }
    if (!this.dragging()) { this.vyaw *= .94; this.yaw += this.vyaw; }
    const yaw = this.yaw + this.pg * 1.3 + (mv ? Math.sin(T * .16) * .13 : 0), pitch = Math.min(1.3, this.pitch + this.sc * .28), cp = Math.cos(pitch), dist = this.dist * (1 + this.sc * .1); this.cam.position.set(Math.sin(yaw) * cp * dist, Math.sin(pitch) * dist - .6, Math.cos(yaw) * cp * dist); this.cam.lookAt(0, -.75, 0);
    const a = mv ? T * 1.15 : .8; this.red.position.set(Math.cos(a) * 8, 3, Math.sin(a) * 6 - 1); this.blue.position.set(-Math.cos(a) * 8, 3, -Math.sin(a) * 6 - 1); this.red.intensity = 46 + 36 * Math.sin(a); this.blue.intensity = 58 - 38 * Math.sin(a);
    this.flare[0].material.opacity = .32 + .3 * Math.sin(a); this.flare[1].material.opacity = .38 - .3 * Math.sin(a); this.city.position.x = -yaw * 6;
    const rp = this.rainL.geometry.attributes.position; this.rain.forEach((d, i) => { if (mv) { d[1] -= d[3] * dt; if (d[1] < BOTTOM) d[1] = 10; } rp.setXYZ(2 * i, d[0], d[1], d[2]); rp.setXYZ(2 * i + 1, d[0] + .03, d[1] + .42, d[2]); }); rp.needsUpdate = true;
    if (this.water.visible) this.water.position.y = this.lvl + (mv ? Math.sin(T * 1.8) * .008 : 0);
    const sh = SHAPE[this.cause], dp = this.drops.geometry.attributes.position; this.drops.visible = this.wet > .05; this.drops.material.opacity = Math.min(.95, this.wet); if (this.drops.visible) { for (let i = 0; i < this.dropN; i++) { const f = ((mv ? T * (.14 + hash(i, 31) * .12) : 0) + hash(i, 32)) % 1, x = Math.min(4.8, sh.cx + (hash(i, 33) - .5) * sh.rx * 1.7 * (1 + f * .5)); dp.setXYZ(i, x, -.5 - f * 1.35, Z + .05); } dp.needsUpdate = true; }
    const go = mv ? (T * .19) % 1 : .1, wx = -6 + go * 12, k = Math.min(S(-5.6, -4.4, wx), S(5.6, 4.4, wx)), wz = .75, lim = this.cause === 'drainage' ? S(4.2, 3, wx) : 1; let hy = -9; for (let d = -.5; d <= .5; d += .1) { const q = this.at(Math.max(-5, Math.min(5, wx + d)), wz, .5).top; hy = Math.max(hy, q + Math.sqrt(.81 - d * d) - .9); }
    this.wheel.position.set(wx, hy + .9, wz); this.wheel.rotation.z = -wx / .89; this.wheel.scale.setScalar(Math.max(.001, k * lim)); this.wheel.visible = k * lim > .01;
    this.r.render(this.s, this.cam);
  }
}
self.RoadScene = RoadScene;
}
