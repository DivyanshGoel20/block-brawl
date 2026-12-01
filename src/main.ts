import * as THREE from 'three';
import '@fontsource/shippori-mincho-b1/700.css';
import '@fontsource/zen-antique/400.css';
import '@fontsource/reggae-one/400.css';
import { Game } from './game/game';
import { UI } from './ui/ui';
import { inkMesh } from './render/print';
import * as M from './render/models';
import { fetchAccount } from './chain/chain';

const q = new URLSearchParams(location.search);
const game = new Game(document.getElementById('c') as HTMLCanvasElement);
const ui = new UI(game); game.ui = ui;
// canvas-drawn text (floor page, damage numbers, seals) needs the faces in memory first
await Promise.all([
  document.fonts.load('400 40px "Reggae One"', 'BLOCK 0123 ドン確定討伐乱闘'), document.fonts.load('700 24px "Shippori Mincho B1"', '0x1f “”'), document.fonts.load('400 40px "Zen Antique"', 'A'),
].map(p => p.catch(() => null)));
game.env.paintPage({ chain: 'ethereum', number: 0, hashes: [] }); game.env.paintSlab('BLOCK BRAWL', '');
game.ui.state('menu');

if (q.has('gallery')) {
  const all: [string, THREE.BufferGeometry[]][] = [['daruma', M.daruma()], ['zeni', M.zeni()], ['koi', M.koi()], ['hanko', M.hanko()], ['neko', M.neko()], ['toro', M.toro()], ['kasa', M.kasa()], ['hitodama', M.hitodama()], ['umibozu', M.umibozu()], ['kama', M.kama()], ['oni', M.oni()], ['wave', [M.wave(4)]], ['props', [M.coin(), M.shuriken(), M.crane(), M.fireball(), M.onigiri()]]];
  const sel = q.get('gallery'); let i = 0;
  for (const [name, geos] of all) {
    if (sel && sel !== '1' && !sel.split(',').includes(name)) continue;
    const g = new THREE.Group(); g.position.set((i % 6) * 3.6 - 6, 0, Math.floor(i / 6) * 5 + 2); g.rotation.y = +(q.get('ry') ?? 0.5);
    geos.forEach((geo, k) => { const m = inkMesh(geo); if (name === 'koi') m.position.set(k ? 0.6 : -0.6, 1, 0); if (name === 'neko' && k) m.position.set(0.38, 0.95, 0.1); if (name === 'oni' && k) { m.position.set(1.15, 3.0, 0); m.rotation.x = -0.5; } if (name === 'props') m.position.set(k * 0.9 - 1.6, 0.5, 0); g.add(m); });
    game.stage.scene.add(g); i++;
  }
  document.getElementById('ui')!.style.display = 'none';
  game.menuCam = false; game.player.x = -10; game.player.z = 3; game.player.face = 0.5;
  game.stage.camPos.set(0, +(q.get('cy') ?? 9), +(q.get('cz') ?? 16)); game.stage.zoom = +(q.get('zoom') ?? 1);
  game.stage.follow(+(q.get('tx') ?? 0), +(q.get('tz') ?? 3), 0, true);
  game.frame = () => { game.player.pose(0, 0); game.env.update(performance.now() / 1000); game.stage.render(performance.now() / 1000); };
}
if (q.has('mock')) { game.bot = q.has('auto'); game.start({ type: 'mock', count: +(q.get('mock') || 120) }); }
// shareable deep links: ?hunt=vitalik.eth  ·  ?block=15537394  (add &chain=base for Base)
const chain = q.get('chain') === 'base' ? 'base' as const : 'ethereum' as const;
if (q.has('hunt')) { game.bot = q.has('auto'); ui.loading(`Tracking ${q.get('hunt')}…`); fetchAccount(chain, q.get('hunt')!).then(account => game.start({ type: 'wallet', chain, account }), e => { ui.loading(null); ui.toast((e as Error).message); }); }
if (q.has('block')) { game.bot = q.has('auto'); game.start({ type: 'block', chain, number: +q.get('block')! }); }
if (q.has('live')) { game.bot = q.has('auto'); game.start({ type: 'live', chain: q.get('live') === 'base' ? 'base' : 'ethereum' }); }

let last = performance.now();
function loop(now: number) { const dt = (now - last) / 1000; last = now; game.frame(dt); ui.hud(now / 1000); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
Object.assign(window, { __g: game, __ready: true, __sim: (sec: number, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) { game.hs = 0; game.step(game.state === 'levelup' || game.state === 'paused' ? 0 : dt, dt); game.input.endFrame(); } return { state: game.state, wave: game.waveIdx, alive: game.horde.aliveCount, queue: game.queue.length, hp: Math.round(game.player.hp), lvl: game.level, kills: game.stats.kills }; } });
