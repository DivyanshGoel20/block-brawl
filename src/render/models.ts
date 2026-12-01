import * as THREE from 'three';
import { P } from '../palette';
import { Builder, sphere, hemi, box, cyl, cone, torus, capsule, lathe, extrude } from './geo';
import { mulberry } from './print';

const PI = Math.PI;
const eye = (b: Builder, x: number, y: number, z: number, r: number, white = P.white, pupil = 0.5) => {
  b.pair(sphere(1, 10, 8), white, { p: [x, y, z], s: [r, r * 1.1, r * 0.6] });
  b.pair(sphere(1, 8, 6), P.sumi, { p: [x * 0.96, y - r * 0.05, z + r * 0.5], s: [r * pupil, r * pupil * 1.1, r * 0.3] });
};

// ---------- enemies ----------
/** Daruma — plain ETH transfer. A rolling red doll. */
export function daruma() {
  const b = new Builder();
  b.add(sphere(1, 18, 14), P.beni, { p: [0, 0.74, 0], s: [0.82, 0.76, 0.8], grad: P.vermilion });
  b.add(sphere(1, 14, 10), P.white, { p: [0, 0.88, 0.4], s: [0.52, 0.42, 0.42] });
  eye(b, 0.2, 0.93, 0.78, 0.14, P.white, 0.55);
  b.pair(box(0.34, 0.1, 0.1), P.sumi, { p: [0.22, 1.13, 0.72], r: [0, 0, 0.42] });
  b.pair(box(0.3, 0.07, 0.07), P.sumi, { p: [0.17, 0.7, 0.8], r: [0, 0, -0.5] });
  b.add(sphere(1, 8, 6), P.beni, { p: [0, 0.82, 0.83], s: [0.07, 0.06, 0.05] });
  b.add(torus(0.2, 0.04, PI * 1.5, 5, 12), P.gold, { p: [0, 0.34, 0.7], r: [-0.5, 0, PI * 0.75] });
  b.pair(torus(0.16, 0.035, PI * 1.3, 5, 10), P.gold, { p: [0.5, 0.55, 0.52], r: [-0.2, 0.75, 0.3] });
  return [b.build()];
}
/** Zeni — ERC-20 transfer. A walking mon coin that throws change. */
export function zeni() {
  const b = new Builder();
  b.add(cyl(0.62, 0.62, 0.14, 22), P.ochre, { p: [0, 1.0, 0], r: [PI / 2, 0, 0] });
  b.add(torus(0.6, 0.065, PI * 2, 6, 22), P.gold, { p: [0, 1.0, 0] });
  b.add(box(0.3, 0.3, 0.2), P.sumi, { p: [0, 1.0, 0] });
  b.add(torus(0.21, 0.035, PI * 2, 4, 4), P.gold, { p: [0, 1.0, 0.06], r: [0, 0, PI / 4], s: [1, 1, 0.8] });
  b.add(box(0.1, 0.12, 0.17), P.brown, { p: [0, 1.38, 0] }).add(box(0.12, 0.1, 0.17), P.brown, { p: [0, 0.62, 0] });
  eye(b, 0.36, 1.06, 0.08, 0.11, P.white, 0.55);
  b.pair(box(0.2, 0.05, 0.06), P.sumi, { p: [0.36, 1.22, 0.08], r: [0, 0, 0.35] });
  b.pair(cyl(0.05, 0.05, 0.42, 6), P.sumi, { p: [0.2, 0.22, 0] });
  b.pair(sphere(1, 8, 6), P.sumi, { p: [0.2, 0.05, 0.08], s: [0.12, 0.06, 0.2] });
  b.pair(cyl(0.035, 0.035, 0.42, 6), P.sumi, { p: [0.76, 0.92, 0], r: [0, 0, -1.0] });
  b.pair(sphere(1, 6, 5), P.sumi, { p: [0.95, 0.8, 0], s: 0.07 });
  return [b.build()];
}
function koiGeo(body: number, body2: number, patch: number, belly: number) {
  const b = new Builder();
  const prof: [number, number][] = [[0.0, -0.62], [0.07, -0.5], [0.17, -0.2], [0.24, 0.12], [0.22, 0.38], [0.13, 0.55], [0, 0.63]];
  b.add(lathe(prof, 12), body2, { r: [PI / 2, 0, 0], s: [0.78, 1, 1.05], grad: body, gradAxis: 'y' });
  b.add(sphere(1, 10, 8), belly, { p: [0, -0.08, 0.1], s: [0.15, 0.17, 0.42] });
  b.add(sphere(1, 10, 8), patch, { p: [0, 0.12, 0.32], s: [0.17, 0.16, 0.2] });
  b.add(sphere(1, 10, 8), patch, { p: [0.03, 0.14, -0.12], s: [0.15, 0.13, 0.18] });
  b.add(cone(0.3, 0.46, 6), patch, { p: [0, 0.02, -0.78], r: [PI / 2, 0, 0], s: [0.1, 1, 1] });
  b.add(cone(0.14, 0.3, 4), patch, { p: [0, 0.3, -0.05], r: [-0.7, 0, 0], s: [0.12, 1, 1] });
  b.pair(sphere(1, 6, 5), body, { p: [0.2, -0.08, 0.2], r: [0, 0, -0.5], s: [0.16, 0.03, 0.1] });
  b.pair(sphere(1, 6, 5), P.sumi, { p: [0.13, 0.07, 0.48], s: 0.04 });
  return b.build();
}
/** Twin koi — a swap. Two fish forever trading places. */
export const koi = () => [koiGeo(P.white, P.white, P.vermilion, P.white), koiGeo(P.prussian, P.prussianDeep, P.prussianDeep, P.prussianPale)];
/** Hanko — an approval. A jade seal that stamps you. */
export function hanko() {
  const b = new Builder();
  b.add(lathe([[0.52, 0.2], [0.46, 0.25], [0.44, 0.95], [0.3, 1.05], [0.22, 1.2], [0.3, 1.36], [0.2, 1.48], [0, 1.5]], 10), P.green, { grad: P.greenPale });
  b.add(cyl(0.54, 0.54, 0.2, 10), P.beni, { p: [0, 0.1, 0] });
  b.add(torus(0.45, 0.04, PI * 2, 5, 12), P.gold, { p: [0, 0.96, 0], r: [PI / 2, 0, 0] });
  eye(b, 0.17, 0.68, 0.43, 0.1, P.white, 0.5);
  b.pair(box(0.24, 0.07, 0.07), P.sumi, { p: [0.17, 0.83, 0.44], r: [0, 0, 0.4] });
  b.add(box(0.2, 0.05, 0.06), P.sumi, { p: [0, 0.45, 0.47] });
  return [b.build()];
}
/** Maneki-neko — an NFT mint. Kill it and it mints copies of itself. */
export function neko() {
  const b = new Builder();
  b.add(lathe([[0, 0], [0.42, 0.02], [0.52, 0.3], [0.45, 0.62], [0.3, 0.85], [0, 0.92]], 12), P.white);
  b.add(sphere(1, 14, 10), P.white, { p: [0, 1.17, 0.02], s: [0.44, 0.39, 0.4] });
  b.pair(cone(0.16, 0.24, 4), P.white, { p: [0.26, 1.54, 0], r: [0, 0, -0.25] });
  b.pair(cone(0.09, 0.15, 4), P.pink, { p: [0.26, 1.52, 0.05], r: [0, 0, -0.25] });
  b.pair(sphere(1, 8, 6), P.sumi, { p: [0.17, 1.22, 0.37], s: [0.05, 0.09, 0.04] });
  b.add(sphere(1, 6, 5), P.rose, { p: [0, 1.12, 0.41], s: [0.045, 0.035, 0.03] });
  b.pair(box(0.24, 0.016, 0.016), P.sumi, { p: [0.33, 1.12, 0.3], r: [0, -0.4, 0.12] });
  b.pair(box(0.24, 0.016, 0.016), P.sumi, { p: [0.33, 1.06, 0.3], r: [0, -0.4, -0.12] });
  b.pair(sphere(1, 6, 5), P.pink, { p: [0.27, 1.07, 0.3], s: [0.07, 0.05, 0.04] });
  b.add(torus(0.3, 0.055, PI * 2, 5, 14), P.beni, { p: [0, 0.88, 0], r: [PI / 2, 0, 0] });
  b.add(sphere(0.1, 8, 6), P.gold, { p: [0, 0.8, 0.34] });
  b.add(sphere(1, 8, 6), P.ochre, { p: [0.2, 1.42, 0.08], s: [0.2, 0.12, 0.2] });
  b.add(sphere(1, 8, 6), P.sumi, { p: [-0.36, 0.48, 0.14], s: [0.2, 0.24, 0.22] });
  b.add(sphere(1, 8, 6), P.ochre, { p: [0.3, 0.3, -0.25], s: [0.25, 0.22, 0.25] });
  b.add(sphere(1, 10, 6), P.gold, { p: [-0.1, 0.42, 0.5], r: [0, 0, 0.3], s: [0.16, 0.24, 0.05] });
  b.add(capsule(0.09, 0.2), P.white, { p: [-0.32, 0.52, 0.36], r: [0.5, 0, 0.5] });
  b.pair(sphere(1, 8, 6), P.white, { p: [0.24, 0.07, 0.36], s: [0.16, 0.1, 0.2] });
  b.add(sphere(1, 6, 5), P.white, { p: [0.1, 0.2, -0.5], s: [0.12, 0.2, 0.12] });
  const a = new Builder();
  a.add(capsule(0.1, 0.36), P.white, { p: [0, 0.25, 0] });
  a.add(sphere(0.14, 8, 6), P.white, { p: [0, 0.52, 0.05] });
  a.add(sphere(1, 6, 5), P.pink, { p: [0, 0.52, 0.17], s: [0.07, 0.06, 0.03] });
  return [b.build(), a.build()];
}
/** Tōrō — a contract deployment. A stone lantern that stays put and fires. */
export function toro(withEye = true) {
  const b = new Builder();
  b.add(lathe([[0.62, 0], [0.62, 0.12], [0.4, 0.2], [0.22, 0.3], [0.18, 0.9], [0.3, 1.0], [0.52, 1.05], [0.52, 1.16], [0, 1.16]], 6), P.stoneDark, { grad: P.stone });
  b.add(box(0.62, 0.5, 0.62), P.stone, { p: [0, 1.4, 0] });
  for (let i = 0; i < 4; i++) b.add(box(0.38, 0.32, 0.06), P.gold, { p: [Math.sin(i * PI / 2) * 0.3, 1.4, Math.cos(i * PI / 2) * 0.3], r: [0, i * PI / 2, 0] });
  if (withEye) b.add(sphere(1, 8, 6), P.sumi, { p: [0, 1.4, 0.33], s: [0.05, 0.13, 0.03] });
  b.add(cone(0.95, 0.5, 6), P.stoneDark, { p: [0, 1.88, 0], grad: P.stone });
  b.add(cyl(0.95, 0.9, 0.07, 6), P.stoneDark, { p: [0, 1.65, 0] });
  b.add(sphere(0.13, 8, 6), P.stone, { p: [0, 2.18, 0] });
  b.add(sphere(1, 8, 5), P.green, { p: [0.3, 1.86, 0.25], s: [0.3, 0.07, 0.25] });
  b.add(sphere(1, 8, 5), P.green, { p: [-0.35, 0.16, 0.3], s: [0.25, 0.08, 0.2] });
  return [b.build()];
}
/** Karakasa — a generic contract call. A one-legged umbrella. */
export function kasa() {
  const b = new Builder();
  b.add(cone(0.62, 1.3, 12), P.purple, { p: [0, 1.25, 0], grad: P.rose });
  const tilt = Math.atan(0.62 / 1.3);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; b.add(box(0.035, 1.36, 0.035), P.ochre, { p: [Math.sin(a) * 0.325, 1.25, Math.cos(a) * 0.325], r: [-tilt, a, 0], ro: 'YXZ' }); }
  b.add(torus(0.62, 0.045, PI * 2, 5, 12), P.ochre, { p: [0, 0.6, 0], r: [PI / 2, 0, 0] });
  b.add(sphere(0.07, 6, 5), P.ochre, { p: [0, 1.93, 0] });
  b.add(sphere(0.21, 12, 10), P.white, { p: [0, 1.16, 0.3] });
  b.add(sphere(1, 8, 6), P.sumi, { p: [0, 1.15, 0.49], s: [0.1, 0.11, 0.05] });
  b.add(sphere(1, 8, 6), P.sumi, { p: [0, 0.82, 0.48], s: [0.2, 0.06, 0.06] });
  b.add(box(0.14, 0.4, 0.04), P.beni, { p: [0, 0.66, 0.56], r: [0.3, 0, 0] });
  b.add(sphere(1, 6, 5), P.beni, { p: [0, 0.47, 0.62], s: [0.07, 0.06, 0.03] });
  b.add(cyl(0.09, 0.07, 0.6, 7), P.skin, { p: [0, 0.32, 0] });
  b.add(box(0.34, 0.06, 0.5), P.wood, { p: [0, 0.14, 0.04] });
  b.add(box(0.3, 0.12, 0.06), P.wood, { p: [0, 0.06, 0.18] }).add(box(0.3, 0.12, 0.06), P.wood, { p: [0, 0.06, -0.1] });
  b.pair(cyl(0.035, 0.03, 0.4, 5), P.skin, { p: [0.55, 0.95, 0.1], r: [0, 0, -1.1] });
  return [b.build()];
}
/** Hitodama — a failed transaction. A ghost flame that fizzles on you. */
export function hitodama() {
  const b = new Builder();
  b.add(lathe([[0, 0], [0.2, 0.05], [0.34, 0.25], [0.36, 0.45], [0.28, 0.68], [0.16, 0.9], [0.08, 1.1], [0.03, 1.3], [0, 1.4]], 10), P.white, { p: [0, 0.5, 0], grad: P.prussianLight });
  b.add(sphere(0.07, 6, 5), P.prussianLight, { p: [0.09, 1.9, 0] });
  b.add(sphere(1, 8, 6), P.white, { p: [0, 0.8, 0.12], s: [0.2, 0.2, 0.2] });
  b.pair(sphere(1, 6, 5), P.sumi, { p: [0.12, 0.92, 0.3], s: [0.05, 0.085, 0.04] });
  b.add(sphere(1, 6, 5), P.sumi, { p: [0, 0.76, 0.34], s: [0.05, 0.06, 0.03] });
  return [b.build()];
}
/** Umibōzu — a blob transaction. Slow, huge, slams ink rings. */
export function umibozu() {
  const b = new Builder();
  b.add(sphere(1, 18, 14), P.sumi, { p: [0, 0.5, 0], s: [1.2, 1.5, 1.2], grad: P.prussianDeep });
  b.pair(sphere(0.22, 10, 8), P.white, { p: [0.42, 1.38, 0.94] });
  b.pair(sphere(0.07, 6, 5), P.sumi, { p: [0.43, 1.37, 1.14] });
  b.pair(sphere(1, 8, 6), P.prussianDeep, { p: [1.15, 0.4, 0.3], s: [0.4, 0.5, 0.4] });
  b.add(cyl(1.75, 1.85, 0.06, 18), P.prussianDeep, { p: [0, 0.03, 0] });
  b.add(torus(1.5, 0.05, PI * 2, 4, 20), P.prussianLight, { p: [0, 0.07, 0], r: [PI / 2, 0, 0] });
  return [b.build()];
}
/** Kamaitachi — an MEV bot. A sickle-weasel that goes for your back. */
export function kama() {
  const b = new Builder();
  b.add(capsule(0.2, 0.7), P.ochre, { p: [0, 0.45, 0], r: [PI / 2, 0, 0] });
  b.add(capsule(0.15, 0.6), P.white, { p: [0, 0.38, 0.03], r: [PI / 2, 0, 0] });
  b.add(sphere(1, 10, 8), P.ochre, { p: [0, 0.6, 0.6], s: [0.2, 0.18, 0.24] });
  b.add(cone(0.1, 0.22, 6), P.white, { p: [0, 0.56, 0.86], r: [PI / 2, 0, 0] });
  b.add(sphere(0.035, 5, 4), P.sumi, { p: [0, 0.57, 0.97] });
  b.pair(cone(0.06, 0.12, 4), P.ochre, { p: [0.12, 0.78, 0.55] });
  b.pair(box(0.1, 0.03, 0.03), P.sumi, { p: [0.1, 0.66, 0.78], r: [0, 0, 0.5] });
  b.add(capsule(0.1, 0.5), P.ochre, { p: [0, 0.75, -0.62], r: [-0.9, 0, 0] });
  b.add(sphere(0.11, 6, 5), P.white, { p: [0, 0.98, -0.9] });
  for (const z of [0.3, -0.3]) b.pair(cyl(0.05, 0.04, 0.3, 5), P.ochre, { p: [0.15, 0.15, z] });
  b.pair(torus(0.42, 0.05, PI * 0.9, 4, 10), P.white, { p: [0.4, 0.62, 0.5], r: [PI / 2, 0, -0.6], s: [1, 1, 0.3], grad: P.prussianPale });
  b.pair(cyl(0.03, 0.03, 0.3, 5), P.woodDark, { p: [0.28, 0.5, 0.2], r: [0, 0, -1.2] });
  b.add(torus(0.62, 0.03, PI * 1.2, 4, 14), P.white, { p: [0, 0.45, 0], r: [PI / 2, 0, 0.4] });
  b.add(torus(0.5, 0.025, PI * 1.0, 4, 12), P.white, { p: [0, 0.7, -0.1], r: [PI / 2, 0, 3.2] });
  return [b.build()];
}
/** Oni — the fattest transaction in the block. */
export function oni(skinLo = P.beni, skinHi = P.vermilion, cloth = P.ochre) {
  const b = new Builder();
  b.pair(cyl(0.36, 0.3, 1.0, 8), skinLo, { p: [0.45, 0.5, 0] });
  b.pair(sphere(1, 8, 6), skinLo, { p: [0.45, 0.12, 0.15], s: [0.4, 0.2, 0.52] });
  b.add(cyl(0.95, 1.08, 0.85, 12), cloth, { p: [0, 1.35, 0] });
  for (let i = 0; i < 9; i++) { const a = i * PI * 2 / 9; b.add(box(0.09, 0.5, 0.08), P.sumi, { p: [Math.sin(a) * 1.02, 1.3 + (i % 2) * 0.12, Math.cos(a) * 1.02], r: [0.15, a, 0.5], ro: 'YXZ' }); }
  b.add(sphere(1, 16, 12), skinLo, { p: [0, 2.45, 0], s: [1.15, 1.2, 0.95], grad: skinHi });
  b.pair(torus(0.36, 0.035, PI, 4, 10), P.sumi, { p: [0.42, 2.85, 0.8], r: [0.25, 0.3, PI] });
  b.add(sphere(0.06, 6, 5), P.sumi, { p: [0, 2.0, 0.94] });
  b.add(sphere(1, 16, 12), skinHi, { p: [0, 3.75, 0], s: [0.75, 0.72, 0.72] });
  b.pair(cone(0.17, 0.65, 6), P.ochre, { p: [0.4, 4.52, 0.15], r: [0, 0, -0.28], grad: P.white });
  b.add(sphere(1, 10, 8), P.sumi, { p: [0, 3.98, -0.35], s: [0.85, 0.72, 0.6] });
  b.pair(sphere(1, 8, 6), P.sumi, { p: [0.72, 3.6, -0.12], s: [0.3, 0.42, 0.36] });
  b.pair(box(0.46, 0.15, 0.15), P.sumi, { p: [0.3, 4.03, 0.62], r: [0, 0, 0.42] });
  b.pair(sphere(0.15, 8, 6), P.gold, { p: [0.28, 3.84, 0.62] });
  b.pair(sphere(0.06, 6, 5), P.sumi, { p: [0.27, 3.83, 0.76] });
  b.add(sphere(1, 8, 6), skinLo, { p: [0, 3.66, 0.74], s: [0.15, 0.13, 0.13] });
  b.add(box(0.62, 0.22, 0.1), P.sumi, { p: [0, 3.36, 0.64] });
  b.add(box(0.44, 0.07, 0.08), P.white, { p: [0, 3.44, 0.68] });
  b.pair(cone(0.07, 0.28, 5), P.white, { p: [0.24, 3.42, 0.72] });
  b.add(capsule(0.3, 0.9), skinLo, { p: [-1.28, 2.5, 0.1], r: [0, 0, -0.35] });
  b.add(sphere(0.37, 10, 8), skinHi, { p: [-1.52, 1.75, 0.2] });
  b.add(torus(0.33, 0.06, PI * 2, 5, 10), P.gold, { p: [-1.38, 2.2, 0.14], r: [PI / 2, -0.35, 0] });
  const a = new Builder();
  a.add(capsule(0.3, 0.9), skinLo, { p: [0.15, -0.6, 0], r: [0, 0, 0.2] });
  a.add(sphere(0.37, 10, 8), skinHi, { p: [0.25, -1.3, 0.1] });
  a.add(torus(0.33, 0.06, PI * 2, 5, 10), P.gold, { p: [0.2, -0.9, 0.03], r: [PI / 2, 0.2, 0] });
  a.add(cyl(0.36, 0.15, 2.7, 8), P.sumiSoft, { p: [0.25, -1.3, 1.25], r: [PI / 2, 0, 0], grad: P.woodDark });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 6; i++) { const an = i * PI / 3 + k * 0.5, rr = 0.23 + k * 0.035; a.add(cone(0.07, 0.16, 4), P.gold, { p: [0.25 + Math.sin(an) * rr, -1.3 + Math.cos(an) * rr, 1.1 + k * 0.42], r: [0, 0, -an] }); }
  a.add(torus(0.17, 0.04, PI * 2, 4, 8), P.gold, { p: [0.25, -1.3, 0.35] });
  return [b.build(), a.build()];
}

// ---------- weapons / pickups / fx props ----------
export function wave(width = 4) {
  const b = new Builder(), rnd = mulberry(3);
  const prof: [number, number][] = [[-2.7, 0], [-2.0, 0.28], [-1.3, 0.7], [-0.5, 1.3], [0.2, 1.72], [0.7, 1.7], [1.05, 1.45], [1.15, 1.12], [0.85, 1.26], [0.6, 1.2], [0.42, 0.95], [0.4, 0.6], [0.55, 0.3], [0.9, 0.1], [1.4, 0]];
  const n = Math.max(3, Math.round(width * 1.25)), sw = width / n;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n * 2 - 1, x = u * width / 2;
    const h = (0.55 + 0.45 * Math.cos(u * 1.4)) * (0.94 + rnd() * 0.12), fwd = (1 - u * u) * 0.9 + (rnd() - 0.5) * 0.2;
    b.add(extrude(prof, sw * 1.02), P.prussianDeep, { p: [x, 0, fwd], r: [0, -PI / 2, 0], s: [1, h, 1], grad: P.prussianLight });
    // pale streaks running down the back, as Hokusai draws them
    b.add(box(0.07, 0.05, 1.5), P.prussianPale, { p: [x + (rnd() - 0.5) * sw * 0.5, 0.86 * h, -0.85 + fwd], r: [-0.72 * h, 0, 0] });
    // foam: a fat white ridge along the lip, claws hooking under, spray thrown ahead
    b.add(sphere(1, 8, 6), P.white, { p: [x, 1.74 * h, 0.35 + fwd], s: [sw * 0.6, 0.26, 0.5] });
    b.add(sphere(1, 8, 6), P.white, { p: [x + (rnd() - 0.5) * 0.2, 1.5 * h, 0.98 + fwd], s: [sw * 0.56, 0.3, 0.36] });
    b.add(cone(sw * 0.32, 0.6, 5), P.white, { p: [x + (rnd() - 0.5) * 0.25, 1.12 * h, 1.14 + fwd], r: [2.5 + rnd() * 0.4, 0, (rnd() - 0.5) * 0.5] });
    if (rnd() > 0.3) b.add(sphere(0.14 + rnd() * 0.12, 6, 5), P.white, { p: [x + (rnd() - 0.5) * 0.5, 0.9 * h + rnd() * 0.9, 1.8 + rnd() * 0.9 + fwd] });
    b.add(sphere(1, 7, 5), P.white, { p: [x, 0.07, 1.5 + fwd + rnd() * 0.2], s: [sw * 0.58, 0.13, 0.34] });
  }
  return b.build();
}
export function coin() {
  const b = new Builder();
  b.add(cyl(0.22, 0.22, 0.06, 12), P.gold, { r: [PI / 2, 0, 0] });
  b.add(box(0.11, 0.11, 0.08), P.sumi);
  return b.build();
}
export function shuriken() {
  const pts: [number, number][] = [];
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, r = i % 2 ? 0.1 : 0.34; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return new Builder().add(extrude(pts, 0.05), P.prussianPale, { r: [PI / 2, 0, 0] }).add(cyl(0.05, 0.05, 0.07, 6), P.sumi).build();
}
export function crane() {
  const b = new Builder();
  b.add(cone(0.1, 0.5, 4), P.white, { r: [PI / 2, 0, 0], s: [0.7, 1, 1] });
  b.add(cone(0.05, 0.3, 4), P.white, { p: [0, 0.14, 0.26], r: [0.5, 0, 0] });
  b.add(cone(0.03, 0.12, 4), P.vermilion, { p: [0, 0.27, 0.38], r: [1.9, 0, 0] });
  b.add(cone(0.05, 0.36, 4), P.white, { p: [0, 0.13, -0.3], r: [-0.8, 0, 0] });
  b.pair(cone(0.2, 0.62, 3), P.white, { p: [0.3, 0.1, 0], r: [0.0, 0, -1.25], s: [1, 1, 0.1], grad: P.vermilion });
  return b.build();
}
export function fireball() {
  const b = new Builder();
  b.add(sphere(0.3, 10, 8), P.vermilion, { grad: P.gold });
  b.add(cone(0.22, 0.6, 6), P.vermilion, { p: [0, 0.1, -0.38], r: [-PI / 2 + 0.3, 0, 0], grad: P.gold });
  b.add(sphere(0.14, 6, 5), P.white, { p: [0, 0, 0.12] });
  return b.build();
}
export function onigiri() {
  const b = new Builder();
  b.add(cone(0.34, 0.5, 3), P.white, { p: [0, 0.3, 0], s: [1, 1, 0.5], r: [0, PI / 6, 0] });
  b.add(sphere(1, 8, 6), P.white, { p: [0, 0.2, 0], s: [0.3, 0.2, 0.17] });
  b.add(box(0.26, 0.2, 0.2), P.sumi, { p: [0, 0.14, 0] });
  return b.build();
}
export const ring = () => new Builder().add(torus(1, 0.05, PI * 2, 5, 40), P.sumi, { r: [PI / 2, 0, 0] }).build();

// ---------- scenery ----------
export function pine(seed = 1) {
  const r = mulberry(seed), b = new Builder();
  let x = 0, y = 0, z = 0, lean = (r() - 0.5) * 0.8;
  for (let i = 0; i < 4; i++) {
    const h = 1.3 - i * 0.12;
    b.add(cyl(0.2 - i * 0.035, 0.26 - i * 0.035, h, 7), P.woodDark, { p: [x + lean * h * 0.25, y + h / 2, z], r: [0, 0, -lean * 0.5], grad: P.brown });
    x += lean * h * 0.5; y += h * 0.92; lean += (r() - 0.5) * 0.9;
    if (i > 0) for (let k = 0; k < 2; k++) {
      const a = r() * PI * 2, d = 0.9 + r() * 0.9, w = 1.0 + r() * 0.7;
      b.add(sphere(1, 9, 6), P.pine, { p: [x + Math.cos(a) * d, y + (r() - 0.3) * 0.4, z + Math.sin(a) * d], s: [w, 0.26, w * 0.8], grad: P.green });
    }
  }
  b.add(sphere(1, 9, 6), P.pine, { p: [x, y + 0.15, z], s: [1.3, 0.34, 1.1], grad: P.green });
  return b.build();
}
export function rock(seed = 1, color = P.stoneDark, top = P.stone) {
  const r = mulberry(seed);
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.getAttribute('position');
  const seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(2)},${pos.getY(i).toFixed(2)},${pos.getZ(i).toFixed(2)}`;
    let s = seen.get(k); if (s === undefined) { s = 0.7 + r() * 0.6; seen.set(k, s); }
    pos.setXYZ(i, pos.getX(i) * s, Math.max(-0.2, pos.getY(i) * s * 0.9), pos.getZ(i) * s);
  }
  g.computeVertexNormals();
  return new Builder().add(g, color, { grad: top }).build();
}
export function torii() {
  const b = new Builder();
  b.pair(cyl(0.3, 0.36, 7, 10), P.vermilion, { p: [3, 3.5, 0], r: [0, 0, 0.03] });
  b.pair(cyl(0.44, 0.44, 0.7, 10), P.sumi, { p: [3.1, 0.35, 0] });
  b.add(box(8.6, 0.42, 0.6), P.vermilion, { p: [0, 6.8, 0] });
  b.add(box(9.6, 0.36, 0.78), P.sumi, { p: [0, 7.2, 0] });
  b.pair(box(1.4, 0.36, 0.78), P.sumi, { p: [4.9, 7.32, 0], r: [0, 0, 0.2] });
  b.add(box(7.2, 0.36, 0.42), P.vermilion, { p: [0, 5.4, 0] });
  b.add(box(0.5, 1.0, 0.3), P.sumi, { p: [0, 6.1, 0] });
  return b.build();
}
export function fuji() {
  const b = new Builder();
  b.add(lathe([[1.25, 0], [0.8, 0.14], [0.45, 0.44], [0.22, 0.76], [0.1, 0.97], [0.06, 1]], 28), P.prussianPale, { grad: P.prussian });
  b.add(lathe([[0.19, 0.83], [0.105, 0.975], [0.065, 1.005], [0.0, 1.005]], 28), P.white);
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; const l = 0.1 + (i * 7 % 5) * 0.035; b.add(cone(0.045, l * 2, 4), P.white, { p: [Math.sin(a) * 0.235, 0.775 - l * 0.4, Math.cos(a) * 0.235], r: [PI - 0.42, a, 0], ro: 'YXZ' }); }
  return b.build();
}
export function mistBand(len = 10) {
  return new Builder().add(capsule(0.5, len, 10), P.paper, { r: [0, 0, PI / 2], s: [1, 1, 0.2] }).build();
}
export function woodblock(size: number, thick: number) {
  const b = new Builder();
  b.add(box(size, thick, size), P.woodDark, { p: [0, thick / 2, 0], grad: P.wood });
  b.add(box(size * 0.94, 0.3, size * 0.94), P.sumi, { p: [0, -0.1, 0] });
  for (const s of [-1, 1]) b.add(box(size * 0.5, thick * 0.5, 1.6), P.woodDark, { p: [0, thick * 0.6, s * (size / 2 + 0.6)] });
  return b.build();
}

// ---------- the ronin ----------
export interface Ronin { root: THREE.Group; hips: THREE.Group; torso: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; footL: THREE.Mesh; footR: THREE.Mesh; blade: THREE.Mesh; meshes: THREE.Mesh[]; }
import { inkMesh } from './print';
export function ronin(): Ronin {
  const meshes: THREE.Mesh[] = [];
  const mk = (b: Builder, o: { double?: boolean } = {}) => { const m = inkMesh(b.build(), { own: true, double: o.double }); meshes.push(m); return m; };
  const root = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  hips.position.y = 0.92; root.add(hips);
  // hakama + obi
  hips.add(mk(new Builder()
    .add(cyl(0.3, 0.5, 0.86, 10), P.prussianDeep, { p: [0, -0.43, 0], grad: P.prussian })
    .add(cyl(0.32, 0.32, 0.16, 10), P.vermilion, { p: [0, 0.04, 0] })
    .add(sphere(1, 6, 5), P.vermilion, { p: [0, 0.04, -0.33], s: [0.16, 0.12, 0.08] })));
  // scabbard
  hips.add(mk(new Builder().add(cyl(0.04, 0.03, 1.1, 6), P.sumi, { p: [-0.38, -0.05, -0.25], r: [1.25, 0.2, 0] }).add(sphere(0.05, 5, 4), P.gold, { p: [-0.46, -0.22, -0.76] })));
  hips.add(torso);
  torso.add(mk(new Builder()
    .add(cyl(0.36, 0.3, 0.62, 10), P.sumiSoft, { p: [0, 0.36, 0], grad: P.purple })
    .add(box(0.1, 0.5, 0.06), P.white, { p: [0.07, 0.42, 0.29], r: [0, 0, 0.3] })
    .add(box(0.1, 0.5, 0.06), P.white, { p: [-0.07, 0.42, 0.29], r: [0, 0, -0.3] })
    .add(sphere(1, 8, 6), P.sumiSoft, { p: [0.36, 0.56, 0], s: [0.17, 0.14, 0.2] })
    .add(sphere(1, 8, 6), P.sumiSoft, { p: [-0.36, 0.56, 0], s: [0.17, 0.14, 0.2] })));
  head.position.y = 0.84; torso.add(head);
  head.add(mk(new Builder()
    .add(sphere(0.2, 10, 8), P.skin, { p: [0, 0, 0] })
    .add(sphere(1, 6, 5), P.sumi, { p: [0.08, 0.0, 0.18], s: [0.03, 0.045, 0.02] })
    .add(sphere(1, 6, 5), P.sumi, { p: [-0.08, 0.0, 0.18], s: [0.03, 0.045, 0.02] })
    .add(torus(0.2, 0.07, PI * 2, 5, 10), P.vermilion, { p: [0, -0.17, 0], r: [PI / 2, 0, 0] })));
  // kasa hat
  const hat = new Builder().add(cone(0.72, 0.34, 16), P.strawDark, { p: [0, 0.27, 0], grad: P.straw });
  for (const [rr, yy] of [[0.5, 0.22], [0.28, 0.33]] as const) hat.add(torus(rr, 0.016, PI * 2, 4, 16), P.brown, { p: [0, yy, 0], r: [PI / 2, 0, 0] });
  hat.add(sphere(0.06, 6, 5), P.brown, { p: [0, 0.45, 0] });
  hat.add(cyl(0.7, 0.72, 0.03, 16), P.brown, { p: [0, 0.1, 0] });
  head.add(mk(hat));
  const arm = (side: number) => new Builder()
    .add(cyl(0.1, 0.19, 0.52, 8), P.sumiSoft, { p: [0, -0.24, 0], grad: P.purple })
    .add(sphere(0.085, 6, 5), P.skin, { p: [0, -0.55, 0] });
  armL.position.set(-0.4, 0.56, 0); armR.position.set(0.4, 0.56, 0); torso.add(armL, armR);
  armL.add(mk(arm(-1))); armR.add(mk(arm(1)));
  // katana runs down the arm's -Y so swinging the arm swings the blade
  const blade = mk(new Builder()
    .add(cyl(0.032, 0.032, 0.34, 6), P.sumi, { p: [0, -0.55, 0] })
    .add(cyl(0.1, 0.1, 0.03, 8), P.gold, { p: [0, -0.74, 0] })
    .add(box(0.022, 1.3, 0.085), P.white, { p: [0, -1.4, 0], grad: P.prussianPale, gradAxis: 'z' })
    .add(cone(0.06, 0.16, 4), P.white, { p: [0, -2.12, 0], r: [PI, PI / 4, 0], s: [0.26, 1, 1] }));
  armR.add(blade);
  const foot = () => mk(new Builder().add(box(0.17, 0.1, 0.3), P.white, { p: [0, 0.1, 0.04] }).add(box(0.2, 0.05, 0.34), P.wood, { p: [0, 0.03, 0.04] }));
  const footL = foot(), footR = foot(); footL.position.x = -0.17; footR.position.x = 0.17; root.add(footL, footR);
  return { root, hips, torso, head, armL, armR, footL, footR, blade, meshes };
}
