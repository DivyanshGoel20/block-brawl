import * as THREE from 'three';
import { Actor } from './assets';
import type { Game } from './game';
import type { Enemy } from './enemies';

export interface Ctl { mx: number; mz: number; light: boolean; heavy: boolean; dodge: boolean; block: boolean; spin: boolean; ult: boolean; }
interface Atk { clip: string; speed: number; hit: number; end: number; dmg: number; arc: number; reach: number; lunge: number; knock: number; heavy?: boolean; full?: boolean; }
const LIGHT: Atk[] = [
  { clip: '1H_Melee_Attack_Slice_Diagonal', speed: 1.7, hit: 0.34, end: 0.6, dmg: 20, arc: 2.2, reach: 3.4, lunge: 2.4, knock: 4 },
  { clip: '1H_Melee_Attack_Slice_Horizontal', speed: 1.7, hit: 0.34, end: 0.6, dmg: 22, arc: 2.5, reach: 3.4, lunge: 2.4, knock: 4 },
  { clip: '1H_Melee_Attack_Stab', speed: 1.5, hit: 0.36, end: 0.8, dmg: 36, arc: 1.6, reach: 4.0, lunge: 3.4, knock: 11, heavy: false },
];
const HEAVY: Atk = { clip: '1H_Melee_Attack_Chop', speed: 1.0, hit: 0.5, end: 0.85, dmg: 58, arc: 2.0, reach: 3.8, lunge: 2.6, knock: 12, heavy: true };
const SPIN: Atk = { clip: '2H_Melee_Attack_Spin', speed: 1.3, hit: 0.38, end: 0.8, dmg: 40, arc: 6.3, reach: 4.4, lunge: 0, knock: 9, heavy: true, full: true };
export const ULT_NEED = 100;
const lerpA = (a: number, b: number, k: number) => { let d = (b - a) % 6.2831853; if (d > Math.PI) d -= 6.2831853; if (d < -Math.PI) d += 6.2831853; return a + d * Math.min(1, k); };

export class Player {
  actor = new Actor('Knight'); x = 0; z = 12; face = Math.PI; r = 0.6; st = 'move'; t = 0;
  hp = 100; maxHp = 100; speed = 7.0; dmgMul = 1; crit = 0.05; reach = 1; cdMul = 1; leech = 0; dashCut = 0; spinMul = 1; parryStun = 1.6; parryVuln = 1.4; echo = 0; ultGain = 1; blockAll = 0.2; arc = 0;
  atk: Atk | null = null; step = 0; did = false; dur = 0; buf = ''; bufT = 0; comboT = 0; dodgeCd = 0; inv = 0; spinCd = 0; ult = 0; blockT = 0; dx = 0; dz = 1; dead = false; target: Enemy | null = null; slow = 0; lungeLeft = 0;
  private blade: THREE.Mesh | null = null; private bBase = new THREE.Vector3(); private bTip = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private cut: Enemy[] = [];
  constructor(public g: Game) {
    this.actor.gear(['1H_Sword', 'Badge_Shield', 'Knight_Helmet', 'Knight_Cape'], ['1H_Sword_Offhand', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', '2H_Sword']);
    this.actor.bones.get('1H_Sword')?.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh && !this.blade) this.blade = m; });
    if (this.blade) { this.blade.geometry.computeBoundingBox(); const bb = this.blade.geometry.boundingBox!, s = bb.getSize(new THREE.Vector3()), ax = s.x > s.y && s.x > s.z ? 'x' : s.y > s.z ? 'y' : 'z'; const c = bb.getCenter(new THREE.Vector3()); this.bBase.copy(c); this.bTip.copy(c); const far = Math.abs(bb.max[ax]) > Math.abs(bb.min[ax]) ? bb.max[ax] : bb.min[ax]; this.bTip[ax] = far; this.bBase[ax] = far * 0.25; }
    g.world.scene.add(this.actor.root); this.actor.play('Idle');
  }
  reset() { Object.assign(this, { x: 0, z: 12, face: Math.PI, st: 'move', t: 0, hp: 100, maxHp: 100, speed: 7.0, dmgMul: 1, crit: 0.05, reach: 1, cdMul: 1, leech: 0, dashCut: 0, spinMul: 1, parryStun: 1.6, parryVuln: 1.4, echo: 0, ultGain: 1, blockAll: 0.2, arc: 0, atk: null, step: 0, buf: '', dodgeCd: 0, inv: 0, spinCd: 0, ult: 0, dead: false, slow: 0 }); this.actor.root.visible = true; this.actor.play('Idle', { restart: true }); }
  get invuln() { return this.inv > 0 || this.dead || this.st === 'cast'; }
  get blocking() { return this.st === 'block'; }
  private set(st: string) { this.st = st; this.t = 0; }
  private start(a: Atk) {
    const g = this.g; this.atk = a; this.did = false; this.set('atk'); this.buf = '';
    const tg = g.softTarget(a.full ? 0 : a.reach * this.reach + a.lunge + 2.5);
    if (tg && !a.full) { this.face = Math.atan2(tg.x - this.x, tg.z - this.z); const d = Math.hypot(tg.x - this.x, tg.z - this.z) - tg.r - this.r; this.lungeLeft = Math.max(0, Math.min(a.lunge + 2.2, d - 0.5)); }
    else { if (!a.full) this.face = Math.hypot(this.dx, this.dz) > 0.1 && g.ctlMoving ? Math.atan2(this.dx, this.dz) : g.world.yaw + Math.PI; this.lungeLeft = a.lunge * 0.6; }
    this.dur = this.actor.play(a.clip, { loop: false, restart: true, speed: a.speed, fade: 0.06 });
    g.audio.play(a.heavy ? 'slash3' : 'slash');
  }
  private resolve(a: Atk, mul = 1) {
    const g = this.g, reach = a.reach * this.reach; let hits = 0, kills = 0; const fx = Math.sin(this.face), fz = Math.cos(this.face);
    for (const e of g.enemies) {
      if (!e.active) continue; const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d - e.r > reach) continue;
      if (!a.full && d > e.r + 0.7) { let da = Math.atan2(dx, dz) - this.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > a.arc / 2 + Math.min(0.4, e.r / d)) continue; }
      const crit = Math.random() < this.crit, dmg = a.dmg * this.dmgMul * mul * (a === SPIN ? this.spinMul : 1) * (crit ? 2 : 1) * (0.94 + Math.random() * 0.12);
      const res = e.takeHit(dmg, this.x, this.z, { heavy: a.heavy, knock: a.knock, crit });
      if (res === 'miss') continue; hits++;
      if (res !== 'block') { g.fx.hit(e.x - dx / (d || 1) * e.r * 0.6, 1.6 * e.sc, e.z - dz / (d || 1) * e.r * 0.6, !!a.heavy || a === LIGHT[2]); this.ult = Math.min(ULT_NEED, this.ult + 3 * this.ultGain); }
      if (res === 'kill') kills++;
      if (this.arc && a === LIGHT[2] && res !== 'block') g.chain(e, dmg * 0.5, this.arc);
    }
    if (hits) { const big = a.heavy || a === LIGHT[2]; g.hitstop(big ? 0.11 : 0.055); g.world.addShake(big ? 0.45 : 0.2); g.audio.play('hit', big ? 1.1 : 0.8); if (kills && big) g.slowmo(0.25); }
    else if (a.heavy && !a.full) { g.fx.dust(this.x + fx * 2.4, this.z + fz * 2.4, 10); g.world.addShake(0.15); }
    if (a.heavy && !a.full) g.fx.ring(this.x + fx * 2.4, this.z + fz * 2.4, 0.4, 2.6, 0.3, 0xffd9a0);
    if (a.full) g.fx.ring(this.x, this.z, 1, reach, 0.3, 0xffd9a0);
    return hits;
  }

  update(dt: number, c: Ctl) {
    const g = this.g, a = this.actor;
    this.t += dt; this.inv -= dt; this.dodgeCd -= dt; this.spinCd -= dt; this.comboT -= dt; this.bufT -= dt; this.slow -= dt;
    if (this.dead) { a.update(dt); return; }
    if (c.light) { this.buf = 'light'; this.bufT = 0.32; } if (c.heavy) { this.buf = 'heavy'; this.bufT = 0.32; } if (c.spin) { this.buf = 'spin'; this.bufT = 0.3; }
    if (this.bufT <= 0) this.buf = '';
    if (this.comboT <= 0 && this.st !== 'atk') this.step = 0;
    const ml = Math.hypot(c.mx, c.mz); if (ml > 0.1) { this.dx = c.mx / ml; this.dz = c.mz / ml; }
    const canAct = this.st === 'move' || this.st === 'block' || (this.st === 'atk' && this.did && this.t >= this.dur * this.atk!.end * 0.75);
    // dodge roll: cancels almost anything, brief invulnerability
    if (c.dodge && this.dodgeCd <= 0 && (canAct || (this.st === 'atk' && this.did) || this.st === 'hit' && this.t > 0.15)) {
      this.set('dodge'); this.dodgeCd = 0.75 * this.cdMul; this.inv = 0.42; this.cut.length = 0;
      if (ml > 0.1) { this.face = Math.atan2(this.dx, this.dz); a.play('Dodge_Forward', { loop: false, restart: true, speed: 1.5, fade: 0.05 }); this.lungeLeft = 1; }
      else { a.play('Dodge_Backward', { loop: false, restart: true, speed: 1.5, fade: 0.05 }); this.lungeLeft = -1; }
      g.audio.play('dash'); g.fx.dust(this.x, this.z, 6);
    } else if (c.ult && this.ult >= ULT_NEED && canAct) { this.ult = 0; this.set('cast'); a.play('Spellcast_Raise', { loop: false, restart: true, speed: 0.9 }); g.castUlt(); }
    else if (this.buf && canAct) {
      if (this.buf === 'spin') { if (this.spinCd <= 0) { this.spinCd = 6 * this.cdMul; this.start(SPIN); } else this.buf = ''; }
      else if (this.buf === 'heavy') this.start(HEAVY);
      else { this.start(LIGHT[this.step]); this.step = (this.step + 1) % 3; }
    }
    switch (this.st) {
      case 'move': case 'block': {
        const want = c.block; if (want && this.st === 'move') { this.set('block'); this.blockT = 0; g.audio.play('ui', 0.5); } else if (!want && this.st === 'block') this.set('move');
        this.blockT += dt; const blk = this.st === 'block', sp = this.speed * (blk ? 0.45 : 1) * (this.slow > 0 ? 0.6 : 1);
        if (ml > 0.1) { this.x += this.dx * sp * dt * Math.min(1, ml); this.z += this.dz * sp * dt * Math.min(1, ml); }
        if (blk) { const tg = g.softTarget(12); this.face = lerpA(this.face, tg ? Math.atan2(tg.x - this.x, tg.z - this.z) : g.world.yaw + Math.PI, dt * 14); a.play('Blocking', { fade: 0.08 }); }
        else if (ml > 0.1) { this.face = lerpA(this.face, Math.atan2(this.dx, this.dz), dt * 14); a.play('Running_A', { speed: sp / 5.6, fade: 0.1 }); }
        else a.play('Idle', { fade: 0.15 });
        break;
      }
      case 'atk': {
        const at = this.atk!, hitT = this.dur * at.hit;
        if (this.t < hitT && this.lungeLeft > 0) { const s = Math.min(this.lungeLeft, (at.lunge + 2.2) / hitT * dt * 1.4); this.x += Math.sin(this.face) * s; this.z += Math.cos(this.face) * s; this.lungeLeft -= s; }
        if (!this.did && this.t >= hitT) { this.did = true; this.resolve(at); if (!at.full && Math.random() < this.echo) setTimeout(() => { if (!this.dead) { this.resolve(at, 0.6); } }, 110); }
        if (this.t >= this.dur * 0.98) { this.set('move'); this.comboT = 0.55; this.atk = null; }
        break;
      }
      case 'dodge': {
        const k = this.t / 0.42, s = 15 * (1 - k * 0.6) * dt * Math.sign(this.lungeLeft);
        this.x += Math.sin(this.face) * s; this.z += Math.cos(this.face) * s;
        if (this.dashCut) for (const e of g.enemies) if (e.active && !this.cut.includes(e) && Math.hypot(e.x - this.x, e.z - this.z) < e.r + 1.2) { this.cut.push(e); e.takeHit(this.dashCut * this.dmgMul, this.x, this.z, { knock: 2 }); g.fx.hit(e.x, 1.5, e.z, false); }
        if (this.t >= 0.42) this.set('move');
        break;
      }
      case 'hit': if (this.t > 0.34) this.set('move'); break;
      case 'cast': if (this.t > 1.25) this.set('move'); break;
    }
    // don't run through enemies
    if (this.st !== 'dodge') for (const e of g.enemies) { if (!e.active || e.st === 'gone' || e.st === 'leap') continue; const dx = this.x - e.x, dz = this.z - e.z, d = Math.hypot(dx, dz), min = e.r + this.r; if (d < min && d > 0.01) { this.x += dx / d * (min - d) * 0.6; this.z += dz / d * (min - d) * 0.6; } }
    g.clamp(this, this.r);
    a.root.position.set(this.x, 0, this.z); a.root.rotation.y = this.face; a.update(dt);
    // blade trail while a swing is live
    if (this.blade) { this.blade.updateWorldMatrix(true, false); this.a.copy(this.bBase).applyMatrix4(this.blade.matrixWorld); this.b.copy(this.bTip).applyMatrix4(this.blade.matrixWorld); const at = this.atk; g.fx.trail.update(this.a, this.b, this.st === 'atk' && !!at && this.t > this.dur * at.hit * 0.45 && this.t < this.dur * Math.min(0.95, at.hit + 0.25)); g.fx.trail.color.set(at?.heavy ? 0xffa040 : 0xfff0c0); }
  }
  /** called by the game when something lands on the player */
  onHit(hard: boolean) { if (hard) { this.set('hit'); this.atk = null; this.actor.play(Math.random() < 0.5 ? 'Hit_A' : 'Hit_B', { loop: false, restart: true, fade: 0.04, speed: 1.3 }); } this.actor.flash(1); }
  onBlock() { this.actor.play('Block_Hit', { loop: false, restart: true, fade: 0.04 }); setTimeout(() => { if (this.st === 'block') this.actor.play('Blocking', { fade: 0.1 }); }, 260); }
  die() { this.dead = true; this.set('dead'); this.actor.play('Death_A', { loop: false, restart: true }); }
  cheer() { this.set('cast'); this.t = -5; this.actor.play('Cheer', { restart: true }); }
}
