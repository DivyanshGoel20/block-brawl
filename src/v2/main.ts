import { World } from './world';
import { loadAssets, Actor, assets } from './assets';
const q = new URLSearchParams(location.search);
document.body.style.cssText = 'margin:0;overflow:hidden;background:#111';
const canvas = document.getElementById('c') as HTMLCanvasElement; canvas.style.cssText = 'display:block;width:100vw;height:100vh';
await loadAssets(() => { });
const world = new World(canvas);
world.paintBlock('26,537,416', 'ETHEREUM · 294 TX', ['0x3c7931fc661a2fa0197624344bed56211313e3966b7a5f57c0d266112b415ad3']);
const names = ['Knight', 'Barbarian', 'Mage', 'Rogue_Hooded', 'Skeleton_Minion', 'Skeleton_Warrior', 'Skeleton_Rogue', 'Skeleton_Mage'] as const;
const acts = names.map((n, i) => { const a = new Actor(n); a.root.position.set(i * 2.6 - 9, 0, 0); a.play(q.get('anim') ?? 'Idle'); world.scene.add(a.root); return a; });
console.log('clips', [...assets.clips.keys()].length);
world.yaw = +(q.get('yaw') ?? 0); world.pitch = +(q.get('pitch') ?? 0.25); world.dist = +(q.get('dist') ?? 12);
let last = performance.now();
function loop(now: number) { const dt = Math.min(0.05, (now - last) / 1000); last = now; acts.forEach(a => a.update(dt)); world.update(dt, dt, now / 1000); world.cam(+(q.get('tx') ?? 0), 1.6, +(q.get('tz') ?? 0), dt, true); world.render(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
Object.assign(window, { __ready: true, __w: world, __acts: acts });
