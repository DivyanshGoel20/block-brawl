import * as THREE from 'three';
import { P, rgb, css } from '../palette';
import { Batch, shared } from '../render/print';
import { Builder, sphere } from '../render/geo';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function trs(px: number, py: number, pz: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, out = _m) {
  _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); return out.compose(_p.set(px, py, pz), _q, _s.set(sx, sy, sz));
}

export const DK = { splat: 0, disc: 1, ring: 2, seal: 3, warn: 4, streak: 5, blot: 6 } as const;
/** Flat ink marks on the page: splatter, shadows, seals, attack warnings. */
export class Decals {
  mesh: THREE.InstancedMesh; col: THREE.InstancedBufferAttribute; data: THREE.InstancedBufferAttribute; n = 0; head = 0;
  constructor(public cap: number, order: number, public y: number) {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.data = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.col.setUsage(THREE.DynamicDrawUsage); this.data.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iCol', this.col); g.setAttribute('iData', this.data);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
      vertexShader: `attribute vec4 iCol; attribute vec4 iData; varying vec2 vUv; varying vec4 vCol; varying vec4 vData;
        void main(){ vUv = uv; vCol = iCol; vData = iData; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec4 vCol; varying vec4 vData; uniform float uTime;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), seed = vData.x, kind = vData.y, m = 0.0, al = vCol.a;
          if(kind < 0.5){
            float edge = 0.44 + 0.09 * sin(a * 3.0 + seed * 6.0) + 0.07 * sin(a * 7.0 + seed * 13.0) + 0.04 * sin(a * 13.0 + seed * 29.0);
            edge += pow(max(0.0, sin(a * 4.0 + seed * 40.0)), 16.0) * 0.36;
            m = step(r, edge);
            for(int i = 0; i < 6; i++){ float fi = float(i); float da = h1(seed * 17.0 + fi) * 6.283; float dr = 0.6 + 0.34 * h1(seed * 31.0 + fi); float ds = 0.025 + 0.06 * h1(seed * 7.0 + fi * 3.0); m = max(m, step(length(p - vec2(cos(da), sin(da)) * dr), ds)); }
          } else if(kind < 1.5){ m = step(r, 1.0); }
          else if(kind < 2.5){ float w = vData.z; float wob = 0.03 * sin(a * 9.0 + seed); m = step(r, 1.0 + wob - 0.03) * step(1.0 - w + wob - 0.03, r); }
          else if(kind < 3.5){
            vec2 q = abs(p); float bx = step(max(q.x, q.y), 0.9), inner = step(max(q.x, q.y), 0.74);
            vec2 g = p * 2.6 + 7.0; vec2 gi = floor(g), gf = fract(g);
            float hh = h1(dot(gi, vec2(12.9, 78.2)) + seed);
            float st = hh > 0.66 ? step(abs(gf.x - 0.5), 0.15) : (hh > 0.33 ? step(abs(gf.y - 0.5), 0.15) : max(step(abs(gf.y - 0.5), 0.13), step(abs(gf.x - 0.5), 0.13)));
            m = bx * (1.0 - inner) + inner * st;
            m *= 0.8 + 0.2 * step(0.25, h1(floor(p.x * 40.0) + floor(p.y * 40.0) * 57.0));
          } else if(kind < 4.5){
            float fill = vData.z;
            float dash = step(0.5, fract(a * 3.8197 + uTime * 0.8));
            m = step(r, 1.0) * (0.22 + 0.78 * step(0.93, r) * dash) + step(r, fill) * 0.3;
            m = min(m, 1.0);
          } else if(kind < 5.5){
            float body = (1.0 - pow(abs(p.x), 2.5)) * (0.55 + 0.35 * sin(p.x * 5.0 + seed * 9.0));
            float dry = step(0.35 - (1.0 - abs(p.x)) * 0.6, h1(floor(p.y * 18.0 + seed * 3.0)) + p.x * 0.5);
            m = step(abs(p.y), body) * dry;
          } else {
            float edge = 0.8 + 0.08 * sin(a * 5.0 + seed * 6.0) + 0.06 * sin(a * 9.0 + seed * 13.0);
            m = step(r, edge * vData.z);
          }
          float o = m * al; if(o < 0.01) discard;
          gl_FragColor = vec4(vCol.rgb, o);
        }`,
    }), cap);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  private write(i: number, x: number, z: number, sx: number, sz: number, rot: number, color: number, alpha: number, kind: number, seed: number, param: number) {
    trs(x, this.y + i * 0.00004, z, 0, rot, 0, sx, 1, sz).toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = rgb(color), ca = this.col.array as Float32Array, da = this.data.array as Float32Array;
    ca[i * 4] = c[0]; ca[i * 4 + 1] = c[1]; ca[i * 4 + 2] = c[2]; ca[i * 4 + 3] = alpha;
    da[i * 4] = seed; da[i * 4 + 1] = kind; da[i * 4 + 2] = param;
  }
  begin() { this.n = 0; }
  push(x: number, z: number, sx: number, sz: number, rot: number, color: number, alpha: number, kind: number, seed = 0, param = 0) { if (this.n < this.cap) this.write(this.n++, x, z, sx, sz, rot, color, alpha, kind, seed, param); }
  end() { this.mesh.count = this.n; this.flush(); }
  /** persistent ring-buffer write */
  stamp(x: number, z: number, sx: number, sz: number, rot: number, color: number, alpha: number, kind: number, seed = Math.random() * 100, param = 0) {
    this.write(this.head, x, z, sx, sz, rot, color, alpha, kind, seed, param);
    this.head = (this.head + 1) % this.cap; this.n = Math.min(this.cap, this.n + 1); this.mesh.count = this.n; this.flush();
  }
  clear() { this.n = this.head = 0; this.mesh.count = 0; }
  private flush() { this.mesh.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; this.data.needsUpdate = true; }
}

interface Blob { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; life: number; c: number; splat: boolean; }
const BLOB_COLORS = [P.sumi, P.white, P.vermilion, P.gold, P.prussian, P.green, P.purple, P.stone];
interface Txt { sp: THREE.Sprite; cv: HTMLCanvasElement; tex: THREE.CanvasTexture; life: number; dur: number; vy: number; s: number; grow: number; }
interface Arc { mesh: THREE.Mesh; u: any; t: number; dur: number; }
interface RingFx { x: number; z: number; r0: number; r1: number; t: number; dur: number; color: number; w: number; }
interface Bolt { mesh: THREE.Mesh; back: THREE.Mesh; t: number; }

export class Fx {
  group = new THREE.Group();
  stains = new Decals(520, 1, 0.03); marks = new Decals(400, 2, 0.07); shadows = new Decals(400, 3, 0.11);
  private blobs: Blob[] = []; private blobBatches: Batch[] = [];
  private txts: Txt[] = []; private arcs: Arc[] = []; rings: RingFx[] = []; private bolts: Bolt[] = [];
  hp: THREE.InstancedMesh; hpData: THREE.InstancedBufferAttribute; hpN = 0;
  constructor() {
    this.group.add(this.stains.mesh, this.marks.mesh, this.shadows.mesh);
    for (const c of BLOB_COLORS) this.blobBatches.push(new Batch(new Builder().add(sphere(1, 7, 5), c).build(), 160, { line: 0 }).addTo(this.group));
    for (let i = 0; i < 56; i++) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
      sp.visible = false; sp.renderOrder = 20; this.group.add(sp);
      this.txts.push({ sp, cv, tex, life: 0, dur: 1, vy: 0, s: 1, grow: 0 });
    }
    for (let i = 0; i < 10; i++) {
      const u = { uProg: { value: 0 }, uArc: { value: 1 }, uDir: { value: 1 }, uSeed: { value: 0 }, uA: { value: new THREE.Color(P.prussian) }, uB: { value: new THREE.Color(P.prussianPale) } };
      const mesh = new THREE.Mesh(arcGeo(), new THREE.ShaderMaterial({
        uniforms: u, side: THREE.DoubleSide, transparent: false,
        vertexShader: `attribute vec2 aPolar; varying vec2 vPolar; void main(){ vPolar = aPolar; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`
          uniform float uProg, uArc, uDir, uSeed; uniform vec3 uA, uB; varying vec2 vPolar;
          void main(){
            float th = vPolar.x, v = vPolar.y;
            float pr = floor(uProg * 7.0 + 0.5) / 7.0;
            float head = mix(-uArc, uArc, smoothstep(0.0, 0.62, pr)) * uDir;
            float tail = uArc * 1.5 * (1.0 - smoothstep(0.5, 1.0, pr));
            float d = (head - th) * uDir;
            if(d < 0.0 || d > tail || abs(th) > uArc + 0.03) discard;
            float k = d / max(tail, 0.001);
            float inner = mix(0.42, 0.97, pow(k, 0.6));
            if(v < inner) discard;
            float vv = (v - inner) / (1.0 - inner);
            vec3 c = mix(uA, uB, vv);
            float claw = 0.74 + 0.16 * sin(th * 23.0 + uSeed) * sin(th * 9.0 + uSeed * 2.0);
            if(vv > claw) c = vec3(0.97, 0.95, 0.89);
            if(vv < 0.12 || v > 0.965 || d < 0.03) c = vec3(0.11, 0.10, 0.12);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }));
      mesh.visible = false; this.group.add(mesh); this.arcs.push({ mesh, u, t: 0, dur: 0.2 });
    }
    for (let i = 0; i < 8; i++) {
      const mk = (c: number) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 2 * 3), 3)); const idx: number[] = []; for (let k = 0; k < 13; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; this.group.add(m); return m; };
      this.bolts.push({ back: mk(P.sumi), mesh: mk(P.white), t: 0 });
    }
    // enemy health strips
    const hg = new THREE.PlaneGeometry(1, 1);
    this.hpData = new THREE.InstancedBufferAttribute(new Float32Array(160 * 2), 2); this.hpData.setUsage(THREE.DynamicDrawUsage);
    hg.setAttribute('iHp', this.hpData);
    this.hp = new THREE.InstancedMesh(hg, new THREE.ShaderMaterial({
      depthTest: false, transparent: true,
      vertexShader: `attribute vec2 iHp; varying vec2 vUv; varying vec2 vHp; void main(){ vUv = uv; vHp = iHp; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 vUv; varying vec2 vHp; void main(){ vec2 q = abs(vUv - 0.5); float edge = max(step(0.5 - 0.035 * vHp.y, q.x), step(0.32, q.y)); vec3 c = vUv.x < vHp.x ? vec3(0.85, 0.27, 0.17) : vec3(0.94, 0.89, 0.78); c = mix(c, vec3(0.11, 0.10, 0.12), edge); gl_FragColor = vec4(c, 1.0); }`,
    }), 160);
    this.hp.frustumCulled = false; this.hp.renderOrder = 15; this.hp.count = 0; this.group.add(this.hp);
  }

  splat(x: number, z: number, size: number, color: number = P.sumi, alpha = 0.85) { this.stains.stamp(x, z, size, size, Math.random() * 6.28, color, alpha, DK.splat); }
  burst(x: number, y: number, z: number, n: number, colorIdx: number, power = 6, size = 0.16, splat = true) {
    for (let i = 0; i < n; i++) {
      if (this.blobs.length > 700) return;
      const a = Math.random() * 6.283, sp = power * (0.35 + Math.random() * 0.8);
      this.blobs.push({ x, y, z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 3 + Math.random() * power * 0.9, s: size * (0.5 + Math.random()), life: 1.4, c: colorIdx, splat: splat && Math.random() < 0.5 });
    }
  }
  text(str: string, x: number, y: number, z: number, o: { color?: number; size?: number; life?: number; stroke?: number; rise?: number; grow?: number; font?: string } = {}) {
    let t = this.txts.find(q => q.life <= 0); if (!t) t = this.txts[0];
    const c = t.cv.getContext('2d')!; c.clearRect(0, 0, 256, 128);
    c.font = `400 ${str.length > 6 ? 54 : 76}px ${o.font ?? '"Reggae One", "Zen Antique", serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = css(o.stroke ?? P.sumi); c.lineWidth = 12; c.strokeText(str, 128, 66, 240);
    c.fillStyle = css(o.color ?? P.white); c.fillText(str, 128, 66, 240);
    t.tex.needsUpdate = true; t.life = t.dur = o.life ?? 0.7; t.vy = o.rise ?? 2.2; t.s = o.size ?? 1.4; t.grow = o.grow ?? 0;
    t.sp.position.set(x + (Math.random() - 0.5) * 0.5, y, z); t.sp.visible = true; t.sp.material.opacity = 1;
    return t;
  }
  /** katana / wave crescents. dir = facing angle, sweep = +1 / -1 */
  arc(x: number, y: number, z: number, dir: number, radius: number, halfArc: number, sweep: number, a = P.prussian, b = P.prussianPale, dur = 0.22) {
    let s = this.arcs.find(q => !q.mesh.visible); if (!s) s = this.arcs[0];
    s.mesh.position.set(x, y, z); s.mesh.rotation.set(0, dir, 0); s.mesh.scale.setScalar(radius);
    s.u.uArc.value = halfArc; s.u.uDir.value = sweep; s.u.uProg.value = 0; s.u.uSeed.value = Math.random() * 50; s.u.uA.value.set(a); s.u.uB.value.set(b);
    s.t = 0; s.dur = dur; s.mesh.visible = true;
  }
  ring(x: number, z: number, r0: number, r1: number, dur: number, color: number = P.sumi, w = 0.14) { this.rings.push({ x, z, r0, r1, t: 0, dur, color, w }); }
  bolt(x: number, z: number, height = 15) {
    const b = this.bolts.find(q => !q.mesh.visible) ?? this.bolts[0];
    const fill = (m: THREE.Mesh, w: number) => {
      const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute; let ox = (Math.random() - 0.5) * 6;
      const pts: number[] = []; for (let k = 0; k < 14; k++) { const f = k / 13; pts.push(k === 13 ? 0 : ox * (1 - f) * 0.5 + (k % 2 ? 1 : -1) * (0.3 + Math.random() * 0.6) * (1 - f * 0.5)); }
      (m as any).__pts = pts;
      for (let k = 0; k < 14; k++) { const f = k / 13, y = height * (1 - f), wx = w * (0.4 + (1 - f) * 0.8); pos.setXYZ(k * 2, pts[k] - wx, y, 0); pos.setXYZ(k * 2 + 1, pts[k] + wx, y, 0); }
      pos.needsUpdate = true;
    };
    fill(b.mesh, 0.13);
    { const pos = b.back.geometry.getAttribute('position') as THREE.BufferAttribute, pts = (b.mesh as any).__pts as number[]; for (let k = 0; k < 14; k++) { const f = k / 13, y = height * (1 - f), wx = 0.3 * (0.4 + (1 - f) * 0.8); pos.setXYZ(k * 2, pts[k] - wx, y, -0.05); pos.setXYZ(k * 2 + 1, pts[k] + wx, y, -0.05); } pos.needsUpdate = true; }
    for (const m of [b.mesh, b.back]) { m.position.set(x, 0, z); m.visible = true; }
    b.t = 0.22;
  }
  hpBegin() { this.hpN = 0; }
  hpBar(x: number, y: number, z: number, frac: number, w: number, camQ: THREE.Quaternion) {
    if (this.hpN >= 160) return;
    _m.compose(_p.set(x, y, z), camQ, _s.set(w, 0.2 + w * 0.05, 1)).toArray(this.hp.instanceMatrix.array, this.hpN * 16);
    (this.hpData.array as Float32Array)[this.hpN * 2] = frac; (this.hpData.array as Float32Array)[this.hpN * 2 + 1] = 1 / w; this.hpN++;
  }
  hpEnd() { this.hp.count = this.hpN; this.hp.instanceMatrix.needsUpdate = true; this.hpData.needsUpdate = true; }

  update(dt: number, realDt: number) {
    for (const b of this.blobBatches) b.begin();
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i];
      b.vy -= 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
      if (b.y < 0.05 || b.life <= 0) { if (b.splat) this.stains.stamp(b.x, b.z, b.s * 2.8, b.s * 2.8, Math.random() * 6, BLOB_COLORS[b.c], 0.55, DK.splat); this.blobs[i] = this.blobs[this.blobs.length - 1]; this.blobs.pop(); continue; }
      const st = 1 + Math.min(1.2, Math.abs(b.vy) * 0.05);
      this.blobBatches[b.c].push(trs(b.x, b.y, b.z, 0, 0, 0, b.s / Math.sqrt(st), b.s * st, b.s / Math.sqrt(st)));
    }
    for (const b of this.blobBatches) b.end();
    for (const t of this.txts) {
      if (t.life <= 0) continue;
      t.life -= realDt; const k = 1 - t.life / t.dur;
      t.sp.position.y += t.vy * realDt * (1 - k);
      const pop = k < 0.12 ? 0.6 + k / 0.12 * 0.55 : 1.15 - Math.min(0.15, (k - 0.12) * 1.2);
      const sc = t.s * pop * (1 + t.grow * k);
      t.sp.scale.set(sc * 2, sc, 1); t.sp.material.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      if (t.life <= 0) t.sp.visible = false;
    }
    for (const a of this.arcs) { if (!a.mesh.visible) continue; a.t += dt; a.u.uProg.value = Math.min(1, a.t / a.dur); if (a.t >= a.dur) a.mesh.visible = false; }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t >= r.dur) this.rings.splice(i, 1); }
    for (const b of this.bolts) { if (!b.mesh.visible) continue; b.t -= realDt; const on = b.t > 0 && Math.floor(b.t * 30) % 2 === 0; b.mesh.visible = b.back.visible = b.t > 0; b.mesh.material = b.mesh.material; (b.mesh.material as THREE.MeshBasicMaterial).color.set(on ? P.white : P.vermilion); }
  }
  /** call between marks.begin() and marks.end() */
  drawRings() {
    for (const r of this.rings) { const k = r.t / r.dur, e = 1 - (1 - k) * (1 - k), rad = r.r0 + (r.r1 - r.r0) * e; this.marks.push(r.x, r.z, rad, rad, 0, r.color, 1 - k * k, DK.ring, r.x, Math.min(0.6, r.w / Math.max(0.3, rad) * (1.6 - k))); }
  }
  clearStains() { this.stains.clear(); }
}

function arcGeo() {
  const N = 48, pos: number[] = [], pol: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const th = -Math.PI + i / N * Math.PI * 2;
    for (const [r, v] of [[0.3, 0], [1, 1]]) { pos.push(Math.sin(th) * r, 0, Math.cos(th) * r); pol.push(th, v); }
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPolar', new THREE.Float32BufferAttribute(pol, 2)); g.setIndex(idx);
  return g;
}
