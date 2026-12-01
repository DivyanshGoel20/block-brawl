import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rgb } from '../palette';

export interface TRS { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number; grad?: number; gradAxis?: 'x' | 'y' | 'z'; ro?: THREE.EulerOrder; }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Collects primitives, bakes a flat colour (optionally a bokashi gradient) into vertex colours, merges into one geometry. */
export class Builder {
  parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, color: number, t: TRS = {}): this {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const n = pos.count;
    const col = new Float32Array(n * 3);
    const a = rgb(color);
    if (t.grad !== undefined) {
      const b = rgb(t.grad);
      g.computeBoundingBox();
      const ax = t.gradAxis ?? 'y';
      const bb = g.boundingBox!;
      const lo = bb.min[ax], span = Math.max(1e-6, bb.max[ax] - bb.min[ax]);
      for (let i = 0; i < n; i++) {
        const v = ax === 'x' ? pos.getX(i) : ax === 'y' ? pos.getY(i) : pos.getZ(i);
        let k = (v - lo) / span; k = k * k * (3 - 2 * k);
        col[i * 3] = a[0] + (b[0] - a[0]) * k; col[i * 3 + 1] = a[1] + (b[1] - a[1]) * k; col[i * 3 + 2] = a[2] + (b[2] - a[2]) * k;
      }
    } else for (let i = 0; i < n; i++) { col[i * 3] = a[0]; col[i * 3 + 1] = a[1]; col[i * 3 + 2] = a[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const s = t.s ?? 1;
    _p.fromArray(t.p ?? [0, 0, 0]);
    _e.set(...(t.r ?? [0, 0, 0]) as [number, number, number], t.ro ?? 'XYZ');
    _q.setFromEuler(_e);
    if (typeof s === 'number') _s.set(s, s, s); else _s.fromArray(s);
    g.applyMatrix4(_m.compose(_p, _q, _s));
    // mirrored scales flip winding
    if (_s.x * _s.y * _s.z < 0) flip(g);
    this.parts.push(g);
    return this;
  }
  /** add the same primitive mirrored across X as well */
  pair(geo: THREE.BufferGeometry, color: number, t: TRS = {}): this {
    this.add(geo, color, t);
    const p = t.p ?? [0, 0, 0], r = t.r ?? [0, 0, 0];
    return this.add(geo, color, { ...t, p: [-p[0], p[1], p[2]], r: [r[0], -r[1], -r[2]] });
  }
  merge(other: THREE.BufferGeometry, t: TRS = {}): this {
    const g = other.clone();
    const s = t.s ?? 1;
    _p.fromArray(t.p ?? [0, 0, 0]); _e.set(...(t.r ?? [0, 0, 0]) as [number, number, number]); _q.setFromEuler(_e);
    if (typeof s === 'number') _s.set(s, s, s); else _s.fromArray(s);
    g.applyMatrix4(_m.compose(_p, _q, _s));
    g.deleteAttribute('oNormal');
    this.parts.push(g);
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)!;
    addOutlineNormals(g);
    g.computeBoundingSphere();
    return g;
  }
}
function flip(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position').array as Float32Array, nn = g.getAttribute('normal').array as Float32Array, c = g.getAttribute('color').array as Float32Array;
  for (const arr of [p, nn, c]) for (let i = 0; i < arr.length; i += 9) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; }
}
/** Smoothed normals (averaged per position) so the inverted-hull ink line never splits at hard edges. */
export function addOutlineNormals(g: THREE.BufferGeometry) {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const map = new Map<string, [number, number, number]>();
  const keys: string[] = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 400)},${Math.round(pos.getY(i) * 400)},${Math.round(pos.getZ(i) * 400)}`;
    keys[i] = k;
    const e = map.get(k);
    if (e) { e[0] += nor.getX(i); e[1] += nor.getY(i); e[2] += nor.getZ(i); } else map.set(k, [nor.getX(i), nor.getY(i), nor.getZ(i)]);
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const e = map.get(keys[i])!; const l = Math.hypot(e[0], e[1], e[2]) || 1;
    out[i * 3] = e[0] / l; out[i * 3 + 1] = e[1] / l; out[i * 3 + 2] = e[2] / l;
  }
  g.setAttribute('oNormal', new THREE.BufferAttribute(out, 3));
}

// ---- primitive shorthands (cached by args) ----
const cache = new Map<string, THREE.BufferGeometry>();
const memo = <T extends THREE.BufferGeometry>(k: string, f: () => T): T => { let g = cache.get(k) as T; if (!g) { g = f(); cache.set(k, g); } return g; };
export const sphere = (r = 1, w = 14, h = 10) => memo(`s${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));
export const hemi = (r = 1, w = 14, h = 7) => memo(`h${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2));
export const box = (x = 1, y = 1, z = 1) => memo(`b${x},${y},${z}`, () => new THREE.BoxGeometry(x, y, z));
export const cyl = (rt = 1, rb = 1, h = 1, seg = 12, open = false) => memo(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
export const cone = (r = 1, h = 1, seg = 10) => memo(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg));
export const torus = (r = 1, t = 0.2, arc = Math.PI * 2, rs = 6, ts = 16) => memo(`t${r},${t},${arc},${rs},${ts}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
export const capsule = (r = 0.2, len = 1, seg = 8) => memo(`p${r},${len},${seg}`, () => new THREE.CapsuleGeometry(r, len, 4, seg));
export const lathe = (pts: [number, number][], seg = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export function extrude(pts: [number, number][], depth: number, bevel = 0): THREE.BufferGeometry {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}
