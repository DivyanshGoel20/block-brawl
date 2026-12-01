import * as THREE from 'three';
import { Stage } from '../render/stage';
import { Env, ARENA_R } from '../render/env';
import { Batch } from '../render/print';
import * as M from '../render/models';
import { P } from '../palette';
import { Fx, trs, DK } from './fx';
import { Horde, Enemy, EType, DEFS } from './enemies';
import { Player, ULT_NEED } from './player';
import { Input } from './input';
import { Audio } from '../audio';
import { UPGRADES, Upgrade } from './upgrades';
import { Account, BlockData, ChainId, CHAINS, Tx, fetchBlock, mockBlock, fmtEth, short, KIND_LABEL } from '../chain/chain';

export type Mode = { type: 'live' | 'block'; chain: ChainId; number?: number } | { type: 'wallet'; chain: ChainId; account: Account } | { type: 'mock'; count: number };
export type State = 'menu' | 'loading' | 'playing' | 'levelup' | 'cleared' | 'paused' | 'dead' | 'victory';
export interface Wave extends BlockData { title?: string; sub?: string; final?: boolean; }
export interface UIHooks {
  banner(title: string, sub: string, kind?: 'block' | 'clear' | 'boss'): void; cards(c: { u: Upgrade; lvl: number }[], pick: (i: number) => void): void; feed(html: string): void;
  over(victory: boolean): void; loading(text: string | null): void; toast(text: string): void; state(s: State): void;
}
interface Shot { kind: number; x: number; z: number; vx: number; vz: number; life: number; dmg: number; }
interface PShot { kind: number; x: number; z: number; vx: number; vz: number; life: number; dmg: number; pierce: number; hit: Enemy[]; spin: number; }
interface Pickup { kind: number; x: number; z: number; y: number; vy: number; vx: number; vz: number; v: number; t: number; }
interface GWave { x: number; z: number; dx: number; dz: number; dist: number; w: number; dmg: number; hit: Enemy[]; }
interface Zone { x: number; z: number; r: number; t: number; dur: number; seed: number; }
interface Shock { x: number; z: number; r: number; r1: number; sp: number; dmg: number; hit: boolean; }

export class Game {
  stage: Stage; env = new Env(); fx = new Fx(); audio = new Audio(); input: Input; player: Player; horde: Horde; ui!: UIHooks;
  state: State = 'menu'; prev: State = 'playing'; time = 0; diff = 1; numBudget = 6; ultT = 0; ultHits: Enemy[] = []; ultN = 0; hs = 0;
  stats = { kills: 0, eth: 0, blocks: 0, dealt: 0, t: 0, spawned: 0, byKind: {} as Record<string, number> };
  w = { shuriken: 0, orbit: 0, thunder: 0, crane: 0 }; wT = { shuriken: 0, thunder: 1, crane: 0.5 };
  levels: Record<string, number> = {}; level = 1; xp = 0; xpNeed = 8; pending = 0;
  mode: Mode = { type: 'mock', count: 60 }; block: Wave | null = null; next: Promise<Wave> | null = null; waveIdx = 0; queue: Tx[] = []; spawnT = 0; spawnEvery = 0.7; spawnBatch = 3; bossTx: Tx | null = null; bossAt = -1; waveTotal = 0;
  stampT = -1; pendingWave: Wave | null = null; clearT = 0; menuCam = true; runId = 0; awaiting = false;
  shots: Shot[] = []; pshots: PShot[] = []; pickups: Pickup[] = []; gwaves: GWave[] = []; zones: Zone[] = []; shocks: Shock[] = [];
  bot = false; boss: Enemy | null = null; hurtPulse = 0; flashPulse = 0;
  private bCoin: Batch; private bECoin: Batch; private bFire: Batch; private bShur: Batch; private bCrane: Batch; private bOni: Batch; private bWave: Batch; private bOrbit: Batch;
  private camQ = new THREE.Quaternion();

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas); this.input = new Input(canvas);
    this.player = new Player(this); this.horde = new Horde(this);
    const s = this.stage.scene;
    s.add(this.env.group, this.fx.group, this.horde.group, this.player.rig.root, this.player.scarfLine, this.player.scarf);
    this.bCoin = new Batch(M.coin(), 500).addTo(s); this.bECoin = new Batch(M.coin(), 200, { line: 1.5 }).addTo(s); this.bFire = new Batch(M.fireball(), 300).addTo(s);
    this.bShur = new Batch(M.shuriken(), 120).addTo(s); this.bCrane = new Batch(M.crane(), 80, { double: true }).addTo(s); this.bOni = new Batch(M.onigiri(), 30).addTo(s);
    this.bWave = new Batch(M.wave(4), 12, { line: 1.4 }).addTo(s); this.bOrbit = new Batch(M.coin(), 12, { line: 1.5 }).addTo(s);
  }

  // ---------- run / wave flow ----------
  async start(mode: Mode) {
    const id = ++this.runId;
    this.audio.init(); this.mode = mode; this.resetRun();
    this.state = 'loading'; this.ui.state(this.state);
    this.ui.loading(mode.type === 'wallet' ? `Summoning ${mode.account.name ?? short(mode.account.address)}…` : mode.type === 'mock' ? 'Carving a practice block…' : `Carving the latest ${CHAINS[mode.chain].name} block…`);
    const w = await this.fetchWave(0);
    if (id !== this.runId) return;
    this.ui.loading(null); this.beginWave(w);
  }
  resetRun() {
    this.player.reset(); this.horde.clear(); this.fx.clearStains();
    this.shots.length = this.pshots.length = this.pickups.length = this.gwaves.length = this.zones.length = this.shocks.length = 0;
    this.stats = { kills: 0, eth: 0, blocks: 0, dealt: 0, t: 0, spawned: 0, byKind: {} }; this.w = { shuriken: 0, orbit: 0, thunder: 0, crane: 0 };
    this.levels = {}; this.level = 1; this.xp = 0; this.xpNeed = 8; this.pending = 0; this.diff = 1; this.waveIdx = 0; this.queue = []; this.block = null; this.next = null; this.boss = null; this.ultT = 0; this.stampT = -1; this.awaiting = false;
  }
  private async fetchWave(idx: number): Promise<Wave> {
    const m = this.mode;
    try {
      if (m.type === 'mock') return mockBlock(1000 + idx, m.count);
      if (m.type === 'wallet') {
        const per = 20, txs = m.account.txs, n = Math.max(1, Math.ceil(txs.length / per)), nm = m.account.name ?? short(m.account.address);
        if (idx < n) return { chain: m.chain, number: idx + 1, hash: m.account.address, timestamp: 0, txs: txs.slice(idx * per, idx * per + per), builder: '', gasUsed: 0, baseFeeGwei: 0, title: nm, sub: `Their transactions · page ${idx + 1} of ${n}` };
        const bossTx: Tx = { hash: m.account.address, from: m.account.address, to: m.account.address, valueEth: m.account.balanceEth, gas: 21000, kind: 'call', label: 'The Account', index: 0 };
        return { chain: m.chain, number: n + 1, hash: m.account.address, timestamp: 0, txs: [bossTx], builder: '', gasUsed: 0, baseFeeGwei: 0, title: nm, sub: `${fmtEth(m.account.balanceEth)} ETH stands before you`, final: true };
      }
      if (idx === 0 || !this.block) return await fetchBlock(m.chain, m.number ?? 'latest');
      const want = this.block.number + 1;
      for (let i = 0; i < 30; i++) { try { return await fetchBlock(m.chain, want); } catch { await new Promise(r => setTimeout(r, 1300)); } }
      return await fetchBlock(m.chain, 'latest');
    } catch (e) {
      this.ui.toast('The chain is unreachable right now — fighting a practice block instead.');
      return mockBlock(1000 + idx, 80);
    }
  }
  beginWave(w: Wave) {
    this.pendingWave = w; this.stampT = 0; this.waveIdx++;
    const kind = w.final ? 'boss' : 'block';
    if (this.mode.type === 'wallet') this.ui.banner(w.final ? `${w.title}` : `${w.title}`, w.final ? `Final wave · ${w.sub}` : `${w.sub} · ${w.txs.length} transactions`, kind);
    else this.ui.banner(`Block ${w.number.toLocaleString('en-US')}`, `${CHAINS[w.chain].name}${w.mock ? ' (practice)' : ''} · ${w.txs.length} transactions${w.builder ? ' · ' + w.builder.replace(/[^\x20-\x7e]/g, '').trim().slice(0, 28) : ''}`, kind);
    this.env.paintSlab(this.mode.type === 'wallet' ? (w.title ?? '') : 'BLOCK ' + w.number.toLocaleString('en-US'), `${CHAINS[w.chain].name.toUpperCase()} · ${w.txs.length} TX`);
  }
  private applyWave() {
    const w = this.pendingWave!; this.pendingWave = null; this.block = w;
    this.env.paintPage({ chain: w.chain, number: w.number, hashes: (w.final && this.mode.type === 'wallet' ? this.mode.account.txs : w.txs).map(t => t.hash), title: this.mode.type === 'wallet' ? w.title : undefined });
    this.fx.clearStains(); this.zones.length = 0;
    this.queue = w.txs.slice(); this.waveTotal = w.txs.length;
    const n = w.txs.length, D = Math.max(3, Math.min(48, n * 0.22));
    this.spawnEvery = 0.7; this.spawnBatch = Math.max(1, Math.ceil(n / (D / 0.7))); this.spawnT = 0.35;
    this.bossTx = null; this.bossAt = -1;
    if (!w.final && n >= 5 && (n >= 50 || this.waveIdx % 5 === 0)) {
      let best = w.txs[0]; for (const t of w.txs) if (t.valueEth > best.valueEth || (t.valueEth === best.valueEth && t.gas > best.gas)) best = t;
      this.bossTx = best; this.bossAt = Math.floor(n * 0.55);
    }
    this.diff = 1 + (this.stats.spawned / 230) * 0.22 + (this.waveIdx - 1) * 0.03;
    this.menuCam = false; this.state = 'playing'; this.ui.state(this.state);
    this.player.squash = 1; this.stage.addShake(1.3); this.flashPulse = 0.9; this.hs = 0.09;
    this.audio.play('stamp', 1); this.audio.musicOn = true;
    this.fx.ring(0, 0, 4, ARENA_R, 0.7, P.sumi, 0.5);
    this.stage.follow(this.player.x, this.player.z, 0, true);
    this.next = this.fetchWave(this.waveIdx);
  }
  private typeFor(tx: Tx): EType { return this.block?.final ? 'account' : tx === this.bossTx ? 'oni' : tx.kind; }
  private spawnTick(dt: number) {
    if (!this.queue.length) return;
    this.spawnT -= dt; if (this.spawnT > 0 || this.horde.aliveCount > 60 + Math.min(40, this.level * 3)) return;
    this.spawnT = this.spawnEvery;
    const pl = this.player, base = Math.random() * 6.283;
    for (let i = 0; i < this.spawnBatch && this.queue.length; i++) {
      const tx = this.queue.shift()!, type = this.typeFor(tx), far = type === 'oni' || type === 'account' || type === 'deploy' || type === 'blob';
      const a = base + (Math.random() - 0.5) * 1.7, d = far ? 13 + Math.random() * 5 : 8 + Math.random() * 11;
      const e = this.horde.spawn(tx, type, pl.x + Math.cos(a) * d, pl.z + Math.sin(a) * d);
      this.stats.spawned++;
      if (e.boss) { this.boss = e; this.ui.banner(type === 'account' ? (this.block?.title ?? 'The Account') : 'Oni', type === 'account' ? `Balance ${fmtEth(tx.valueEth)} ETH` : `The fattest transaction in the block · ${fmtEth(tx.valueEth)} ETH`, 'boss'); this.audio.play('gong'); }
    }
  }

  // ---------- combat services ----------
  hitstop(s: number) { this.hs = Math.max(this.hs, s); }
  strike(e: Enemy, dmg: number, knock: number, quiet = false) {
    const crit = Math.random() < this.player.crit;
    return this.horde.damage(e, dmg * (crit ? 2 : 1) * (0.92 + Math.random() * 0.16), this.player.x, this.player.z, knock, crit, !quiet);
  }
  hurt(dmg: number, fx: number, fz: number): boolean {
    const p = this.player; if (p.invuln || p.dead || this.state !== 'playing') return false;
    p.hp -= dmg; p.inv = 0.8; p.flash = 1; this.hurtPulse = 1; this.stage.addShake(0.4); this.audio.play('hurt'); this.hitstop(0.05);
    const dx = p.x - fx, dz = p.z - fz, d = Math.hypot(dx, dz) || 1; p.vx += dx / d * 9; p.vz += dz / d * 9;
    this.fx.burst(p.x, 1.2, p.z, 6, 2, 5, 0.12); this.fx.text('-' + Math.round(dmg), p.x, 3, p.z, { color: P.vermilion, size: 1.2 });
    if (p.hp <= 0) { p.hp = 0; p.dead = true; this.state = 'dead'; this.ui.state(this.state); this.audio.play('gong'); this.audio.musicOn = false; this.fx.burst(p.x, 1, p.z, 30, 0, 9, 0.2); setTimeout(() => this.ui.over(false), 1500); }
    return true;
  }
  shoot(kind: number, x: number, z: number, vx: number, vz: number, dmg: number) { if (this.shots.length < 400) this.shots.push({ kind, x, z, vx, vz, life: 5, dmg }); }
  slam(x: number, z: number, r: number, dmg: number, color: number) {
    const p = this.player; if (Math.hypot(p.x - x, p.z - z) < r + p.r * 0.5) this.hurt(dmg, x, z);
    this.fx.ring(x, z, r * 0.4, r * 1.25, 0.35, color, 0.4); this.fx.splat(x, z, r * 1.4, color, 0.35); this.fx.burst(x, 0.3, z, 10, 0, 8, 0.16); this.stage.addShake(0.3);
  }
  zone(x: number, z: number, r: number, dur: number) { this.zones.push({ x, z, r, t: 0, dur, seed: Math.random() * 50 }); }
  shock(x: number, z: number, r0: number, r1: number, sp: number, dmg: number) { this.shocks.push({ x, z, r: r0, r1, sp, dmg, hit: false }); }
  onKill(e: Enemy) {
    const st = this.stats, p = this.player;
    if (!e.mini) { st.kills++; st.eth += e.tx.valueEth; st.byKind[e.type] = (st.byKind[e.type] ?? 0) + 1; }
    p.ult = Math.min(ULT_NEED, p.ult + (e.boss ? 15 : 1));
    this.audio.play('kill', e.boss ? 1.4 : 0.6);
    const n = e.boss ? 14 : e.elite ? 4 : 1;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = n > 1 ? 3 + Math.random() * 5 : 1.5; this.pickups.push({ kind: 0, x: e.x, z: e.z, y: 0.8, vy: 6 + Math.random() * 3, vx: Math.cos(a) * s, vz: Math.sin(a) * s, v: Math.max(1, Math.round(e.xp / n)), t: 0 }); }
    if (e.boss || Math.random() < 0.035) this.pickups.push({ kind: 1, x: e.x, z: e.z, y: 0.8, vy: 7, vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, v: 0, t: 0 });
    if (!e.mini) {
      const t = e.tx, v = t.valueEth > 0 ? ` <b>${fmtEth(t.valueEth)} ETH</b>` : '';
      if (e.boss || e.elite || st.kills % 3 === 0) this.ui.feed(`<i>${e.def.name}</i> ${e.type === 'account' ? 'The Account' : KIND_LABEL[t.kind]}${v} <u>${short(t.from)} → ${t.toName ?? short(t.to)}</u>`);
    }
    if (e.boss) {
      this.boss = null; this.hitstop(0.22); this.stage.addShake(1.4); this.flashPulse = 0.7; this.fx.text('討伐', e.x, 5, e.z, { color: P.vermilion, size: 4.5, life: 1.6, rise: 1, stroke: P.white }); this.audio.play('gong');
      this.fx.ring(e.x, e.z, 1, 16, 0.8, P.vermilion, 0.6); this.fx.splat(e.x, e.z, 9, P.sumi, 0.7);
      if (e.type === 'account') { this.state = 'victory'; this.ui.state(this.state); this.audio.musicOn = false; setTimeout(() => this.ui.over(true), 2200); }
    }
  }
  castWave(x: number, z: number, dx: number, dz: number, w: number, dmg: number) { this.gwaves.push({ x, z, dx, dz, dist: 0, w, dmg, hit: [] }); this.audio.play('wave'); this.stage.addShake(0.2); }
  castDrum(x: number, z: number, r: number, dmg: number, stun: number) {
    for (const e of this.horde.list) if (e.active && Math.hypot(e.x - x, e.z - z) < r + e.r) { e.stun = Math.max(e.stun, e.boss ? stun * 0.4 : stun); this.strike(e, dmg, 12); }
    for (let i = this.shots.length - 1; i >= 0; i--) if (Math.hypot(this.shots[i].x - x, this.shots[i].z - z) < r) this.shots.splice(i, 1);
    this.fx.ring(x, z, 0.5, r, 0.4, P.vermilion, 0.5); this.fx.ring(x, z, 0.2, r * 0.8, 0.5, P.sumi, 0.25); this.fx.ring(x, z, 0.2, r * 1.15, 0.6, P.gold, 0.2);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + Math.random(); this.fx.bolt(x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6); }
    this.fx.text('ドン', x, 4, z, { color: P.gold, size: 3.2, life: 0.8, rise: 1.5 });
    this.stage.addShake(0.8); this.hitstop(0.07); this.audio.play('taiko', 1.2); this.audio.play('thunder', 0.8); this.flashPulse = 0.35;
  }
  castUlt() {
    this.ultT = 1.3; this.ultN = 0; this.ultHits = this.horde.list.filter(e => e.active && Math.hypot(e.x - this.player.x, e.z - this.player.z) < 30).slice(0, 70);
    this.audio.play('ult'); this.fx.text('確定', this.player.x, 5.5, this.player.z - 2, { color: P.vermilion, size: 6, life: 1.5, rise: 0.4, stroke: P.sumi });
  }
  private gainXp(v: number) {
    this.xp += v * this.player.xpMul;
    while (this.xp >= this.xpNeed) { this.xp -= this.xpNeed; this.level++; this.xpNeed = Math.round(6 + this.level * 3.2 + Math.pow(this.level, 1.55)); this.pending++; }
  }
  private openCards() {
    const pool = UPGRADES.filter(u => (this.levels[u.id] ?? 0) < u.max);
    if (!pool.length) { this.pending = 0; this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20); return; }
    const pick: Upgrade[] = [];
    // always offer at least one new weapon early on
    const fresh = pool.filter(u => u.kind === 'weapon' && !this.levels[u.id]);
    if (fresh.length && this.level <= 8) pick.push(fresh[Math.floor(Math.random() * fresh.length)]);
    while (pick.length < 3 && pick.length < pool.length) { const u = pool[Math.floor(Math.random() * pool.length)]; if (!pick.includes(u)) pick.push(u); }
    pick.sort(() => Math.random() - 0.5);
    this.prev = this.state === 'levelup' ? this.prev : this.state; this.state = 'levelup'; this.ui.state(this.state); this.audio.play('level');
    const cards = pick.map(u => ({ u, lvl: (this.levels[u.id] ?? 0) + 1 }));
    const done = (i: number) => { const c = cards[i]; this.levels[c.u.id] = c.lvl; c.u.apply(this, c.lvl); this.pending--; this.audio.play('pick'); this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6); this.state = this.prev; this.ui.state(this.state); this.player.inv = Math.max(this.player.inv, 0.8); };
    this.ui.cards(cards, done);
    if (this.bot) setTimeout(() => { if (this.state === 'levelup') { done(0); this.ui.cards([], () => { }); } }, 30);
  }
  togglePause() { if (this.state === 'playing' || this.state === 'cleared') { this.prev = this.state; this.state = 'paused'; } else if (this.state === 'paused') this.state = this.prev; else return; this.ui.state(this.state); this.audio.musicOn = this.state !== 'paused'; }
  toMenu() { this.runId++; this.resetRun(); this.state = 'menu'; this.menuCam = true; this.audio.musicOn = false; this.env.setSlab(1, false); this.ui.state(this.state); this.player.x = 0; this.player.z = 6; this.player.face = Math.PI; }

  // ---------- frame ----------
  frame(realDt: number) {
    const rd = Math.min(realDt, 0.05);
    this.hs -= rd;
    const run = this.state === 'playing' || this.state === 'cleared' || this.state === 'dead' || this.state === 'victory';
    let dt = run ? rd : 0;
    if (this.hs > 0) dt *= 0.04; if (this.state === 'dead' || this.state === 'victory') dt *= 0.35;
    this.step(dt, rd);
    this.render(rd);
    this.input.endFrame();
  }
  step(dt: number, rd: number) {
    this.time += dt; this.numBudget = 5;
    const p = this.player;
    this.fx.marks.begin(); this.fx.shadows.begin();
    // the block swings down, prints, and lifts
    if (this.stampT >= 0) {
      this.stampT += rd; const t = this.stampT;
      if (this.pendingWave) { const k = Math.min(1, t / 0.5); this.env.setSlab(1 - k * k * k, true); if (k >= 1 && this.state !== 'levelup' && this.state !== 'paused') { if (this.player.dead) { this.pendingWave = null; } else this.applyWave(); } }
      else { const k = Math.min(1, Math.max(0, (t - 0.75) / 0.7)); this.env.setSlab(1 - Math.pow(1 - k, 2.2), k < 1); if (k >= 1) this.stampT = -1; }
    }
    if (this.state === 'menu' || this.state === 'loading') { p.pose(performance.now() / 1000, rd); return; }
    if (dt <= 0) { p.pose(this.time, 0); if (this.input.pressed.has('Escape') || this.input.pressed.has('KeyP')) this.togglePause(); return; }
    this.stats.t += this.state === 'playing' ? dt : 0;

    if (this.ultT > 0) this.stepUlt(rd);
    else {
      if (this.state === 'playing') this.spawnTick(dt);
      p.update(dt, this.bot ? null : this.input, this.bot ? this.botBrain() : null);
      this.horde.update(dt);
      this.stepWeapons(dt);
    }
    this.stepShots(dt); this.stepPickups(dt); this.stepZones(dt);
    if (this.input.pressed.has('Escape') || this.input.pressed.has('KeyP')) this.togglePause();
    if (this.input.pressed.has('KeyM')) this.audio.toggleMute();

    // wave cleared → next block
    if (this.state === 'playing' && !this.queue.length && this.horde.aliveCount === 0 && this.stampT < 0 && !this.pendingWave && this.block) {
      this.state = 'cleared'; this.clearT = 0; this.stats.blocks++; this.ui.state(this.state);
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.08); this.shots.length = 0;
      if (this.mode.type === 'wallet') this.ui.banner('Page cleared', `${this.stats.kills} of their transactions undone`, 'clear'); else this.ui.banner('Block finalized', `${this.block.txs.length} transactions slain · ${fmtEth(this.block.txs.reduce((a, t) => a + t.valueEth, 0))} ETH`, 'clear');
      this.audio.play('gong', 0.8); this.fx.text('確定', p.x, 4.5, p.z - 1, { color: P.vermilion, size: 3.6, life: 1.4, rise: 0.8, stroke: P.white });
    }
    if (this.state === 'cleared') {
      this.clearT += dt;
      if (this.clearT > 2.3 && !this.pending && !this.awaiting && this.next && !this.pendingWave) {
        this.awaiting = true; const id = this.runId, nx = this.next; this.next = null;
        const slow = setTimeout(() => { if (id === this.runId && this.awaiting) this.ui.loading('Waiting for the next block to be mined…'); }, 900);
        nx.then(w => { clearTimeout(slow); if (id !== this.runId) return; this.awaiting = false; this.ui.loading(null); if (this.state === 'cleared' || this.state === 'levelup' || this.state === 'paused') this.beginWave(w); });
      }
    }
    if (this.pending > 0 && (this.state === 'playing' || this.state === 'cleared') && this.ultT <= 0) this.openCards();
    this.audio.intensity = Math.min(1, this.horde.aliveCount / 45 + (this.boss ? 0.5 : 0));
    p.pose(this.time, dt);
    this.fx.update(dt, rd);
  }
  private stepUlt(rd: number) {
    // time stops; every foe on the page is cut once, then they all fall together
    this.ultT -= rd; const p = this.player, total = this.ultHits.length, should = Math.min(total, Math.floor((1.3 - this.ultT) / 0.8 * total));
    while (this.ultN < should) { const e = this.ultHits[this.ultN++]; if (e.active) { this.fx.arc(e.x, e.def.h * e.sc * 0.5, e.z, Math.random() * 6.28, 2.2 + e.r, 1.5, Math.random() < 0.5 ? 1 : -1, P.vermilion, P.white, 0.3); e.flash = 1; if (this.ultN % 4 === 0) this.audio.play('slash', 0.6, 0.02); } }
    if (this.ultT <= 0) {
      for (const e of this.ultHits) if (e.active) this.horde.damage(e, e.boss ? Math.max(300, e.maxHp * 0.14) : 260 * p.dmgMul, p.x, p.z, 6, true, false);
      this.stage.addShake(1.2); this.flashPulse = 0.8; this.hitstop(0.12); this.audio.play('taiko', 1.3); this.audio.play('slash3', 1.2); this.ultHits = [];
    }
  }
  private stepWeapons(dt: number) {
    const p = this.player, w = this.w, list = this.horde.list;
    if (w.shuriken) {
      this.wT.shuriken -= dt;
      if (this.wT.shuriken <= 0) {
        const near = list.filter(e => e.active).map(e => ({ e, d: Math.hypot(e.x - p.x, e.z - p.z) })).filter(o => o.d < 17).sort((a, b) => a.d - b.d).slice(0, w.shuriken);
        if (near.length) { this.wT.shuriken = 1.0 * p.cdMul; this.audio.play('shuriken'); for (const o of near) this.pshots.push({ kind: 0, x: p.x, z: p.z, vx: (o.e.x - p.x) / o.d * 24, vz: (o.e.z - p.z) / o.d * 24, life: 1.1, dmg: 15 * p.dmgMul, pierce: w.shuriken, hit: [], spin: 0 }); }
      }
    }
    if (w.crane) {
      this.wT.crane -= dt;
      if (this.wT.crane <= 0 && this.horde.aliveCount > 0) { this.wT.crane = 2.4 * p.cdMul / (1 + 0.12 * w.crane); for (let i = 0; i < w.crane; i++) { const a = Math.random() * 6.283; this.pshots.push({ kind: 1, x: p.x, z: p.z, vx: Math.cos(a) * 9, vz: Math.sin(a) * 9, life: 4, dmg: 28 * p.dmgMul, pierce: 1, hit: [], spin: 0 }); } }
    }
    if (w.thunder) {
      this.wT.thunder -= dt;
      if (this.wT.thunder <= 0) {
        const c = list.filter(e => e.active && Math.hypot(e.x - p.x, e.z - p.z) < 16);
        if (c.length) {
          this.wT.thunder = 3.2 * p.cdMul; this.audio.play('thunder', 0.7); this.stage.addShake(0.25);
          for (let i = 0; i < w.thunder; i++) { const t = c[Math.floor(Math.random() * c.length)], r = 2 + 0.25 * w.thunder; this.fx.bolt(t.x, t.z); this.fx.ring(t.x, t.z, 0.3, r, 0.3, P.gold, 0.35); this.fx.splat(t.x, t.z, r * 0.8, P.sumiSoft, 0.3); for (const e of list) if (e.active && Math.hypot(e.x - t.x, e.z - t.z) < r + e.r) this.strike(e, 38 * p.dmgMul, 5); }
        }
      }
    }
    this.bOrbit.begin();
    if (w.orbit) {
      const n = 1 + w.orbit, dmg = 10 * (1 + 0.25 * w.orbit) * p.dmgMul;
      for (let i = 0; i < n; i++) {
        const a = this.time * 3.3 + i * 6.283 / n, x = p.x + Math.cos(a) * 3.1, z = p.z + Math.sin(a) * 3.1;
        this.bOrbit.push(trs(x, 1.1, z, 0, this.time * 9, 0, 2.2, 2.2, 2.2));
        for (const e of list) if (e.active && this.time - e.lastHit[0] > 0.45 && Math.hypot(e.x - x, e.z - z) < e.r + 0.6) { e.lastHit[0] = this.time; this.strike(e, dmg, 3, true); }
      }
    }
    this.bOrbit.end();
    // great waves
    this.bWave.begin();
    for (let i = this.gwaves.length - 1; i >= 0; i--) {
      const g = this.gwaves[i], sp = 17; g.x += g.dx * sp * dt; g.z += g.dz * sp * dt; g.dist += sp * dt;
      const rise = Math.min(1, g.dist / 3) * Math.min(1, (24 - g.dist) / 4);
      for (const e of list) {
        if (!e.active) continue; const rx = e.x - g.x, rz = e.z - g.z, along = rx * g.dx + rz * g.dz, side = Math.abs(-rx * g.dz + rz * g.dx);
        if (Math.abs(along) < 1.6 + e.r && side < g.w / 2 + e.r) { if (!g.hit.includes(e)) { g.hit.push(e); this.strike(e, g.dmg, 0); } if (!e.boss && e.type !== 'deploy') { e.x += g.dx * sp * 0.8 * dt; e.z += g.dz * sp * 0.8 * dt; e.stun = Math.max(e.stun, 0.25); } }
      }
      if (Math.random() < 0.5) this.fx.burst(g.x + (Math.random() - 0.5) * g.w * -g.dz, 1.5, g.z + (Math.random() - 0.5) * g.w * g.dx, 1, 1, 3, 0.14, false);
      if (Math.floor(g.dist / 2.2) !== Math.floor((g.dist - sp * dt) / 2.2)) this.fx.stains.stamp(g.x, g.z, g.w * 0.6, 0.5, -Math.atan2(g.dx, g.dz) + Math.PI / 2 + Math.PI / 2, P.prussianLight, 0.4, DK.streak);
      this.bWave.push(trs(g.x, -0.2, g.z, 0, Math.atan2(g.dx, g.dz), 0, g.w / 4, Math.max(0.05, rise) * 1.25, 1.2));
      if (g.dist > 24) this.gwaves.splice(i, 1);
    }
    this.bWave.end();
  }
  private stepShots(dt: number) {
    const p = this.player;
    this.bECoin.begin(); this.bFire.begin(); this.bShur.begin(); this.bCrane.begin();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
      if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_R + 2) { this.shots.splice(i, 1); continue; }
      if (Math.hypot(s.x - p.x, s.z - p.z) < 0.75) { if (this.hurt(s.dmg, s.x, s.z)) { this.shots.splice(i, 1); continue; } }
      this.fx.shadows.push(s.x, s.z, 0.35, 0.35, 0, P.sumi, 0.2, DK.disc);
      if (s.kind === 0) this.bECoin.push(trs(s.x, 1.0, s.z, 0, this.time * 14, 0, 2, 2, 2)); else this.bFire.push(trs(s.x, 1.0, s.z, 0, Math.atan2(s.vx, s.vz), Math.floor(this.time * 12) * 0.9, 1.1, 1.1, 1.1));
    }
    for (let i = this.pshots.length - 1; i >= 0; i--) {
      const s = this.pshots[i]; s.life -= dt; s.spin += dt * 30;
      if (s.kind === 1) { // crane homes
        let best: Enemy | null = null, bd = 400; for (const e of this.horde.list) { if (!e.active) continue; const d = (e.x - s.x) ** 2 + (e.z - s.z) ** 2; if (d < bd) { bd = d; best = e; } }
        if (best) { const d = Math.sqrt(bd) || 1, tx = (best.x - s.x) / d * 14, tz = (best.z - s.z) / d * 14; s.vx += (tx - s.vx) * Math.min(1, dt * 5); s.vz += (tz - s.vz) * Math.min(1, dt * 5); }
      }
      s.x += s.vx * dt; s.z += s.vz * dt;
      let gone = s.life <= 0;
      if (!gone) for (const e of this.horde.list) { if (!e.active || s.hit.includes(e)) continue; if (Math.hypot(e.x - s.x, e.z - s.z) < e.r + 0.45) { s.hit.push(e); this.strike(e, s.dmg, 3); if (--s.pierce < 0) { gone = true; break; } } }
      if (gone) { this.pshots.splice(i, 1); continue; }
      if (s.kind === 0) this.bShur.push(trs(s.x, 1.1, s.z, 0, s.spin, 0, 1.5, 1.5, 1.5)); else this.bCrane.push(trs(s.x, 1.6 + Math.sin(s.spin * 0.3) * 0.2, s.z, 0, Math.atan2(s.vx, s.vz), Math.sin(s.spin * 0.4) * 0.3, 1.6, 1.6, 1.6));
    }
    this.bECoin.end(); this.bFire.end(); this.bShur.end(); this.bCrane.end();
  }
  private stepPickups(dt: number) {
    const p = this.player, mag = (this.state === 'cleared' ? 99 : 3.4 * p.magnet);
    this.bCoin.begin(); this.bOni.begin();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const c = this.pickups[i]; c.t += dt;
      if (c.y > 0.35 || c.vy > 0) { c.vy -= 24 * dt; c.y += c.vy * dt; c.x += c.vx * dt; c.z += c.vz * dt; if (c.y < 0.35) { c.y = 0.35; c.vy = 0; } }
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3;
      if (c.t > 0.35 && d < mag && !p.dead) { const sp = Math.min(30, 9 + c.t * 14); c.x += dx / d * sp * dt; c.z += dz / d * sp * dt; }
      if (d < 0.9 && c.t > 0.3 && !p.dead) {
        if (c.kind === 0) { this.gainXp(c.v); this.audio.play('coin', 0.5, 0.03); } else { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2); this.audio.play('heal'); this.fx.text('+' + Math.round(p.maxHp * 0.2), p.x, 3, p.z, { color: P.green, size: 1.3 }); }
        this.pickups.splice(i, 1); continue;
      }
      if (c.kind === 0) this.bCoin.push(trs(c.x, c.y + Math.sin(c.t * 5 + i) * 0.08, c.z, 0, c.t * 5 + i, 0, 1.1, 1.1, 1.1)); else this.bOni.push(trs(c.x, c.y - 0.2, c.z, 0, c.t * 1.5, 0, 1.5, 1.5, 1.5));
    }
    this.bCoin.end(); this.bOni.end();
  }
  private stepZones(dt: number) {
    const p = this.player;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]; z.t += dt; if (z.t > z.dur) { this.zones.splice(i, 1); continue; }
      const a = Math.min(1, (z.dur - z.t) * 2) * 0.7;
      this.fx.marks.push(z.x, z.z, z.r, z.r, 0.2 + z.seed, P.beni, a, DK.seal, z.seed);
      if (Math.hypot(p.x - z.x, p.z - z.z) < z.r) p.slowT = 0.15;
    }
    for (let i = this.shocks.length - 1; i >= 0; i--) {
      const s = this.shocks[i]; s.r += s.sp * dt; if (s.r > s.r1) { this.shocks.splice(i, 1); continue; }
      const k = 1 - (s.r1 - s.r) / (s.r1) ;
      this.fx.marks.push(s.x, s.z, s.r, s.r, 0, P.prussianDeep, 0.9 * Math.min(1, (s.r1 - s.r) / 2), DK.ring, s.x, Math.min(0.5, 0.7 / s.r));
      this.fx.marks.push(s.x, s.z, s.r - 0.5, s.r - 0.5, 0, P.white, 0.8 * Math.min(1, (s.r1 - s.r) / 2), DK.ring, s.z, Math.min(0.5, 0.25 / s.r));
      if (!s.hit && Math.abs(Math.hypot(p.x - s.x, p.z - s.z) - s.r) < 0.6 && this.hurt(s.dmg, s.x, s.z)) s.hit = true;
    }
  }
  private botBrain() {
    const p = this.player; let near: Enemy | null = null, nd = 1e9, rx = 0, rz = 0, close = 0;
    for (const e of this.horde.list) { if (!e.active) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d < nd) { nd = d; near = e; } if (d < 5 + e.r) { rx -= dx / d * (6 - d); rz -= dz / d * (6 - d); close++; } }
    let mx = rx, mz = rz;
    if (near && nd > 3.2) { mx += (near.x - p.x) / nd * 2; mz += (near.z - p.z) / nd * 2; }
    for (const s of this.shots) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz); if (d < 4) { mx += -s.vz * 0.3; mz += s.vx * 0.3; } }
    const pd = Math.hypot(p.x, p.z); if (pd > ARENA_R - 10) { mx -= p.x / pd * 4; mz -= p.z / pd * 4; }
    if (!near && this.pickups.length) { mx = this.pickups[0].x - p.x; mz = this.pickups[0].z - p.z; }
    return { mx, mz, ax: near ? near.x : p.x, az: near ? near.z : p.z - 1, atk: !!near && nd < 4.6 + near.r, dash: close > 5 && Math.random() < 0.05, wave: !!near && nd < 10 && close >= 2, drum: close >= 4, ult: this.horde.aliveCount > 10 };
  }

  render(rd: number) {
    const p = this.player, st = this.stage, t = performance.now() / 1000;
    if (this.menuCam) {
      const a = Math.sin(t * 0.07) * 0.35;
      st.camera.position.set(p.x + Math.sin(a) * 13 + 3.5, 2.6, p.z + Math.cos(a) * 13);
      st.camera.lookAt(p.x + 4.2, 4.4, p.z - 30);
    } else {
      const aim = this.input.world, ox = this.bot ? 0 : Math.max(-3, Math.min(3, (aim.x - p.x) * 0.12)), oz = this.bot ? 0 : Math.max(-3, Math.min(3, (aim.z - p.z) * 0.12));
      st.zoom += ((this.boss ? 1.16 : 1) - st.zoom) * Math.min(1, rd * 2);
      st.follow(p.x + ox, p.z + oz, rd);
    }
    st.camera.getWorldQuaternion(this.camQ);
    this.fx.drawRings();
    this.horde.render(this.time, this.camQ);
    this.fx.marks.end(); this.fx.shadows.end();
    this.env.update(t);
    const u = st.printer.u;
    this.hurtPulse = Math.max(0, this.hurtPulse - rd * 2.2); this.flashPulse = Math.max(0, this.flashPulse - rd * 2.6);
    u.uHurt.value = this.hurtPulse * 0.55 + (p.hp < p.maxHp * 0.3 && !this.menuCam ? 0.18 + Math.sin(t * 5) * 0.06 : 0);
    u.uFlash.value = this.flashPulse; u.uStark.value += ((this.ultT > 0 ? 1 : 0) - u.uStark.value) * Math.min(1, rd * 14);
    u.uVig.value = this.menuCam ? 0.5 : 1;
    st.render(t);
  }
}
