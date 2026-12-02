import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { prop } from './assets';

export const HALF = 22;           // arena half-size (walls at ±HALF)
export const PILLARS: [number, number, number][] = [[-10, -10, 1.3], [10, -10, 1.3], [-10, 10, 1.3], [10, 10, 1.3]];
const rnd = (() => { let s = 7; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();

export class World {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(58, 1, 0.3, 400);
  sun: THREE.DirectionalLight; torches: THREE.PointLight[] = []; flames: THREE.Mesh[] = [];
  emblem: THREE.Mesh; emblemCanvas = document.createElement('canvas'); emblemTex: THREE.CanvasTexture;
  cube = new THREE.Group(); cubeBits: { m: THREE.Mesh; home: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3 }[] = []; cubeCanvas = document.createElement('canvas'); cubeTex: THREE.CanvasTexture; cubeT = -1; onImpact: (() => void) | null = null;
  shake = 0; yaw = 0; pitch = 0.3; dist = 8.5; private camT = new THREE.Vector3(); private v = new THREE.Vector3(); dpr = 1; private slow = 0; quality = 2;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.scene.fog = new THREE.Fog(0x4a3558, 50, 150);
    // dusk sky
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
        void main(){ vec3 d = normalize(vP); float y = d.y; vec3 c = mix(vec3(0.96,0.50,0.30), vec3(0.50,0.24,0.42), smoothstep(-0.02,0.22,y)); c = mix(c, vec3(0.10,0.10,0.24), smoothstep(0.15,0.7,y));
          vec2 g = floor(d.xz / max(0.15, y + 0.2) * 60.0); float s = step(0.992, h(g)) * smoothstep(0.25, 0.6, y); c += s * 0.8;
          float m = distance(d, normalize(vec3(-0.5, 0.42, -0.75))); c = mix(c, vec3(1.0,0.93,0.8), smoothstep(0.085, 0.078, m)); c += vec3(1.0,0.7,0.5) * 0.25 * smoothstep(0.5, 0.08, m);
          gl_FragColor = vec4(c, 1.0); }`,
    })));
    this.scene.add(new THREE.HemisphereLight(0x8f9cff, 0x6b4630, 1.25));
    this.sun = new THREE.DirectionalLight(0xffd2a8, 2.6); this.sun.position.set(-18, 26, -22); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -26; sc.right = sc.top = 26; sc.near = 1; sc.far = 90; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    this.buildArena();
    // glowing ledger ring on the floor, repainted for every block
    this.emblemCanvas.width = this.emblemCanvas.height = 1024; this.emblemTex = new THREE.CanvasTexture(this.emblemCanvas); this.emblemTex.colorSpace = THREE.SRGBColorSpace;
    this.emblem = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.emblemTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 }));
    this.emblem.position.y = 0.07; this.scene.add(this.emblem);
    // the Block: a carved cube that falls from the sky and bursts into the wave
    this.cubeCanvas.width = this.cubeCanvas.height = 512; this.cubeTex = new THREE.CanvasTexture(this.cubeCanvas); this.cubeTex.colorSpace = THREE.SRGBColorSpace;
    const cm = new THREE.MeshBasicMaterial({ map: this.cubeTex, toneMapped: false });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), cm); const home = new THREE.Vector3((i & 1 ? 1 : -1) * 1.3, (i & 2 ? 1 : -1) * 1.3, (i & 4 ? 1 : -1) * 1.3); m.position.copy(home); this.cube.add(m); this.cubeBits.push({ m, home, v: new THREE.Vector3(), w: new THREE.Vector3() }); }
    this.cube.visible = false; this.scene.add(this.cube);
    this.resize(); addEventListener('resize', () => this.resize());
  }
  private buildArena() {
    const st = new THREE.Group(), T = 4, N = HALF * 2 / T;
    const put = (name: string, x: number, y: number, z: number, ry = 0, s = 1) => { const p = prop(name); p.position.set(x, y, z); p.rotation.y = ry; p.scale.setScalar(s); st.add(p); return p; };
    for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) { const r = rnd(); put(r < 0.1 ? 'floor_dirt_large' : 'floor_tile_large', -HALF + T / 2 + i * T, 0, -HALF + T / 2 + k * T, Math.floor(rnd() * 4) * Math.PI / 2); }
    const banners = ['banner_patternA_blue', 'banner_patternA_red', 'banner_patternB_yellow', 'banner_shield_blue', 'banner_shield_red', 'banner_patternC_green'];
    for (let side = 0; side < 4; side++) {
      const ry = side * Math.PI / 2, cx = Math.sin(ry), cz = Math.cos(ry); // wall faces inward along (-cx,-cz)
      for (let i = 0; i < N; i++) {
        const o = -HALF + T / 2 + i * T, x = cx * (HALF + 0.5) + cz * o, z = cz * (HALF + 0.5) - cx * o, face = ry + Math.PI;
        const r = rnd(), base = i % 3 === 1 ? 'wall_pillar' : r < 0.2 ? 'wall_cracked' : r < 0.3 ? 'wall_arched' : 'wall';
        put(base, x, 0, z, face); put(r < 0.5 ? 'wall' : 'wall_cracked', x, 4, z, face);
        if (i % 3 === 0) put(banners[(i + side * 2) % banners.length], x, 3.2, z, face);
        if (i % 3 === 2) { const t = put('torch_mounted', x - cx * 0.55, 2.7, z - cz * 0.55, face); this.addFlame(t.position.x - cx * 0.45, 3.5, t.position.z - cz * 0.45, (i === 2 || i === 8)); }
        if (i % 4 === 3 && r > 0.35) put(['barrel_large', 'crates_stacked', 'barrel_small_stack', 'keg_decorated', 'coin_stack_medium', 'box_stacked'][Math.floor(rnd() * 6)], x - cx * 2.1 + cz * (rnd() - 0.5), 0, z - cz * 2.1 - cx * (rnd() - 0.5), rnd() * 6, 0.9);
      }
      put('pillar', cx * (HALF + 0.5) + cz * (HALF + 0.5), 0, cz * (HALF + 0.5) - cx * (HALF + 0.5), 0, 1.5);
    }
    for (const [x, z] of PILLARS) { put('pillar_decorated', x, 0, z, Math.atan2(-x, -z)); put('pillar', x, 4, z, 0, 0.9); this.addFlame(x * 0.9, 3.3, z * 0.9, false); }
    put('rubble_half', -HALF + 3.5, 0, 6, Math.PI / 2, 0.7); put('rubble_half', HALF - 3.5, 0, -7, -Math.PI / 2, 0.7);
    // far silhouettes beyond the wall
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + 0.3, d = 44 + rnd() * 16; put('pillar', Math.cos(a) * d, 0, Math.sin(a) * d, rnd() * 3, 3 + rnd() * 3); }
    // merge everything static into one mesh per material: a couple of draw calls instead of hundreds
    st.updateMatrixWorld(true);
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
    st.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry.clone().applyMatrix4(m.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); const arr = by.get(m.material as THREE.Material) ?? []; arr.push(g.index ? g.toNonIndexed() : g); by.set(m.material as THREE.Material, arr); });
    for (const [mat, gs] of by) { const mesh = new THREE.Mesh(mergeGeometries(gs, false)!, mat); mesh.castShadow = mesh.receiveShadow = true; this.scene.add(mesh); }
  }
  private addFlame(x: number, y: number, z: number, light: boolean) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false })); f.position.set(x, y, z); this.scene.add(f); this.flames.push(f);
    if (light) { const l = new THREE.PointLight(0xff9a40, 60, 26, 1.8); l.position.set(x, y + 0.3, z); this.scene.add(l); this.torches.push(l); }
  }
  resize() {
    this.dpr = Math.min(devicePixelRatio || 1, this.quality === 2 ? 1.5 : 1);
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  /** drop quality if the machine can't hold ~45fps */
  perf(dt: number) {
    if (this.quality === 0) return;
    this.slow = dt > 1 / 40 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 2.5) { this.slow = 0; this.quality--; if (this.quality === 1) this.resize(); else { this.renderer.shadowMap.enabled = false; this.sun.castShadow = false; this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; }); } }
  }
  paintBlock(title: string, sub: string, hashes: string[]) {
    let c = this.emblemCanvas, x = c.getContext('2d')!; const S = 1024, h = S / 2;
    x.clearRect(0, 0, S, S); x.textAlign = 'center'; x.textBaseline = 'middle';
    x.strokeStyle = 'rgba(90,230,210,0.9)'; x.lineWidth = 5; for (const r of [470, 380, 372]) { x.beginPath(); x.arc(h, h, r, 0, 7); x.stroke(); }
    x.strokeStyle = 'rgba(255,200,90,0.8)'; x.lineWidth = 3; x.beginPath(); x.arc(h, h, 250, 0, 7); x.stroke();
    const text = (hashes.join(' ') || '0x').slice(0, 400); x.fillStyle = 'rgba(120,240,225,0.95)'; x.font = '700 30px ui-monospace, Menlo, Consolas, monospace';
    const n = 150; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; x.save(); x.translate(h + Math.cos(a) * 425, h + Math.sin(a) * 425); x.rotate(a + Math.PI / 2); x.fillText(text[i % text.length], 0, 0); x.restore(); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; x.save(); x.translate(h, h); x.rotate(a); x.fillStyle = 'rgba(255,200,90,0.7)'; x.fillRect(260, -2, 100, 4); x.restore(); }
    x.fillStyle = 'rgba(255,214,120,0.95)'; x.font = '900 92px Cinzel, Georgia, serif'; x.fillText(title, h, h - 14, 440);
    x.font = '700 34px Cinzel, Georgia, serif'; x.fillStyle = 'rgba(120,240,225,0.9)'; x.fillText(sub, h, h + 62, 420);
    this.emblemTex.needsUpdate = true;
    c = this.cubeCanvas; x = c.getContext('2d')!; x.fillStyle = '#141624'; x.fillRect(0, 0, 512, 512);
    x.fillStyle = '#5ee6d2'; x.font = '700 30px ui-monospace, Menlo, Consolas, monospace'; x.textAlign = 'left'; x.textBaseline = 'top';
    const hx = (hashes.join('') || '0x00').replace(/0x/g, ''); for (let r = 0; r < 13; r++) x.fillText(hx.slice(r * 26 % Math.max(1, hx.length - 26), r * 26 % Math.max(1, hx.length - 26) + 26), 14, 14 + r * 37);
    x.strokeStyle = '#ffd678'; x.lineWidth = 14; x.strokeRect(7, 7, 498, 498);
    this.cubeTex.needsUpdate = true;
  }
  dropCube(onImpact: () => void) { this.cubeT = 0; this.onImpact = onImpact; this.cube.visible = true; this.cube.rotation.set(0, 0.6, 0); for (const b of this.cubeBits) { b.m.position.copy(b.home); b.m.rotation.set(0, 0, 0); b.m.scale.setScalar(1); } }
  update(dt: number, rd: number, time: number) {
    for (let i = 0; i < this.flames.length; i++) { const f = this.flames[i], s = 1 + Math.sin(time * 13 + i * 2.1) * 0.18 + Math.sin(time * 31 + i) * 0.1; f.scale.set(s, s * (1 + Math.sin(time * 17 + i) * 0.15), s); }
    for (let i = 0; i < this.torches.length; i++) this.torches[i].intensity = 60 + Math.sin(time * 11 + i * 3) * 9 + Math.sin(time * 27 + i) * 5;
    (this.emblem.material as THREE.MeshBasicMaterial).opacity = 0.42 + Math.sin(time * 1.6) * 0.08; this.emblem.rotation.y = time * 0.03;
    if (this.cubeT >= 0) {
      this.cubeT += rd; const t = this.cubeT, fall = 0.55;
      if (t < fall) { const k = t / fall; this.cube.position.set(0, 2.6 + 60 * (1 - k * k), 0); this.cube.rotation.y = 0.6 + k * 1.2; }
      else {
        if (this.onImpact) { const f = this.onImpact; this.onImpact = null; this.cube.position.set(0, 2.6, 0); for (const b of this.cubeBits) { b.v.copy(b.home).normalize().multiplyScalar(9 + Math.random() * 7); b.v.y = 6 + Math.random() * 9; b.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8); } f(); }
        const k = (t - fall) / 1.1;
        for (const b of this.cubeBits) { b.v.y -= 30 * rd; b.m.position.addScaledVector(b.v, rd); if (b.m.position.y < -1.3) { b.m.position.y = -1.3; b.v.y *= -0.4; b.v.x *= 0.6; b.v.z *= 0.6; } b.m.rotation.x += b.w.x * rd; b.m.rotation.y += b.w.y * rd; b.m.scale.setScalar(Math.max(0.001, 1 - k)); }
        if (k >= 1) { this.cubeT = -1; this.cube.visible = false; }
      }
    }
  }
  /** third-person chase camera, kept inside the walls */
  cam(tx: number, ty: number, tz: number, rd: number, snap = false) {
    const k = snap ? 1 : 1 - Math.exp(-rd * 14); this.camT.x += (tx - this.camT.x) * k; this.camT.y += (ty - this.camT.y) * k; this.camT.z += (tz - this.camT.z) * k;
    const cp = Math.cos(this.pitch), fx = -Math.sin(this.yaw) * cp, fy = -Math.sin(this.pitch), fz = -Math.cos(this.yaw) * cp; // forward
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let d = this.dist; const lim = HALF - 0.9;
    for (let i = 0; i < 6; i++) { const px = this.camT.x - fx * d, pz = this.camT.z - fz * d; if (Math.abs(px) > lim || Math.abs(pz) > lim) d *= 0.86; else break; }
    const s = this.shake * this.shake; this.shake = Math.max(0, this.shake - rd * 3);
    this.v.set(this.camT.x + rx * 0.7 - fx * d + (Math.random() - 0.5) * s * 0.7, Math.max(0.6, this.camT.y - fy * d + (Math.random() - 0.5) * s * 0.6), this.camT.z + rz * 0.7 - fz * d + (Math.random() - 0.5) * s * 0.7);
    this.camera.position.copy(this.v); this.camera.lookAt(this.camT.x + rx * 0.7 + fx * 4, this.camT.y + fy * 4 + 0.2, this.camT.z + rz * 0.7 + fz * 4);
    this.sun.target.position.set(this.camT.x * 0.5, 0, this.camT.z * 0.5); this.sun.position.set(this.camT.x * 0.5 - 18, 26, this.camT.z * 0.5 - 22);
  }
  addShake(a: number) { this.shake = Math.min(1.5, this.shake + a); }
  render() { this.renderer.render(this.scene, this.camera); }
}
