import * as THREE from 'three';
import { World, HALF, PILLARS } from './world';
import { Fx } from './fx';
import { Input } from './input';
import { Player, Ctl, ULT_NEED } from './player';
import { Enemy, EKind, KIND_MAP, DEFS } from './enemies';
import { UPGRADES, Upgrade } from './upgrades';
import { prop } from './assets';
import { Audio } from '../audio';
import { Account, BlockData, ChainId, CHAINS, Tx, fetchBlock, mockBlock, fmtEth, short, KIND_LABEL } from '../chain/chain';

export type Mode = { type: 'live' | 'block'; chain: ChainId; number?: number } | { type: 'wallet'; chain: ChainId; account: Account } | { type: 'mock'; count: number };
export type State = 'menu' | 'loading' | 'playing' | 'cards' | 'paused' | 'dead' | 'victory';
export interface Wave extends BlockData { title?: string; sub?: string; final?: boolean; }
export interface UIHooks {
  banner(title: string, sub: string, kind?: 'block' | 'clear' | 'boss'): void; cards(c: { u: Upgrade; lvl: number }[], pick: (i: number) => void): void; feed(html: string): void;
  over(victory: boolean): void; loading(text: string | null): void; toast(text: string): void; state(s: State): void;
  tag(label: string, sub: string, boss: boolean): HTMLElement; pop(text: string, x: number, y: number, z: number, cls?: string): void; hint(id: string, text: string): void; hurt(): void; flash(): void;
}
interface Arrow { o: THREE.Object3D; x: number; z: number; dx: number; dz: number; life: number; dmg: number; }
interface Zone { x: number; z: number; r: number; t: number; delay: number; dmg: number; }
interface Pickup { o: THREE.Object3D; x: number; z: number; t: number; }
const FIELD = 24, PAGE = 10, UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();

export class Game {
  world: World; fx: Fx; audio = new Audio(); input: Input; player: Player; enemies: Enemy[] = []; ui!: UIHooks;
  state: State = 'menu'; time = 0; diff = 1; meleeTok = 0; meleeMax = 2; rangedTok = 0; hs = 0; slowT = 0; ultT = 0; ultDone = true; bot = false; requireLock = true; ctlMoving = false;
  stats = { kills: 0, eth: 0, blocks: 0, dealt: 0, t: 0, parries: 0, byKind: {} as Record<string, number> };
  levels: Record<string, number> = {}; level = 1; xp = 0; xpNeed = 10; pending = 0;
  mode: Mode = { type: 'mock', count: 20 }; block: Wave | null = null; next: Promise<Wave> | null = null; waveIdx = 0; queue: Tx[] = []; waveTotal = 0; waveAll = 0; bossTx: Tx | null = null; spawnT = 0; ready = false; clearT = -1; runId = 0; boss: Enemy | null = null;
  arrows: Arrow[] = []; zones: Zone[] = []; pickups: Pickup[] = []; private arrowPool: THREE.Object3D[] = []; private ctl: Ctl = { mx: 0, mz: 0, light: false, heavy: false, dodge: false, block: false, spin: false, ult: false }; private proj = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.world = new World(canvas); this.fx = new Fx(this.world.scene); this.input = new Input(canvas); this.player = new Player(this);
    this.world.paintBlock('BLOCK BRAWL', 'AWAITING BLOCK', []);
    this.input.onFail = () => { this.requireLock = false; if (this.state === 'paused') { this.state = 'playing'; this.ui.state(this.state); this.audio.musicOn = true; } };
  }
  // ---------- run / wave flow ----------
  async start(mode: Mode) {
    const id = ++this.runId; this.audio.init(); this.mode = mode; this.resetRun();
    this.state = 'loading'; this.ui.state(this.state); if (this.requireLock) this.input.lock();
    this.ui.loading(mode.type === 'wallet' ? `Summoning ${mode.account.name ?? short(mode.account.address)}…` : mode.type === 'mock' ? 'Forging a practice block…' : `Waiting for the latest ${CHAINS[mode.chain].name} block…`);
    const w = await this.fetchWave(0); if (id !== this.runId) return;
    this.ui.loading(null); this.state = 'playing'; this.ui.state(this.state); this.audio.musicOn = true; this.beginWave(w);
  }
  resetRun() {
    for (const e of this.enemies) e.remove(); this.enemies.length = 0; for (const a of this.arrows) a.o.visible = false; this.arrows.length = 0; this.zones.length = 0; for (const p of this.pickups) p.o.removeFromParent(); this.pickups.length = 0;
    this.player.reset(); this.meleeTok = this.rangedTok = 0; this.stats = { kills: 0, eth: 0, blocks: 0, dealt: 0, t: 0, parries: 0, byKind: {} };
    this.levels = {}; this.level = 1; this.xp = 0; this.xpNeed = 10; this.pending = 0; this.diff = 1; this.waveIdx = 0; this.queue = []; this.block = null; this.next = null; this.boss = null; this.ready = false; this.clearT = -1; this.ultT = 0; this.world.yaw = 0; this.world.pitch = 0.36;
  }
  /** big blocks field their heaviest transactions plus an even sample of the rest, so the mix of types stays true to the block */
  private pick(txs: Tx[], n: number): Tx[] {
    if (txs.length <= n) return txs.slice();
    const w = (t: Tx) => t.valueEth * 1000 + t.gas / 21000, sorted = txs.slice().sort((a, b) => w(b) - w(a)), top = sorted.slice(0, Math.floor(n / 2)), rest = txs.filter(t => !top.includes(t)), out = top.slice(), step = rest.length / (n - top.length);
    for (let i = 0; out.length < n; i++) out.push(rest[Math.floor(i * step)]);
    return out.sort((a, b) => a.index - b.index);
  }
  private async fetchWave(idx: number): Promise<Wave> {
    const m = this.mode;
    try {
      if (m.type === 'mock') return mockBlock(1000 + idx, m.count);
      if (m.type === 'wallet') {
        const txs = m.account.txs.slice(-40), n = Math.max(1, Math.ceil(txs.length / PAGE)), nm = m.account.name ?? short(m.account.address);
        if (idx < n) return { chain: m.chain, number: idx + 1, hash: m.account.address, timestamp: 0, txs: txs.slice(idx * PAGE, idx * PAGE + PAGE), builder: '', gasUsed: 0, baseFeeGwei: 0, title: nm, sub: `Their transactions · wave ${idx + 1} of ${n}` };
        const bossTx: Tx = { hash: m.account.address, from: m.account.address, to: m.account.address, valueEth: m.account.balanceEth, gas: 21000, kind: 'call', label: 'The Wallet', index: 0 };
        return { chain: m.chain, number: n + 1, hash: m.account.address, timestamp: 0, txs: [bossTx], builder: '', gasUsed: 0, baseFeeGwei: 0, title: nm, sub: `${fmtEth(m.account.balanceEth)} ETH stands before you`, final: true };
      }
      if (idx === 0 || !this.block) return await fetchBlock(m.chain, m.number ?? 'latest');
      const want = this.block.number + 1;
      for (let i = 0; i < 30; i++) { try { return await fetchBlock(m.chain, want); } catch { await new Promise(r => setTimeout(r, 1300)); } }
      return await fetchBlock(m.chain, 'latest');
    } catch { this.ui.toast('The chain is unreachable right now — fighting a practice block instead.'); return mockBlock(1000 + idx, 20); }
  }
  beginWave(w: Wave) {
    this.block = w; this.waveIdx++; this.ready = false; this.clearT = -1; this.diff = 1 + (this.waveIdx - 1) * 0.11;
    const wallet = this.mode.type === 'wallet', field = w.final ? w.txs : this.pick(w.txs, FIELD);
    this.queue = field.slice(); this.waveTotal = field.length; this.waveAll = w.txs.length; this.bossTx = null;
    if (!w.final && field.length >= 6 && (w.txs.length >= 40 || this.waveIdx % 4 === 0)) { let best = field[0]; for (const t of field) if (t.valueEth > best.valueEth || (t.valueEth === best.valueEth && t.gas > best.gas)) best = t; this.bossTx = best; this.queue = field.filter(t => t !== best); this.queue.splice(Math.floor(this.queue.length * 0.6), 0, best); }
    const capped = w.txs.length > field.length ? ` · the ${field.length} heaviest take the field` : '';
    if (wallet) this.ui.banner(w.title ?? '', w.final ? `Final wave · ${w.sub}` : `${w.sub}`, w.final ? 'boss' : 'block');
    else this.ui.banner(`Block ${w.number.toLocaleString('en-US')}`, `${CHAINS[w.chain].name}${w.mock ? ' (practice)' : ''} · ${w.txs.length} transactions${capped}`, 'block');
    this.world.paintBlock(wallet ? (w.title ?? '') : w.number.toLocaleString('en-US'), wallet ? `${CHAINS[w.chain].name.toUpperCase()} · WALLET` : `${CHAINS[w.chain].name.toUpperCase()} · ${w.txs.length} TX`, (wallet && this.mode.type === 'wallet' ? this.mode.account.txs : w.txs).slice(0, 8).map(t => t.hash));
    this.audio.play('wave', 0.6);
    this.world.dropCube(() => { this.ready = true; this.spawnT = 0.5; this.world.addShake(1.2); this.audio.play('stamp'); this.ui.flash(); this.fx.ring(0, 0, 2, 16, 0.6, 0x5ee6d2); this.fx.dust(0, 0, 40); this.fx.sparks.emit(0, 2, 0, 60, 0x5ee6d2, 16, 0.6, 0.8, 10); const p = this.player, d = Math.hypot(p.x, p.z); if (d < 5) { const a = d > 0.1 ? Math.atan2(p.x, p.z) : 0; p.x = Math.sin(a) * 5.5; p.z = Math.cos(a) * 5.5; } });
    this.next = this.fetchWave(this.waveIdx);
  }
  private spawnTick(dt: number) {
    if (!this.ready || !this.queue.length) return; this.spawnT -= dt; if (this.spawnT > 0) return;
    const alive = this.enemies.filter(e => e.alive && !e.mini).length, cap = Math.min(10, 6 + Math.floor(this.waveIdx / 2)); if (alive >= cap) return;
    this.spawnT = 1.5; const p = this.player, base = Math.random() * 6.283;
    for (let i = 0; i < 3 && this.queue.length && alive + i < cap; i++) {
      const tx = this.queue.shift()!, kind: EKind = this.block?.final ? 'account' : tx === this.bossTx ? 'whale' : KIND_MAP[tx.kind];
      let x = 0, z = 0; for (let k = 0; k < 12; k++) { const a = base + (Math.random() - 0.5) * 1.6 + k * 0.5, d = 11 + Math.random() * 6; x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; if (Math.abs(x) < HALF - 3 && Math.abs(z) < HALF - 3 && PILLARS.every(q => Math.hypot(x - q[0], z - q[1]) > 3)) break; x = Math.max(-HALF + 3, Math.min(HALF - 3, x)); z = Math.max(-HALF + 3, Math.min(HALF - 3, z)); }
      const e = new Enemy(this, kind, tx, x, z); this.enemies.push(e); this.audio.play('spawn', 0.5);
      if (!e.boss) this.ui.hint('k:' + kind, `${e.def.name}: ${e.def.tip}`);
      if (e.boss) { this.boss = e; this.ui.banner(kind === 'account' ? (this.block?.title ?? 'The Wallet') : 'The Whale', kind === 'account' ? `Balance ${fmtEth(tx.valueEth)} ETH` : `The fattest transaction in the block · ${fmtEth(tx.valueEth)} ETH`, 'boss'); this.audio.play('gong'); this.world.addShake(0.6); break; }
    }
  }
  summon(by: Enemy, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = new Enemy(this, 'grunt', by.tx, by.x + Math.cos(a) * 2.5, by.z + Math.sin(a) * 2.5, true); this.clamp(e, e.r); this.enemies.push(e); } this.audio.play('spawn'); }

  // ---------- combat services ----------
  hitstop(s: number) { this.hs = Math.max(this.hs, s); }
  slowmo(s: number) { this.slowT = Math.max(this.slowT, s); }
  clamp(o: { x: number; z: number }, r: number) {
    const lim = HALF - 0.4 - r; o.x = Math.max(-lim, Math.min(lim, o.x)); o.z = Math.max(-lim, Math.min(lim, o.z));
    for (const [px, pz, pr] of PILLARS) { const dx = o.x - px, dz = o.z - pz, d = Math.hypot(dx, dz), min = pr + r; if (d < min && d > 0.001) { o.x = px + dx / d * min; o.z = pz + dz / d * min; } }
  }
  /** the enemy the player most plausibly means: near, and in the direction they're pushing or looking */
  softTarget(range: number): Enemy | null {
    const p = this.player, aim = this.ctlMoving ? Math.atan2(p.dx, p.dz) : this.world.yaw + Math.PI; let best: Enemy | null = null, bs = 1e9;
    for (const e of this.enemies) { if (!e.active || e.st === 'gone') continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) - e.r; if (d > range) continue; let da = Math.atan2(dx, dz) - aim; da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da))); if (da > 1.5 && d > 2.2) continue; const s = d * (1 + da * 0.9); if (s < bs) { bs = s; best = e; } }
    return best;
  }
  hurt(dmg: number, sx: number, sz: number, src: Enemy | null, unblockable: boolean): boolean {
    const p = this.player; if (p.invuln || this.state !== 'playing') { if (p.st === 'dodge' && p.inv > 0) this.ui.hint('dodged', 'Nice — rolling makes you untouchable for a moment'); return false; }
    const dx = sx - p.x, dz = sz - p.z, d = Math.hypot(dx, dz) || 1, front = Math.sin(p.face) * dx / d + Math.cos(p.face) * dz / d > 0.1;
    if (p.blocking && !unblockable && front) {
      if (p.blockT < 0.28 && src) { src.parried(p.parryStun); this.stats.parries++; this.fx.hit(p.x + dx / d, 1.7, p.z + dz / d, true, 0x9fd8ff); this.audio.play('parry'); this.hitstop(0.12); this.slowmo(0.3); this.world.addShake(0.4); this.ui.pop('PARRY', p.x, 3.4, p.z, 'gold'); p.ult = Math.min(ULT_NEED, p.ult + 12 * p.ultGain); p.onBlock(); return true; }
      const chip = dmg * p.blockAll; p.hp -= chip; p.onBlock(); this.audio.play('block'); this.fx.hit(p.x + dx / d * 0.8, 1.6, p.z + dz / d * 0.8, false, 0x9fd8ff); p.x -= dx / d * 0.5; p.z -= dz / d * 0.5; this.world.addShake(0.15);
      if (p.hp <= 0) this.kill(); return true;
    }
    if (unblockable && p.blocking) this.ui.hint('unblock', 'Red circles can\'t be blocked — roll out of them (Space)');
    p.hp -= dmg; p.inv = 0.6; p.onHit(true); this.world.addShake(0.5); this.audio.play('hurt'); this.hitstop(0.06); this.ui.hurt(); this.ui.pop('-' + Math.round(dmg), p.x, 3.2, p.z, 'bad'); p.x -= dx / d * 0.8; p.z -= dz / d * 0.8;
    this.fx.sparks.emit(p.x, 1.5, p.z, 10, 0xff5040, 6, 0.4);
    if (p.hp <= 0) this.kill(); return true;
  }
  private kill() { const p = this.player; p.hp = 0; p.die(); this.state = 'dead'; this.ui.state(this.state); this.audio.play('gong'); this.audio.musicOn = false; this.input.unlock(); setTimeout(() => this.ui.over(false), 1600); }
  blast(x: number, z: number, r: number, dmg: number, color: number) { const p = this.player; if (Math.hypot(p.x - x, p.z - z) < r + p.r * 0.3) this.hurt(dmg, x, z, null, true); this.fx.ring(x, z, r * 0.3, r * 1.15, 0.35, color); this.fx.dust(x, z, 16); this.fx.sparks.emit(x, 0.4, z, 18, color, 9, 0.5, 0.5); this.world.addShake(0.45); this.audio.play('taiko', 0.8); }
  zone(x: number, z: number, r: number, delay: number, dmg: number) { this.zones.push({ x, z, r, t: 0, delay, dmg }); }
  shoot(x: number, z: number, dx: number, dz: number, dmg: number) {
    let o = this.arrowPool.pop(); if (!o) { o = prop('Skeleton_Arrow'); o.scale.setScalar(1.8); this.world.scene.add(o); }
    o.visible = true; o.quaternion.setFromUnitVectors(UP, V.set(dx, 0, dz).normalize()); this.arrows.push({ o, x, z, dx, dz, life: 1.6, dmg });
  }
  chain(from: Enemy, dmg: number, n: number) { const near = this.enemies.filter(e => e.active && e !== from && Math.hypot(e.x - from.x, e.z - from.z) < 9).slice(0, n); for (const e of near) { this.fx.beam(e.x, e.z, 0x9fd8ff, 0.3, 0.35, 12); this.fx.hit(e.x, 1.6, e.z, false, 0x9fd8ff); e.takeHit(dmg, from.x, from.z, { knock: 2 }); } if (near.length) this.audio.play('thunder', 0.4); }
  castUlt() { this.ultT = 1.3; this.ultDone = false; this.audio.play('ult'); this.ui.banner('FINALITY', 'Every transaction on the field is confirmed', 'clear'); this.fx.ring(this.player.x, this.player.z, 1, 30, 0.9, 0xffd678); }
  onKill(e: Enemy) {
    const st = this.stats, p = this.player;
    if (!e.mini) { st.kills++; st.eth += e.tx.valueEth; st.byKind[e.kind] = (st.byKind[e.kind] ?? 0) + 1; const t = e.tx, v = t.valueEth > 0 ? ` <b>${fmtEth(t.valueEth)} ETH</b>` : ''; this.ui.feed(`<i>${e.kind === 'account' ? 'The Wallet' : KIND_LABEL[t.kind]}</i>${v} <u>${short(t.from)} → ${t.toName ?? short(t.to)}</u>`); }
    p.ult = Math.min(ULT_NEED, p.ult + (e.boss ? 30 : 6) * p.ultGain); if (p.leech) p.hp = Math.min(p.maxHp, p.hp + p.leech);
    this.audio.play('kill', e.boss ? 1.4 : 0.7); this.fx.sparks.emit(e.x, 1.4 * e.sc, e.z, e.boss ? 60 : 12, 0xffd678, 8, 0.4, 0.7, 12);
    this.xp += e.xp; while (this.xp >= this.xpNeed) { this.xp -= this.xpNeed; this.level++; this.xpNeed = Math.round(10 + this.level * 6); this.pending++; }
    if (e.boss || (!e.mini && Math.random() < 0.07)) { const o = prop('bottle_A_green'); o.scale.setScalar(1.3); this.world.scene.add(o); this.pickups.push({ o, x: e.x, z: e.z, t: 0 }); }
    if (e.boss) { this.boss = null; this.slowmo(1.0); this.world.addShake(1.3); this.ui.flash(); this.audio.play('gong'); this.fx.ring(e.x, e.z, 1, 20, 0.9, 0xffd678); for (const o of this.enemies) if (o.mini && o.alive) o.die();
      if (e.kind === 'account') { this.state = 'victory'; this.ui.state(this.state); this.audio.musicOn = false; this.player.cheer(); this.input.unlock(); setTimeout(() => this.ui.over(true), 2600); } }
  }
  private openCards() {
    const pool = UPGRADES.filter(u => (this.levels[u.id] ?? 0) < u.max); if (!pool.length) { this.pending = 0; return; }
    const pick: Upgrade[] = []; while (pick.length < 3 && pick.length < pool.length) { const u = pool[Math.floor(Math.random() * pool.length)]; if (!pick.includes(u) && !pick.some(q => q.kind === u.kind && pool.some(o => o.kind !== q.kind && !pick.includes(o)) && pick.length < 2)) pick.push(u); }
    this.state = 'cards'; this.ui.state(this.state); this.audio.play('level'); this.input.unlock();
    const cards = pick.map(u => ({ u, lvl: (this.levels[u.id] ?? 0) + 1 }));
    const done = (i: number) => { const c = cards[i]; this.levels[c.u.id] = c.lvl; c.u.apply(this, c.lvl); this.pending--; this.audio.play('pick'); this.state = 'playing'; this.ui.state(this.state); if (this.requireLock) this.input.lock(); };
    this.ui.cards(cards, done);
    if (this.bot) setTimeout(() => { if (this.state === 'cards') { done(0); this.ui.cards([], () => { }); } }, 30);
  }
  toMenu() { this.runId++; this.resetRun(); this.state = 'menu'; this.audio.musicOn = false; this.ui.state(this.state); this.input.unlock(); this.world.paintBlock('BLOCK BRAWL', 'AWAITING BLOCK', []); }
  resume() { if (this.state === 'paused') this.input.lock(); }

  // ---------- frame ----------
  frame(realDt: number) {
    const rd = Math.max(0, Math.min(realDt, 0.05)); this.world.perf(realDt);
    if (this.requireLock && !this.bot) { if (this.state === 'playing' && !this.input.locked) { this.state = 'paused'; this.ui.state(this.state); this.audio.musicOn = false; } else if (this.state === 'paused' && this.input.locked) { this.state = 'playing'; this.ui.state(this.state); this.audio.musicOn = true; } }
    this.hs -= rd; this.slowT -= rd;
    let dt = this.state === 'playing' ? rd : this.state === 'dead' || this.state === 'victory' ? rd * 0.5 : 0;
    if (this.hs > 0) dt *= 0.03; else if (this.slowT > 0 || this.ultT > 0) dt *= 0.3;
    this.step(dt, rd); this.render(rd); this.input.endFrame();
  }
  step(dt: number, rd: number) {
    this.time += dt; const p = this.player, w = this.world, inp = this.input;
    this.fx.begin();
    if (this.state === 'menu' || this.state === 'loading') { p.actor.update(rd); w.update(rd, rd, performance.now() / 1000); this.fx.update(rd, rd); return; }
    w.update(dt, rd, performance.now() / 1000);
    if (this.state === 'cards' || this.state === 'paused') { this.fx.update(0, rd); return; }
    // controls
    const c = this.ctl;
    if (this.bot) this.botBrain(c, rd);
    else {
      w.yaw -= inp.dx * 0.0026; w.pitch = Math.max(-0.12, Math.min(1.05, w.pitch + inp.dy * 0.0022));
      const k = inp.keys, ix = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), iz = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw), rx = Math.cos(w.yaw), rz = -Math.sin(w.yaw);
      c.mx = fx * iz + rx * ix; c.mz = fz * iz + rz * ix; c.light = inp.lmbHit; c.heavy = inp.rmbHit; c.dodge = inp.pressed.has('Space'); c.block = k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyQ'); c.spin = inp.pressed.has('KeyE'); c.ult = inp.pressed.has('KeyR') || inp.pressed.has('KeyF');
      if (inp.pressed.has('KeyM')) this.audio.toggleMute();
    }
    this.ctlMoving = Math.hypot(c.mx, c.mz) > 0.1;
    if (this.state === 'playing') { this.stats.t += dt; this.spawnTick(dt); }
    p.update(dt, this.state === 'playing' ? c : { mx: 0, mz: 0, light: false, heavy: false, dodge: false, block: false, spin: false, ult: false });
    for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if (!e.update(dt)) { e.remove(); this.enemies.splice(i, 1); } }
    // enemies shouldn't stack
    for (let i = 0; i < this.enemies.length; i++) { const a = this.enemies[i]; if (!a.active || a.st === 'leap' || a.st === 'gone') continue; for (let j = i + 1; j < this.enemies.length; j++) { const b = this.enemies[j]; if (!b.active || b.st === 'leap' || b.st === 'gone') continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = (a.r + b.r) * 1.15; if (d < min && d > 0.001) { const s = (min - d) * 0.5, wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1; a.x -= dx / d * s * wa; a.z -= dz / d * s * wa; b.x += dx / d * s * wb; b.z += dz / d * s * wb; } } }
    // Finality: every enemy on the field is struck at once
    if (this.ultT > 0) { this.ultT -= rd; if (!this.ultDone && this.ultT < 0.7) { this.ultDone = true; for (const e of this.enemies) if (e.active) { this.fx.beam(e.x, e.z, 0xffd678, 0.7, 1.3 * e.sc, 40); this.fx.hit(e.x, 1.6 * e.sc, e.z, true); e.stun = Math.max(e.stun, 1.2); e.takeHit(e.boss ? Math.max(220, e.maxHp * 0.14) : 170 * p.dmgMul, p.x, p.z, { heavy: true, knock: 8, crit: true }); } w.addShake(1.3); this.ui.flash(); this.audio.play('thunder', 1.2); this.audio.play('taiko', 1.2); } }
    const tg = this.softTarget(9); if (tg && this.state === 'playing') this.fx.ringNow(tg.x, tg.z, tg.r * 1.5, 0xffd678, 0.55, 0.14);
    // bolts, curses, potions
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i]; a.x += a.dx * 26 * dt; a.z += a.dz * 26 * dt; a.life -= dt; a.o.position.set(a.x, 1.7, a.z);
      let gone = a.life <= 0 || Math.abs(a.x) > HALF - 0.6 || Math.abs(a.z) > HALF - 0.6 || PILLARS.some(q => Math.hypot(a.x - q[0], a.z - q[1]) < q[2]);
      if (!gone && Math.hypot(a.x - p.x, a.z - p.z) < 0.85) { this.hurt(a.dmg, a.x - a.dx, a.z - a.dz, null, false); gone = true; }
      if (gone) { this.fx.sparks.emit(a.x, 1.7, a.z, 4, 0xffe2a0, 4, 0.3); a.o.visible = false; this.arrowPool.push(a.o); this.arrows.splice(i, 1); }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) { const z = this.zones[i]; z.t += dt; this.fx.warn(z.x, z.z, z.r, z.t / z.delay, 0xb04dff); if (z.t >= z.delay) { this.fx.beam(z.x, z.z, 0xb04dff, 0.5, z.r * 0.8, 16); this.fx.ring(z.x, z.z, 0.5, z.r, 0.3, 0xb04dff); this.audio.play('thunder', 0.5); if (Math.hypot(p.x - z.x, p.z - z.z) < z.r && this.hurt(z.dmg, z.x, z.z, null, true)) p.slow = 2.2; this.zones.splice(i, 1); } }
    for (let i = this.pickups.length - 1; i >= 0; i--) { const k = this.pickups[i]; k.t += dt; k.o.position.set(k.x, 0.5 + Math.sin(k.t * 3) * 0.2, k.z); k.o.rotation.y = k.t * 2; if (Math.random() < dt * 6) this.fx.sparks.emit(k.x, 1.2, k.z, 1, 0x60ff90, 1, 0.3, 0.6, -2, 1); if (Math.hypot(p.x - k.x, p.z - k.z) < 1.6 && !p.dead) { const h = p.maxHp * 0.3; p.hp = Math.min(p.maxHp, p.hp + h); this.ui.pop('+' + Math.round(h), p.x, 3.2, p.z, 'good'); this.audio.play('heal'); k.o.removeFromParent(); this.pickups.splice(i, 1); } }
    // wave cleared → reward → next block
    if (this.state === 'playing' && this.ready && !this.queue.length && this.clearT < 0 && !this.enemies.some(e => e.alive)) {
      this.clearT = 0; this.stats.blocks++; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12); for (const a of this.arrows) a.life = 0; this.zones.length = 0;
      const b = this.block!; if (this.mode.type === 'wallet') this.ui.banner('Wave cleared', `${this.stats.kills} of their transactions undone`, 'clear'); else this.ui.banner('Block finalized', `${this.waveTotal} slain${this.waveAll > this.waveTotal ? ` · ${this.waveAll - this.waveTotal} lesser transactions swept away` : ''}`, 'clear');
      this.audio.play('gong', 0.8); void b;
    }
    if (this.clearT >= 0 && this.state === 'playing') {
      this.clearT += dt;
      if (this.clearT > 1.5 && this.pending > 0) this.openCards();
      else if (this.clearT > 2.2 && this.next) { const id = this.runId, nx = this.next; this.next = null; const slow = setTimeout(() => { if (id === this.runId) this.ui.loading('Waiting for the next block to be mined…'); }, 900); nx.then(wv => { clearTimeout(slow); if (id !== this.runId || this.player.dead) return; this.ui.loading(null); this.beginWave(wv); }); }
    }
    this.audio.intensity = Math.min(1, this.enemies.length / 9 + (this.boss ? 0.5 : 0));
    this.fx.update(dt, rd);
  }
  private botBrain(c: Ctl, rd: number) {
    const p = this.player, w = this.world; let near: Enemy | null = null, nd = 1e9, close = 0, danger = false;
    for (const e of this.enemies) { if (!e.active || e.st === 'gone') continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r; const pri = d - (e.def.ai !== 'melee' ? 4 : 0); if (pri < nd) { nd = pri; near = e; } if (d < 4.5) close++; if ((e.st === 'atk' || e.st === 'leap' || e.st === 'fuse') && !e.did && d < 6 && e.t > e.ax * (e.atk?.hit ?? 0.5) * 0.55) danger = true; }
    for (const z of this.zones) if (Math.hypot(p.x - z.x, p.z - z.z) < z.r && z.t > z.delay * 0.4) danger = true;
    c.mx = c.mz = 0; c.light = c.heavy = c.dodge = c.spin = c.ult = c.block = false;
    if (!near) { const k = this.pickups[0]; if (k) { c.mx = k.x - p.x; c.mz = k.z - p.z; } return; }
    const dx = near.x - p.x, dz = near.z - p.z, d = Math.hypot(dx, dz) || 1, real = d - near.r;
    let dy = Math.atan2(dx, dz) - Math.PI - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); w.yaw += dy * Math.min(1, rd * 5); w.pitch = 0.32;
    if (real > 2.6) { c.mx = dx / d; c.mz = dz / d; }
    if (danger && p.dodgeCd <= 0) { c.dodge = true; c.mx = -dz / d; c.mz = dx / d; }
    else if (real < 3.4) { if (close >= 3 && p.spinCd <= 0) c.spin = true; else if (near.kind === 'shield' && near.guardDown <= 0 && near.stun <= 0) c.heavy = Math.random() < 0.2; else c.light = Math.random() < 0.3; }
    if (p.ult >= ULT_NEED && this.enemies.length >= 4) c.ult = true;
  }
  render(rd: number) {
    const p = this.player, w = this.world, cam = w.camera;
    if (this.state === 'menu' || this.state === 'loading') { const t = performance.now() / 1000; w.yaw = Math.sin(t * 0.13) * 0.5 + 2.6; w.pitch = 0.1; w.dist = 7.5; w.cam(p.x - 2.2, 1.9, p.z, rd, true); p.actor.root.position.set(p.x, 0, p.z); p.actor.root.rotation.y = p.face; }
    else { w.dist += ((this.boss ? 11 : 8.6) - w.dist) * Math.min(1, rd * 2); w.cam(p.x, 1.9, p.z, rd); }
    // floating name + health over each enemy; anything standing between the camera and the knight turns see-through
    cam.updateMatrixWorld();
    for (const e of this.enemies) {
      const cd = Math.hypot(e.x - cam.position.x, e.z - cam.position.z), op = e.kind === 'ghost' ? 0.7 : e.dead ? 1 : Math.max(0.18, Math.min(1, (cd - 2.2) / 3.2));
      if (e.actor.mat.opacity !== op) e.actor.mat.opacity = op;
      if (!e.el) continue; this.proj.set(e.x, 2.9 * e.sc + e.y + 0.3, e.z).project(cam); const d = Math.hypot(e.x - cam.position.x, e.z - cam.position.z);
      if (this.proj.z > 1 || d > 38 || e.st === 'gone' || e.st === 'spawn') { e.el.style.display = 'none'; continue; }
      e.el.style.display = ''; e.el.style.transform = `translate(-50%,-100%) translate(${((this.proj.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - this.proj.y) / 2 * innerHeight).toFixed(1)}px) scale(${Math.max(0.65, Math.min(1.15, 11 / d)).toFixed(2)})`;
      if (e.elHp) e.elHp.style.width = Math.max(0, e.hp / e.maxHp * 100).toFixed(0) + '%';
    }
    w.render();
  }
}
