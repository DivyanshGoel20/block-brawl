import * as THREE from 'three';
import type { Tx, Kind } from '../chain/chain';
import { fmtEth } from '../chain/chain';
import { Batch } from '../render/print';
import * as M from '../render/models';
import { P } from '../palette';
import { trs, DK } from './fx';
import { ARENA_R } from '../render/env';
import type { Game } from './game';

export type EType = Kind | 'oni' | 'account';
interface Def { name: string; what: string; r: number; hp: number; speed: number; dmg: number; xp: number; h: number; burst: number; cap: number; geos: () => THREE.BufferGeometry[]; }
export const DEFS: Record<EType, Def> = {
  transfer: { name: 'Daruma', what: 'ETH transfer', r: 0.75, hp: 34, speed: 3.0, dmg: 10, xp: 1, h: 1.7, burst: 2, cap: 220, geos: M.daruma },
  token: { name: 'Zeni', what: 'token transfer', r: 0.6, hp: 24, speed: 2.8, dmg: 7, xp: 1, h: 1.8, burst: 3, cap: 220, geos: M.zeni },
  swap: { name: 'Twin Koi', what: 'swap', r: 0.8, hp: 38, speed: 3.4, dmg: 11, xp: 2, h: 1.9, burst: 4, cap: 120, geos: M.koi },
  approve: { name: 'Hanko', what: 'approval', r: 0.6, hp: 50, speed: 3.2, dmg: 13, xp: 2, h: 1.8, burst: 5, cap: 100, geos: M.hanko },
  mint: { name: 'Maneki-neko', what: 'mint', r: 0.6, hp: 44, speed: 2.3, dmg: 8, xp: 2, h: 1.9, burst: 1, cap: 160, geos: M.neko },
  deploy: { name: 'Tōrō', what: 'contract deploy', r: 0.8, hp: 130, speed: 0, dmg: 10, xp: 5, h: 2.5, burst: 7, cap: 40, geos: () => M.toro(true) },
  call: { name: 'Karakasa', what: 'contract call', r: 0.55, hp: 28, speed: 3.4, dmg: 8, xp: 1, h: 2.1, burst: 6, cap: 220, geos: M.kasa },
  failed: { name: 'Hitodama', what: 'failed transaction', r: 0.42, hp: 10, speed: 6.2, dmg: 9, xp: 1, h: 2.0, burst: 1, cap: 120, geos: M.hitodama },
  blob: { name: 'Umibōzu', what: 'blob', r: 1.5, hp: 260, speed: 1.5, dmg: 16, xp: 8, h: 2.4, burst: 0, cap: 30, geos: M.umibozu },
  mev: { name: 'Kamaitachi', what: 'MEV bot', r: 0.5, hp: 26, speed: 7.5, dmg: 10, xp: 2, h: 1.3, burst: 3, cap: 80, geos: M.kama },
  oni: { name: 'Oni', what: 'whale', r: 1.5, hp: 700, speed: 2.5, dmg: 22, xp: 30, h: 5.2, burst: 2, cap: 6, geos: () => M.oni() },
  account: { name: 'The Account', what: 'wallet', r: 1.9, hp: 2600, speed: 2.8, dmg: 26, xp: 80, h: 6.6, burst: 4, cap: 2, geos: () => M.oni(P.prussianDeep, P.prussian, P.purple) },
};

export class Enemy {
  x = 0; z = 0; y = 0; face = 0; hp = 1; maxHp = 1; r = 0.5; sc = 1; st = -1; t = 0; cd = 1; touch = 0; ph = Math.random() * 6.28;
  kx = 0; kz = 0; stun = 0; flash = 0; ax = 0; az = 0; a = 0; b = 0; n = 0; elite = false; boss = false; mini = false; dmg = 1; xp = 1;
  lastHit = [-9, -9, -9, -9, -9]; tag: THREE.Sprite | null = null;
  constructor(public type: EType, public def: Def, public tx: Tx) { }
  get alive() { return this.st >= 0 && this.st < 9; }
  get active() { return this.st >= 1 && this.st < 9; }
}

const B = new THREE.Matrix4(), L = new THREE.Matrix4(), O = new THREE.Matrix4();
const back = (k: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const lerpA = (a: number, b: number, k: number) => { let d = (b - a) % 6.2831853; if (d > Math.PI) d -= 6.2831853; if (d < -Math.PI) d += 6.2831853; return a + d * k; };

export class Horde {
  list: Enemy[] = []; batches = new Map<EType, Batch[]>(); group = new THREE.Group(); aliveCount = 0;
  private tags: { sp: THREE.Sprite; cv: HTMLCanvasElement; tex: THREE.CanvasTexture; e: Enemy | null }[] = [];
  constructor(public g: Game) {
    for (const k of Object.keys(DEFS) as EType[]) this.batches.set(k, DEFS[k].geos().map(geo => new Batch(geo, DEFS[k].cap, { line: k === 'oni' || k === 'account' || k === 'blob' ? 1.5 : 1 }).addTo(this.group)));
    for (let i = 0; i < 10; i++) {
      const cv = document.createElement('canvas'); cv.width = 384; cv.height = 96; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); sp.visible = false; sp.renderOrder = 18; this.group.add(sp);
      this.tags.push({ sp, cv, tex, e: null });
    }
  }
  clear() { this.list.length = 0; for (const t of this.tags) { t.e = null; t.sp.visible = false; } }

  spawn(tx: Tx, type: EType, x: number, z: number, o: { mini?: boolean; hpMul?: number; instant?: boolean } = {}): Enemy {
    const def = DEFS[type], e = new Enemy(type, def, tx), g = this.g;
    const v = Math.max(0, tx.valueEth);
    const vf = 1 + 0.55 * Math.log10(1 + v * 100) + 0.25 * Math.max(0, Math.log10(Math.max(21000, tx.gas) / 21000));
    e.boss = type === 'oni' || type === 'account';
    e.elite = !e.boss && v >= 1;
    e.sc = e.boss ? (type === 'account' ? 1.3 : 1 + Math.min(0.35, 0.1 * Math.log10(1 + v))) : (o.mini ? 0.55 : Math.min(1.9, 1 + 0.17 * Math.log10(1 + v * 10)));
    e.mini = !!o.mini;
    e.maxHp = e.hp = def.hp * vf * g.diff * (o.hpMul ?? 1) * (o.mini ? 0.3 : 1);
    e.r = def.r * e.sc; e.dmg = def.dmg * (0.4 + 0.22 * g.diff) * (o.mini ? 0.6 : 1) * (e.elite ? 1.25 : 1);
    e.xp = Math.round(def.xp * (e.elite ? 3 : 1) * (o.mini ? 0.4 : 1)) || 1;
    const lim = ARENA_R - 1.5 - e.r, d = Math.hypot(x, z); if (d > lim) { x *= lim / d; z *= lim / d; }
    e.x = x; e.z = z; e.face = Math.atan2(g.player.x - x, g.player.z - z); e.cd = 0.6 + Math.random() * 1.6;
    if (o.instant) { e.st = 0; e.t = 0; }
    this.list.push(e);
    if (e.elite || e.boss || tx.message) this.tagFor(e, tx.message ? '“' + tx.message.slice(0, 26) + (tx.message.length > 26 ? '…' : '') + '”' : fmtEth(v) + ' ETH', !!tx.message && !e.elite && !e.boss);
    return e;
  }
  private tagFor(e: Enemy, text: string, speech: boolean) {
    const t = this.tags.find(q => !q.e); if (!t) return;
    const c = t.cv.getContext('2d')!; c.clearRect(0, 0, 384, 96);
    c.font = speech ? '700 30px "Shippori Mincho B1", serif' : '400 44px "Reggae One", serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.min(372, c.measureText(text).width + 34);
    c.fillStyle = speech ? '#efe4c8' : '#b3252a'; c.strokeStyle = '#1c1a1f'; c.lineWidth = 5;
    c.beginPath(); c.roundRect(192 - w / 2, 16, w, 64, speech ? 30 : 6); c.fill(); c.stroke();
    c.fillStyle = speech ? '#1c1a1f' : '#f7f1e3'; c.fillText(text, 192, 50, 340);
    t.tex.needsUpdate = true; t.e = e; e.tag = t.sp; t.sp.userData.speech = speech; t.sp.userData.t = 0;
  }

  /** returns true if the hit killed it */
  damage(e: Enemy, amount: number, fromX: number, fromZ: number, knock = 0, crit = false, showNum = true): boolean {
    if (!e.active) return false;
    const g = this.g;
    e.hp -= amount; e.flash = 1; g.stats.dealt += amount;
    if (knock && e.type !== 'deploy') { const dx = e.x - fromX, dz = e.z - fromZ, d = Math.hypot(dx, dz) || 1, k = knock / (e.boss ? 6 : 1 + e.r); e.kx += dx / d * k; e.kz += dz / d * k; }
    if (showNum && g.numBudget > 0) { g.numBudget--; g.fx.text(String(Math.round(amount)), e.x, e.def.h * e.sc * 0.8 + 0.6, e.z, { color: crit ? P.gold : P.white, size: crit ? 1.5 : 1.0, life: 0.55 }); }
    g.fx.burst(e.x, e.def.h * e.sc * 0.5, e.z, crit ? 5 : 2, e.def.burst, 5, 0.12, false);
    if (e.hp <= 0) { this.kill(e); return true; }
    return false;
  }
  kill(e: Enemy) {
    const g = this.g;
    e.st = 9; e.t = 0; e.hp = 0;
    g.onKill(e);
    const big = e.boss ? 3 : e.elite ? 1.6 : 1;
    g.fx.burst(e.x, e.def.h * e.sc * 0.5, e.z, Math.round(7 * big), e.def.burst, 7 * Math.sqrt(big), 0.17);
    g.fx.burst(e.x, e.def.h * e.sc * 0.5, e.z, Math.round(4 * big), 0, 6, 0.14);
    if (e.type === 'mint' && !e.mini) for (let i = 0; i < 3; i++) { const a = i * 2.1 + Math.random(), m = this.spawn(e.tx, 'mint', e.x + Math.cos(a) * 1.2, e.z + Math.sin(a) * 1.2, { mini: true, instant: true }); m.kx = Math.cos(a) * 7; m.kz = Math.sin(a) * 7; }
    if (e.tag) { const t = this.tags.find(q => q.e === e); if (t) { t.e = null; t.sp.visible = false; } e.tag = null; }
  }

  update(dt: number) {
    const g = this.g, pl = g.player, list = this.list;
    let alive = 0;
    // separation
    for (let i = 0; i < list.length; i++) {
      const a = list[i]; if (!a.active) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j]; if (!b.active) continue;
        const dx = b.x - a.x, dz = b.z - a.z, rr = (a.r + b.r) * 0.9, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), push = (rr - d) * 0.5, nx = dx / d, nz = dz / d; const wa = a.type === 'deploy' || a.boss ? 0.05 : 1, wb = b.type === 'deploy' || b.boss ? 0.05 : 1; a.x -= nx * push * wa; a.z -= nz * push * wa; b.x += nx * push * wb; b.z += nz * push * wb; }
      }
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      e.t += dt; e.flash = Math.max(0, e.flash - dt * 7);
      if (e.st === -1) { if (e.t >= 0.5) { e.st = 0; e.t = 0; } alive++; continue; }
      if (e.st === 0) { if (e.t >= 0.4) { e.st = 1; e.t = 0; } alive++; continue; }
      if (e.st === 9) { if (e.t >= 0.18) { g.fx.stains.stamp(e.x, e.z, e.r * 2.3, e.r * 2.3, Math.random() * 6, P.sumiSoft, 0.26, DK.splat); list[i] = list[list.length - 1]; list.pop(); } continue; }
      alive++;
      e.x += e.kx * dt; e.z += e.kz * dt; const kd = Math.exp(-dt * 9); e.kx *= kd; e.kz *= kd;
      e.cd -= dt; e.touch -= dt;
      if (e.stun > 0) { e.stun -= dt; continue; }
      const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d;
      this.ai(e, dt, d, nx, nz);
      const lim = ARENA_R - 0.8 - e.r, dd = Math.hypot(e.x, e.z); if (dd > lim) { e.x *= lim / dd; e.z *= lim / dd; }
      // body contact
      if (d < e.r + pl.r && e.touch <= 0 && e.y < 1.2 && e.type !== 'failed') { if (g.hurt(e.dmg * 0.7, e.x, e.z)) e.touch = 0.8; }
    }
    this.aliveCount = alive;
  }
  private go(e: Enemy, nx: number, nz: number, sp: number, dt: number, turn = 8) { e.x += nx * sp * dt; e.z += nz * sp * dt; e.face = lerpA(e.face, Math.atan2(nx, nz), Math.min(1, dt * turn)); }

  private ai(e: Enemy, dt: number, d: number, nx: number, nz: number) {
    const g = this.g, pl = g.player, sp = e.def.speed * (e.mini ? 1.5 : 1);
    switch (e.type) {
      case 'transfer': {
        if (e.st === 1) { this.go(e, nx, nz, sp, dt); if (d < 7.5 && e.cd <= 0) { e.st = 2; e.t = 0; } }
        else if (e.st === 2) { e.face = lerpA(e.face, Math.atan2(nx, nz), dt * 10); if (e.t > 0.5) { e.st = 3; e.t = 0; e.ax = nx; e.az = nz; e.b = 0; } }
        else if (e.st === 3) { e.x += e.ax * 11 * dt; e.z += e.az * 11 * dt; e.a += 11 * dt / 0.76; if (!e.b && d < e.r + pl.r + 0.2 && g.hurt(e.dmg * 1.3, e.x, e.z)) e.b = 1; if (e.t > 0.7) { e.st = 4; e.t = 0; e.cd = 2.2 + Math.random(); } }
        else if (e.t > 0.5) { e.st = 1; e.a = 0; }
        break;
      }
      case 'token': {
        if (e.st === 1) {
          const want = d > 11 ? 1 : d < 6.5 ? -0.8 : 0;
          if (want) this.go(e, nx * want, nz * want, sp, dt); else this.go(e, -nz * (e.ph > 3.14 ? 1 : -1), nx * (e.ph > 3.14 ? 1 : -1), sp * 0.5, dt);
          e.face = lerpA(e.face, Math.atan2(nx, nz), dt * 10);
          if (d < 14 && e.cd <= 0) { e.st = 2; e.t = 0; }
        } else if (e.st === 2) { e.face = Math.atan2(nx, nz); if (e.t > 0.45) { g.shoot(0, e.x + nx * 0.6, e.z + nz * 0.6, nx * 10, nz * 10, e.dmg); g.audio.play('coin', 0.25); e.st = 4; e.t = 0; e.cd = 3.2 + Math.random() * 2.2; } }
        else if (e.t > 0.3) e.st = 1;
        break;
      }
      case 'swap': {
        if (e.st === 1) { this.go(e, nx, nz, sp, dt); if (d < 9.5 && e.cd <= 0) { e.st = 2; e.t = 0; e.ax = nx; e.az = nz; } }
        else if (e.st === 2) { g.fx.marks.push(e.x + e.ax * 7, e.z + e.az * 7, 7, 0.55, -Math.atan2(e.az, e.ax), P.vermilion, 0.35 + 0.3 * (e.t / 0.6), DK.streak, e.ph); if (e.t > 0.6) { e.st = 3; e.t = 0; e.b = 0; } }
        else if (e.st === 3) { e.x += e.ax * 24 * dt; e.z += e.az * 24 * dt; if (!e.b && d < e.r + pl.r + 0.3 && g.hurt(e.dmg * 1.2, e.x, e.z)) e.b = 1; if (e.t > 0.58) { e.st = 4; e.t = 0; e.cd = 2.4 + Math.random(); } }
        else if (e.t > 0.6) e.st = 1;
        break;
      }
      case 'approve': {
        if (e.st === 1) {
          e.a += dt; const c = e.a % 0.8;
          if (c < 0.5) { this.go(e, nx, nz, sp, dt); e.y = Math.sin(c / 0.5 * Math.PI) * 0.7; } else e.y = 0;
          if (d < 6 && e.cd <= 0 && c > 0.5) { e.st = 2; e.t = 0; }
        } else if (e.st === 2) { if (e.t > 0.35) { e.st = 3; e.t = 0; e.ax = pl.x; e.az = pl.z; e.a = e.x; e.b = e.z; } }
        else if (e.st === 3) {
          const k = Math.min(1, e.t / 0.9); e.x = e.a + (e.ax - e.a) * k; e.z = e.b + (e.az - e.b) * k; e.y = Math.sin(k * Math.PI) * 5;
          g.fx.marks.push(e.ax, e.az, 2.6, 2.6, 0, P.beni, 0.75, DK.warn, 0, k);
          if (k >= 1) { e.y = 0; e.st = 4; e.t = 0; e.cd = 3.5 + Math.random(); e.a = 0; g.slam(e.x, e.z, 2.6, e.dmg * 1.4, P.beni); g.zone(e.x, e.z, 2.3, 6); g.audio.play('stamp', 0.5); }
        } else if (e.t > 0.7) e.st = 1;
        break;
      }
      case 'mint': { this.go(e, nx, nz, sp, dt); break; }
      case 'deploy': {
        e.face = lerpA(e.face, Math.atan2(nx, nz), dt * 3);
        if (e.st === 1) { if (e.cd <= 0 && d < 30) { e.st = 2; e.t = 0; } }
        else if (e.st === 2) {
          if (e.t > 0.5) {
            e.n++;
            if (e.n % 2) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + e.ph; g.shoot(1, e.x, e.z, Math.cos(a) * 6.5, Math.sin(a) * 6.5, e.dmg); }
            else for (let i = -1; i <= 1; i++) { const a = Math.atan2(nz, nx) + i * 0.22; g.shoot(1, e.x, e.z, Math.cos(a) * 9, Math.sin(a) * 9, e.dmg); }
            g.audio.play('fire', 0.35); e.st = 4; e.t = 0; e.cd = 2.8;
          }
        } else if (e.t > 0.4) e.st = 1;
        break;
      }
      case 'call': {
        if (e.st === 1) {
          e.a += dt; const c = e.a % 0.5;
          if (c < 0.38) { this.go(e, nx, nz, sp * 1.3, dt); e.y = Math.sin(c / 0.38 * Math.PI) * 0.55; } else e.y = 0;
          if (d < 2.8 && e.cd <= 0) { e.st = 3; e.t = 0; e.b = 0; e.y = 0; }
        } else if (e.st === 3) {
          this.go(e, nx, nz, 4.2, dt, 0); e.b -= dt;
          if (d < 1.7 * e.sc + pl.r && e.b <= 0 && g.hurt(e.dmg, e.x, e.z)) e.b = 0.5;
          if (e.t > 0.9) { e.st = 4; e.t = 0; e.cd = 2 + Math.random(); }
        } else if (e.t > 0.5) e.st = 1;
        break;
      }
      case 'failed': {
        const w = Math.sin(g.time * 5 + e.ph) * 0.8; this.go(e, nx - nz * w, nz + nx * w, sp, dt);
        if (d < e.r + pl.r + 0.15) { g.hurt(e.dmg, e.x, e.z); g.fx.ring(e.x, e.z, 0.3, 2.2, 0.3, P.prussianLight, 0.3); g.audio.play('fizz', 0.4); this.kill(e); }
        break;
      }
      case 'blob': {
        if (e.st === 1) { this.go(e, nx, nz, sp, dt, 3); if (d < 9 && e.cd <= 0) { e.st = 2; e.t = 0; } }
        else if (e.st === 2) { g.fx.marks.push(e.x, e.z, 3.4 * e.sc, 3.4 * e.sc, 0, P.prussianDeep, 0.7, DK.warn, 0, e.t / 1.0); if (e.t > 1.0) { e.st = 4; e.t = 0; e.cd = 4.5; g.slam(e.x, e.z, 3.4 * e.sc, e.dmg, P.prussianDeep); g.shock(e.x, e.z, 3, 11, 8, e.dmg * 0.8); g.audio.play('taiko', 0.7); } }
        else if (e.t > 1.0) e.st = 1;
        break;
      }
      case 'mev': {
        if (e.st === 1) {
          const tx = pl.x - Math.sin(pl.face) * 5, tz = pl.z - Math.cos(pl.face) * 5, ex = tx - e.x, ez = tz - e.z, ed = Math.hypot(ex, ez) || 1;
          this.go(e, ex / ed, ez / ed, sp, dt, 12);
          if ((ed < 1.6 || e.t > 3.2) && e.cd <= 0 && d < 9) { e.st = 2; e.t = 0; }
        } else if (e.st === 2) { e.face = Math.atan2(nx, nz); if (e.t > 0.28) { e.st = 3; e.t = 0; e.ax = nx; e.az = nz; e.b = 0; } }
        else if (e.st === 3) { e.x += e.ax * 17 * dt; e.z += e.az * 17 * dt; if (!e.b && d < e.r + pl.r + 0.3 && g.hurt(e.dmg * 1.2, e.x, e.z)) e.b = 1; if (e.t > 0.45) { e.st = 4; e.t = 0; e.cd = 1.4; } }
        else if (e.t > 0.45) { e.st = 1; e.t = 0; }
        break;
      }
      case 'oni': case 'account': {
        const acc = e.type === 'account', reach = 3.4 * e.sc, rad = 4.2 * e.sc;
        if (e.st === 1) {
          this.go(e, nx, nz, sp * (e.hp < e.maxHp * 0.4 ? 1.35 : 1), dt, 5);
          if (e.cd <= 0) {
            if (d < reach + rad * 0.8) { e.n++; e.st = 2; e.t = 0; e.ax = e.x + nx * Math.min(reach, d); e.az = e.z + nz * Math.min(reach, d); }
            else if (d > 9 && e.n % 3 === 2) { e.n++; e.st = 5; e.t = 0; e.ax = nx; e.az = nz; }
            else if (acc && d > 6) { e.n++; for (let i = -3; i <= 3; i++) { const a = Math.atan2(nz, nx) + i * 0.2; g.shoot(i % 2 ? 0 : 1, e.x, e.z, Math.cos(a) * 9, Math.sin(a) * 9, e.dmg * 0.5); } e.cd = 1.8; g.audio.play('fire', 0.4); }
          }
        } else if (e.st === 2) {
          g.fx.marks.push(e.ax, e.az, rad, rad, 0, P.beni, 0.8, DK.warn, 0, e.t / 0.8);
          if (e.t > 0.8) { e.st = 3; e.t = 0; g.slam(e.ax, e.az, rad, e.dmg * 1.5, P.sumi); g.stage.addShake(0.8); g.audio.play('taiko', 1); if (e.hp < e.maxHp * 0.55 || acc) g.shock(e.ax, e.az, rad, rad + 9, 9, e.dmg * 0.7); }
        } else if (e.st === 3) { if (e.t > 0.9) { e.st = 1; e.cd = acc ? 1.2 : 1.9; } }
        else if (e.st === 5) {
          g.fx.marks.push(e.x + e.ax * 9, e.z + e.az * 9, 9, 1.6 * e.sc, -Math.atan2(e.az, e.ax), P.beni, 0.3 + 0.4 * (e.t / 0.8), DK.streak, e.ph);
          if (e.t > 0.8) { e.st = 6; e.t = 0; e.b = 0; }
        } else if (e.st === 6) {
          e.x += e.ax * 20 * dt; e.z += e.az * 20 * dt; e.face = Math.atan2(e.ax, e.az);
          if (!e.b && d < e.r + pl.r + 0.4 && g.hurt(e.dmg * 1.4, e.x, e.z)) e.b = 1;
          if (e.t > 0.9) { e.st = 1; e.cd = 1.5; }
        }
        break;
      }
    }
  }

  render(time: number, camQ: THREE.Quaternion) {
    const g = this.g, q = Math.floor(time * 12) / 12;
    for (const bs of this.batches.values()) for (const b of bs) b.begin();
    g.fx.hpBegin();
    for (const e of this.list) {
      const bs = this.batches.get(e.type)!;
      if (e.st === -1) { g.fx.marks.push(e.x, e.z, e.r * 1.9, e.r * 1.9, e.ph, P.sumi, 0.85, DK.blot, e.ph, Math.min(1, e.t / 0.45)); continue; }
      let gy = 1, gxz = 1, ink = 0;
      if (e.st === 0) { const k = Math.min(1, e.t / 0.4); gy = Math.max(0.03, back(k)); ink = 1 - k; g.fx.marks.push(e.x, e.z, e.r * 1.9, e.r * 1.9, e.ph, P.sumi, 0.85 * (1 - k), DK.blot, e.ph, 1); }
      else if (e.st === 9) { const k = Math.min(1, e.t / 0.16); gy = 1 - k * 0.96; gxz = 1 + k * 0.45; ink = k; }
      const fl = e.flash, s = e.sc, T = q + e.ph;
      g.fx.shadows.push(e.x, e.z, e.r * 1.05, e.r * 1.05, 0, P.sumi, 0.2, DK.disc);
      const base = (y: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) => trs(e.x, e.y + y, e.z, rx, e.face + ry, rz, s * sx * gxz, s * sy * gy, s * sz * gxz, B);
      switch (e.type) {
        case 'transfer': {
          if (e.st === 3 || (e.st === 4 && e.a)) { base(0, 0, 0, 0, 1, 1, 1); L.makeTranslation(0, 0.74, 0); O.makeRotationX(e.a); L.multiply(O); O.makeTranslation(0, -0.74, 0); L.multiply(O); bs[0].push(O.multiplyMatrices(B, L), fl, ink); }
          else if (e.st === 2) bs[0].push(base(0, -0.45 * Math.min(1, e.t / 0.3), 0, Math.sin(time * 40) * 0.05, 1.08, 0.9, 1.08), fl, ink);
          else bs[0].push(base(Math.abs(Math.sin(T * 5)) * 0.14, 0, 0, Math.sin(T * 5) * 0.13, 1, 1, 1), fl, ink);
          break;
        }
        case 'token': bs[0].push(base(Math.abs(Math.sin(T * 8)) * 0.1, e.st === 2 ? -0.5 * (e.t / 0.45) : e.st === 4 ? 0.35 : 0, 0, Math.sin(T * 8) * 0.2, 1, 1, 1), fl, ink); break;
        case 'swap': {
          const fast = e.st === 3 ? 5 : e.st === 2 ? 2.6 : 1, A = time * 3.2 * fast + e.ph, rad = (e.st === 3 ? 0.5 : 0.85) * s;
          for (let k = 0; k < 2; k++) { const an = A + k * Math.PI; bs[k].push(trs(e.x + Math.cos(an) * rad, (1.05 + Math.sin(T * 2 + k * 2) * 0.16) * s * gy, e.z + Math.sin(an) * rad, Math.sin(T * 3 + k) * 0.15, -an + Math.sin(T * 9 + k) * 0.25, 0.35, 1.25 * s * gxz, 1.25 * s * Math.max(gy, 0.05), 1.25 * s * gxz), fl, ink); }
          break;
        }
        case 'approve': {
          const land = e.st === 4 ? Math.max(0, 1 - e.t / 0.25) : 0, cr = e.st === 2 ? e.t / 0.35 : 0;
          bs[0].push(base(0, 0, 0, e.st === 1 ? Math.sin(T * 6) * 0.06 : 0, 1 + land * 0.35 + cr * 0.15, 1 - land * 0.4 - cr * 0.25 + (e.y > 0.3 ? 0.12 : 0), 1 + land * 0.35 + cr * 0.15), fl, ink);
          break;
        }
        case 'mint': {
          bs[0].push(base(Math.abs(Math.sin(T * 6)) * 0.1, 0, 0, Math.sin(T * 6) * 0.12, 1, 1, 1), fl, ink);
          trs(0.38, 0.95, 0.1, Math.sin(T * 7) * 0.55 - 0.35, 0, -0.15, 1, 1, 1, L); bs[1].push(O.multiplyMatrices(B, L), fl, ink);
          break;
        }
        case 'deploy': { const k = e.st === 2 ? e.t / 0.5 : 0; bs[0].push(base(0, 0, 0, 0, 1 + k * 0.12, 1 - k * 0.12 + (e.st === 4 ? 0.12 * Math.max(0, 1 - e.t / 0.2) : 0), 1 + k * 0.12), fl + k * 0.35, ink); break; }
        case 'call': {
          if (e.st === 3) bs[0].push(base(0.1, 0, time * 22, 0.12, 1.55, 0.72, 1.55), fl, ink);
          else bs[0].push(base(0, e.y > 0.1 ? 0.12 : 0, 0, Math.sin(T * 7) * 0.08, 1, e.y > 0.1 ? 1.08 : 0.94, 1), fl, ink);
          break;
        }
        case 'failed': bs[0].push(base(Math.sin(T * 3) * 0.2, 0.3, 0, Math.sin(T * 9) * 0.12, 1 + Math.sin(T * 17) * 0.08, 1 + Math.sin(T * 13) * 0.1, 1), fl, ink); break;
        case 'blob': { const k = e.st === 2 ? e.t : 0, l = e.st === 4 ? Math.max(0, 1 - e.t / 0.35) : 0; bs[0].push(base(0, 0, 0, 0, 1 - k * 0.1 + l * 0.3, 1 + Math.sin(T * 2) * 0.04 + k * 0.32 - l * 0.4, 1 - k * 0.1 + l * 0.3), fl, ink); break; }
        case 'mev': {
          if (e.st === 3) bs[0].push(base(0.3, 0, 0, time * 28, 1, 1, 1.15), fl, ink);
          else bs[0].push(base(Math.abs(Math.sin(T * 14)) * 0.12, e.st === 2 ? -0.35 : 0, Math.sin(T * 14) * 0.16, 0, 1, 1, 1), fl, ink);
          break;
        }
        case 'oni': case 'account': {
          const walk = e.st === 1 ? Math.sin(T * 4) : 0;
          base(Math.abs(walk) * 0.12, e.st === 3 ? 0.22 * Math.max(0, 1 - e.t / 0.4) : e.st === 6 ? 0.3 : 0, 0, walk * 0.06, 1, 1, 1); bs[0].push(B, fl, ink);
          let ax = -0.55 + walk * 0.12;
          if (e.st === 2) ax = -0.55 - 2.0 * Math.min(1, e.t / 0.5); else if (e.st === 3) ax = e.t < 0.08 ? -2.55 + 3.2 * (e.t / 0.08) : 0.65 - 1.2 * Math.min(1, (e.t - 0.08) / 0.8); else if (e.st === 5) ax = -1.3; else if (e.st === 6) ax = 0.2;
          trs(1.15, 3.0, 0, ax, 0, 0, 1, 1, 1, L); bs[1].push(O.multiplyMatrices(B, L), fl, ink);
          break;
        }
      }
      if (e.active && e.hp < e.maxHp && !e.boss && (e.maxHp > 60 * g.diff || e.elite)) g.fx.hpBar(e.x, e.def.h * s + 0.5 + e.y, e.z, e.hp / e.maxHp, Math.min(3, 1 + e.r), camQ);
    }
    for (const bs of this.batches.values()) for (const b of bs) b.end();
    g.fx.hpEnd();
    for (const t of this.tags) {
      const e = t.e; if (!e) continue;
      if (!e.alive) { t.e = null; t.sp.visible = false; continue; }
      t.sp.userData.t += 1 / 60;
      if (t.sp.userData.speech && t.sp.userData.t > 5) { t.e = null; e.tag = null; t.sp.visible = false; continue; }
      t.sp.visible = e.st >= 0; t.sp.position.set(e.x, e.def.h * e.sc + 1.25 + e.y, e.z); const w = e.boss ? 5.6 : t.sp.userData.speech ? 5.2 : 3.6; t.sp.scale.set(w, w / 4, 1);
    }
  }
}
