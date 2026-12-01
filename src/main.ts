import * as THREE from 'three';
import '@fontsource/shippori-mincho-b1/700.css';
import '@fontsource/shippori-mincho-b1/800.css';
import '@fontsource/zen-antique/400.css';
import '@fontsource/reggae-one/400.css';
import { Stage } from './render/stage';
import { Env } from './render/env';
import { inkMesh } from './render/print';
import * as M from './render/models';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
document.body.style.cssText = 'margin:0;overflow:hidden;background:#1c1a1f'; canvas.style.cssText = 'display:block;width:100vw;height:100vh';
const stage = new Stage(canvas);
const env = new Env(); stage.scene.add(env.group);
await Promise.all([document.fonts.load('400 40px "Reggae One"', 'BLOCK 0123'), document.fonts.load('700 24px "Shippori Mincho B1"', '0x1f'), document.fonts.load('400 40px "Zen Antique"', 'A')]);
env.paintPage({ chain: 'ethereum', number: 26537255, hashes: Array.from({ length: 30 }, (_, i) => '0x' + Array.from({ length: 64 }, (_, k) => ((i * 7 + k * 13 + i * k) % 16).toString(16)).join('')) });
env.paintSlab('BLOCK 26,537,255', 'ETHEREUM · 226 TX');
if (q.has('gallery')) {
  const all: [string, THREE.BufferGeometry[]][] = [['daruma', M.daruma()], ['zeni', M.zeni()], ['koi', M.koi()], ['hanko', M.hanko()], ['neko', M.neko()], ['toro', M.toro()], ['kasa', M.kasa()], ['hitodama', M.hitodama()], ['umibozu', M.umibozu()], ['kama', M.kama()], ['oni', M.oni()], ['wave', [M.wave(4)]], ['props', [M.coin(), M.shuriken(), M.crane(), M.fireball(), M.onigiri()]]];
  const sel = q.get('gallery');
  let i = 0;
  for (const [name, geos] of all) {
    if (sel && sel !== '1' && !sel.split(',').includes(name)) continue;
    const g = new THREE.Group(); g.position.set((i % 7) * 3.4 - 10, 0, Math.floor(i / 7) * 5 - 2); g.rotation.y = +(q.get('ry') ?? 0.5);
    geos.forEach((geo, k) => { const m = inkMesh(geo); if (name === 'koi') m.position.set(k ? 0.6 : -0.6, 1, 0); if (name === 'neko' && k) m.position.set(0.38, 0.95, 0.1); if (name === 'oni' && k) { m.position.set(1.15, 3.0, 0); m.rotation.x = -0.5; } if (name === 'props') m.position.set(k * 0.9 - 1.6, 0.5, 0); g.add(m); });
    stage.scene.add(g); i++;
  }
  const r = M.ronin(); r.root.position.set(-13, 0, 2); r.root.rotation.y = 0.5; r.armR.rotation.x = -1.0; stage.scene.add(r.root);
  stage.camPos.set(0, +(q.get('cy') ?? 9), +(q.get('cz') ?? 16)); stage.zoom = +(q.get('zoom') ?? 1);
  stage.follow(+(q.get('tx') ?? 0), +(q.get('tz') ?? 0), 0, true);
} else {
  stage.camPos.set(+(q.get('cx') ?? 0), +(q.get('cy') ?? 30), +(q.get('cz') ?? 26)); stage.follow(0, 0, 0, true);
  if (q.has('slab')) env.setSlab(+q.get('slab')!, true);
}
const t0 = performance.now();
function frame() { const t = (performance.now() - t0) / 1000; env.update(t); stage.render(t); requestAnimationFrame(frame); }
frame();
(window as any).__ready = true;
