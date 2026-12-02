import * as THREE from 'three';

const V = new THREE.Vector3();
/** Additive spark/dust particles in one draw call. */
class Sparks {
  pts: THREE.Points; n = 500; pos: Float32Array; col: Float32Array; size: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; grav: Float32Array; head = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(), n = this.n;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: `attribute float aSize; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * 420.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); if(d > 0.5) discard; float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * a * 1.6, a); }`,
    }));
    this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x: number, y: number, z: number, n: number, color: number, speed: number, size: number, life = 0.45, grav = 14, up = 0.6) {
    const r = (color >> 16 & 255) / 255, g = (color >> 8 & 255) / 255, b = (color & 255) / 255;
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.n;
      const a = Math.random() * 6.283, e = (Math.random() - 0.5 + up * 0.5) * 2.2, s = speed * (0.35 + Math.random() * 0.8), ce = Math.cos(e);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = Math.cos(a) * ce * s; this.vel[i * 3 + 1] = Math.sin(e) * s + up * speed * 0.4; this.vel[i * 3 + 2] = Math.sin(a) * ce * s;
      this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; this.size[i] = size * (0.6 + Math.random() * 0.8); this.life[i] = this.max[i] = life * (0.6 + Math.random() * 0.7); this.grav[i] = grav;
    }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (this.size[i]) this.size[i] = 0; continue; }
      this.life[i] -= dt; this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.05) { this.pos[i * 3 + 1] = 0.05; this.vel[i * 3 + 1] *= -0.3; }
      if (this.life[i] <= 0) this.size[i] = 0; else if (this.life[i] < this.max[i] * 0.5) this.size[i] *= 1 - dt * 3;
    }
    const g = this.pts.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
  }
}

/** Glowing ribbon behind the blade while it's swinging. */
export class Trail {
  mesh: THREE.Mesh; N = 16; pts: number[] = []; pos: Float32Array; col: Float32Array; color = new THREE.Color(0xfff0c0);
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.N * 2 * 3); this.col = new Float32Array(this.N * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx: number[] = []; for (let i = 0; i < this.N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  update(a: THREE.Vector3, b: THREE.Vector3, on: boolean) {
    if (on) this.pts.unshift(a.x, a.y, a.z, b.x, b.y, b.z); else if (this.pts.length) this.pts.splice(Math.max(0, this.pts.length - 12), 12);
    if (this.pts.length > this.N * 6) this.pts.length = this.N * 6;
    const n = this.pts.length / 6;
    for (let i = 0; i < this.N; i++) {
      const k = Math.min(i, n - 1), f = n ? Math.max(0, 1 - i / n) : 0;
      for (let j = 0; j < 6; j++) this.pos[i * 6 + j] = n ? this.pts[k * 6 + j] : 0;
      this.col[i * 6] = this.color.r * f * 0.25; this.col[i * 6 + 1] = this.color.g * f * 0.25; this.col[i * 6 + 2] = this.color.b * f * 0.25;
      this.col[i * 6 + 3] = this.color.r * f; this.col[i * 6 + 4] = this.color.g * f; this.col[i * 6 + 5] = this.color.b * f;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

interface Ring { x: number; z: number; r0: number; r1: number; t: number; dur: number; color: number; }
interface Beam { m: THREE.Mesh; t: number; dur: number; }
export class Fx {
  sparks: Sparks; private decals: THREE.Mesh[] = []; private di = 0; rings: Ring[] = []; private beams: Beam[] = []; trail: Trail;
  constructor(public scene: THREE.Scene) {
    this.sparks = new Sparks(scene); this.trail = new Trail(scene);
    const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uCol: { value: new THREE.Color() }, uFill: { value: 0 }, uA: { value: 1 }, uKind: { value: 0 }, uW: { value: 0.1 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uCol; uniform float uFill, uA, uKind, uW;
          void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = 0.0;
            if(uKind < 0.5){ if(r > 1.0) discard; a = 0.16 + smoothstep(1.0 - uW, 1.0 - uW * 0.5, r) * 0.8 + step(r, uFill) * 0.3; }
            else if(uKind < 1.5){ if(r > 1.0 || r < 1.0 - uW) discard; a = smoothstep(1.0 - uW, 1.0 - uW * 0.4, r) * smoothstep(1.0, 0.97, r); }
            else { float e = max(abs(p.x), abs(p.y)); a = 0.18 + step(0.86, e) * 0.6 + step(abs(p.x), 1.0) * step(p.y * 0.5 + 0.5, uFill) * 0.0 + step(p.x * 0.5 + 0.5, uFill) * 0.25; }
            gl_FragColor = vec4(uCol * 1.5, a * uA); }`,
      }));
      m.visible = false; m.renderOrder = 2; scene.add(m); this.decals.push(m);
    }
    const bg = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0);
    for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; scene.add(m); this.beams.push({ m, t: 0, dur: 1 }); }
  }
  begin() { for (let i = 0; i < this.di; i++) this.decals[i].visible = false; this.di = 0; }
  private decal(kind: number, x: number, z: number, sx: number, sz: number, rot: number, color: number, fill: number, alpha: number, w: number) {
    if (this.di >= this.decals.length) return; const m = this.decals[this.di++], u = (m.material as THREE.ShaderMaterial).uniforms;
    m.position.set(x, 0.09 + this.di * 0.002, z); m.scale.set(sx, 1, sz); m.rotation.y = rot; u.uCol.value.set(color); u.uFill.value = fill; u.uA.value = alpha; u.uKind.value = kind; u.uW.value = w; m.visible = true;
  }
  /** danger circle that fills as the attack charges */
  warn(x: number, z: number, r: number, fill: number, color = 0xff3b30, alpha = 0.85) { this.decal(0, x, z, r, r, 0, color, fill, alpha, 0.1); }
  ringNow(x: number, z: number, r: number, color: number, alpha: number, w = 0.12) { this.decal(1, x, z, r, r, 0, color, 0, alpha, w); }
  lane(x: number, z: number, dx: number, dz: number, len: number, width: number, fill: number, color = 0xff3b30, alpha = 0.8) { this.decal(2, x + dx * len / 2, z + dz * len / 2, len / 2, width / 2, -Math.atan2(dz, dx), color, fill, alpha, 0.1); }
  ring(x: number, z: number, r0: number, r1: number, dur: number, color: number) { this.rings.push({ x, z, r0, r1, t: 0, dur, color }); }
  beam(x: number, z: number, color: number, dur = 0.5, radius = 0.8, height = 30) { const b = this.beams.find(q => !q.m.visible) ?? this.beams[0]; b.m.position.set(x, 0, z); b.m.scale.set(radius, height, radius); (b.m.material as THREE.MeshBasicMaterial).color.set(color); b.t = 0; b.dur = dur; b.m.visible = true; }
  hit(x: number, y: number, z: number, heavy: boolean, color = 0xffe2a0) { this.sparks.emit(x, y, z, heavy ? 22 : 10, color, heavy ? 11 : 7, heavy ? 0.5 : 0.36, 0.35); this.sparks.emit(x, y, z, heavy ? 6 : 3, 0xffffff, 3, 0.9, 0.12, 0); }
  dust(x: number, z: number, n = 14, color = 0xb8a890) { this.sparks.emit(x, 0.2, z, n, color, 4.5, 0.7, 0.7, 2, 0.3); }
  update(dt: number, rd: number) {
    this.sparks.update(dt);
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; const k = r.t / r.dur; if (k >= 1) { this.rings.splice(i, 1); continue; } const e = 1 - (1 - k) * (1 - k); this.ringNow(r.x, r.z, r.r0 + (r.r1 - r.r0) * e, r.color, 1 - k, 0.16 * (1 - k * 0.6)); }
    for (const b of this.beams) { if (!b.m.visible) continue; b.t += rd; const k = b.t / b.dur; if (k >= 1) { b.m.visible = false; continue; } (b.m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85; b.m.scale.x = b.m.scale.z = b.m.scale.x * (1 - rd * 1.5); }
  }
}
export const tmpV = V;
