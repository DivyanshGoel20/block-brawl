import '@fontsource/cinzel/700.css';
import '@fontsource/cinzel/900.css';
import { loadAssets } from './assets';
import { Game } from './game';
import { UI } from './ui';
import { fetchAccount } from '../chain/chain';

const q = new URLSearchParams(location.search), canvas = document.getElementById('c') as HTMLCanvasElement;
const boot = document.createElement('div'); boot.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;background:#0d0c14;color:#ffd678;font:700 20px Georgia,serif;z-index:9'; boot.textContent = 'Opening the arena…'; document.body.appendChild(boot);
try {
  await Promise.all([loadAssets(f => { boot.textContent = `Opening the arena… ${Math.round(f * 100)}%`; }), document.fonts.load('900 40px Cinzel', 'BLOCK 0123').catch(() => null), document.fonts.load('700 20px Cinzel', 'A').catch(() => null)]);
} catch (e) { boot.textContent = 'Could not load the game assets. Check your connection and reload.'; throw e; }
const game = new Game(canvas), ui = new UI(game); game.ui = ui; ui.state('menu'); boot.remove();
game.bot = q.has('auto'); game.requireLock = !q.has('nolock') && !game.bot;
// shareable deep links: ?hunt=vitalik.eth · ?block=15537394 · ?live=base
const chain = q.get('chain') === 'base' ? 'base' as const : 'ethereum' as const;
const go = (m: Parameters<Game['start']>[0]) => { ui.last = m; game.start(m); };
if (q.has('mock')) go({ type: 'mock', count: +(q.get('mock') || 14) });
else if (q.has('hunt')) { ui.loading(`Tracking ${q.get('hunt')}…`); fetchAccount('ethereum', q.get('hunt')!).then(account => go({ type: 'wallet', chain: 'ethereum', account }), e => { ui.loading(null); ui.toast((e as Error).message); }); }
else if (q.has('block')) go({ type: 'block', chain, number: +q.get('block')! });
else if (q.has('live')) go({ type: 'live', chain: q.get('live') === 'base' ? 'base' : 'ethereum' });
let last = performance.now();
function loop(now: number) { const dt = (now - last) / 1000; last = now; game.frame(dt); ui.hud(now / 1000); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
Object.assign(window, { __g: game, __ready: true, __sim: (sec: number, dt = 1 / 60) => { for (let t = 0; t < sec; t += dt) { game.hs = 0; game.step(game.state === 'playing' ? dt : 0, dt); game.input.endFrame(); } const p = game.player; return { state: game.state, wave: game.waveIdx, alive: game.enemies.filter(e => e.alive).length, queue: game.queue.length, hp: Math.round(p.hp), lvl: game.level, kills: game.stats.kills, parries: game.stats.parries }; } });
