import * as THREE from 'three';
import { P } from '../palette';
import * as M from '../render/models';
import { ARENA_R } from '../render/env';
import { DK } from './fx';
import type { Game } from './game';
import type { Input } from './input';

const lerpA = (a: number, b: number, k: number) => { let d = (b - a) % 6.2831853; if (d > Math.PI) d -= 6.2831853; if (d < -Math.PI) d += 6.2831853; return a + d * k; };
export const ULT_NEED = 60;

export class Player {
  x = 0; z = 6; r = 0.5; face = Math.PI; hp = 100; maxHp = 100; speed = 7.4;
  dmgMul = 1; reach = 1; cdMul = 1; crit = 0.05; regen = 0; magnet = 1; xpMul = 1; echo = 0; waveLvl = 1; drumLvl = 1; dashMax = 1; dashRate = 1; dashDmg = 0.8;
  atkT = -1; atkDur = 0.26; combo = 0; comboT = 0; atkCd = 0; atkHit = false; atkDir = 0; echoT = -1; echoCombo = 0;
  dashT = 0; dashX = 0; dashZ = 1; dashN = 1; dashRe = 0; inv = 0; waveCd = 0; drumCd = 0; ult = 0; slowT = 0; squash = 0; dead = false; deadT = 0;
  atkBuf = 0; vx = 0; vz = 0; runPh = 0; moving = 0; flash = 0; spin = 0;
  rig = M.ronin(); scarf: THREE.Mesh; scarfLine: THREE.Mesh; private sp: THREE.Vector3[] = [];
  constructor(public g: Game) {
    const mk = (c: number) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 2 * 3), 3)); const idx: number[] = []; for (let k = 0; k < 8; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); geo.setIndex(idx); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.frustumCulled = false; return m; };
    this.scarfLine = mk(P.sumi); this.scarf = mk(P.vermilion);
    for (let i = 0; i < 9; i++) this.sp.push(new THREE.Vector3(this.x, 1.7, this.z + i * 0.2));
  }
  reset() {
    Object.assign(this, { x: 0, z: 6, hp: 100, maxHp: 100, speed: 7.4, dmgMul: 1, reach: 1, cdMul: 1, crit: 0.05, regen: 0, magnet: 1, xpMul: 1, echo: 0, waveLvl: 1, drumLvl: 1, dashMax: 1, dashRate: 1, dashDmg: 0.8, atkT: -1, atkCd: 0, combo: 0, dashT: 0, dashN: 1, dashRe: 0, inv: 0, waveCd: 0, drumCd: 0, ult: 0, slowT: 0, dead: false, deadT: 0, echoT: -1, squash: 0, flash: 0 });
    this.rig.root.visible = true;
  }
  get invuln() { return this.inv > 0 || this.dashT > 0 || this.g.ultT > 0; }

  update(dt: number, inp: Input | null, bot: { mx: number; mz: number; ax: number; az: number; atk: boolean; dash: boolean; wave: boolean; drum: boolean; ult: boolean } | null) {
    const g = this.g;
    if (this.dead) { this.deadT += dt; return; }
    let mx = 0, mz = 0, atk = false, dash = false, wave = false, drum = false, ult = false, ax = this.x, az = this.z - 1;
    if (bot) { ({ mx, mz, atk, dash, wave, drum, ult, ax, az } = bot); }
    else if (inp) {
      const k = inp.keys;
      mx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      mz = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
      if (inp.lmbHit) this.atkBuf = 0.3; atk = inp.lmb || this.atkBuf > 0; dash = inp.pressed.has('Space') || inp.pressed.has('ShiftLeft'); wave = inp.rmbHit || inp.pressed.has('KeyE'); drum = inp.pressed.has('KeyQ'); ult = inp.pressed.has('KeyR') || inp.pressed.has('KeyF');
      const w = inp.aim(g.stage.camera); ax = w.x; az = w.z;
    }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    this.face = lerpA(this.face, Math.atan2(ax - this.x, az - this.z), Math.min(1, dt * 22));
    const fx = Math.sin(this.face), fz = Math.cos(this.face);
    this.inv -= dt; this.atkCd -= dt; this.waveCd -= dt; this.drumCd -= dt; this.slowT -= dt; this.comboT -= dt; this.flash = Math.max(0, this.flash - dt * 5); this.squash = Math.max(0, this.squash - dt * 3);
    if (this.comboT <= 0) this.combo = 0;
    if (this.regen) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
    if (this.dashN < this.dashMax) { this.dashRe += dt * this.dashRate / this.cdMul; if (this.dashRe >= 1.5) { this.dashRe = 0; this.dashN++; } }

    // dash: i-frames, and it cuts whatever it passes through
    if (dash && this.dashN > 0 && this.dashT <= 0) {
      this.dashN--; this.dashT = 0.17; this.dashX = ml > 0.1 ? mx : fx; this.dashZ = ml > 0.1 ? mz : fz; this.inv = 0.3;
      g.audio.play('dash'); g.fx.stains.stamp(this.x + this.dashX * 3.2, this.z + this.dashZ * 3.2, 3.6, 0.5, -Math.atan2(this.dashZ, this.dashX), P.sumi, 0.5, DK.streak);
    }
    let sp = this.speed * (this.slowT > 0 ? 0.6 : 1) * (this.atkT >= 0 ? 0.6 : 1);
    if (this.dashT > 0) {
      this.dashT -= dt; this.x += this.dashX * 38 * dt; this.z += this.dashZ * 38 * dt;
      for (const e of g.horde.list) if (e.active && g.time - e.lastHit[1] > 0.4 && Math.hypot(e.x - this.x, e.z - this.z) < e.r + 1.3) { e.lastHit[1] = g.time; g.strike(e, 22 * this.dashDmg, 4); }
      if (Math.random() < 0.6) g.fx.burst(this.x, 0.6, this.z, 1, 0, 2, 0.1, false);
    } else {
      this.vx += (mx * sp - this.vx) * Math.min(1, dt * 16); this.vz += (mz * sp - this.vz) * Math.min(1, dt * 16);
      this.x += this.vx * dt; this.z += this.vz * dt;
    }
    this.moving = Math.hypot(this.vx, this.vz) / this.speed;
    const lim = ARENA_R - 1.2, d = Math.hypot(this.x, this.z); if (d > lim) { this.x *= lim / d; this.z *= lim / d; }

    // katana: two sweeps then a full spin (a click during a swing is remembered for the next one)
    this.atkBuf -= dt;
    if (atk && this.atkT < 0 && this.atkCd <= 0) { this.startSlash(this.combo, false); this.atkBuf = 0; }
    if (this.echoT > 0) { this.echoT -= dt; if (this.echoT <= 0) this.doSlashHit(this.echoCombo, 0.6, true); }
    if (this.atkT >= 0) {
      this.atkT += dt;
      if (!this.atkHit && this.atkT >= 0.06) { this.atkHit = true; this.doSlashHit(this.combo, 1, false); if (Math.random() < this.echo) { this.echoT = 0.13; this.echoCombo = this.combo; } }
      if (this.atkT >= this.atkDur) { this.atkT = -1; this.combo = (this.combo + 1) % 3; this.comboT = 0.75; }
    }
    if (wave && this.waveCd <= 0) { this.waveCd = Math.max(2.5, (7.5 - this.waveLvl * 0.7) * this.cdMul); g.castWave(this.x + fx * 1.5, this.z + fz * 1.5, fx, fz, 4.2 + this.waveLvl * 0.7, 55 * (1 + (this.waveLvl - 1) * 0.35) * this.dmgMul); }
    if (drum && this.drumCd <= 0) { this.drumCd = Math.max(4, 11 * this.cdMul); g.castDrum(this.x, this.z, 5.5 + this.drumLvl * 0.8, 48 * (1 + (this.drumLvl - 1) * 0.35) * this.dmgMul, 0.8 + this.drumLvl * 0.3); this.squash = 0.6; }
    if (ult && this.ult >= ULT_NEED && g.ultT <= 0) { this.ult = 0; g.castUlt(); }
  }
  private startSlash(combo: number, _echo: boolean) {
    this.atkT = 0; this.atkHit = false; this.atkDur = combo === 2 ? 0.36 : 0.24; this.atkCd = this.atkDur * 0.92; this.atkDir = this.face;
    this.g.audio.play(combo === 2 ? 'slash3' : 'slash');
    // little lunge
    this.vx += Math.sin(this.face) * 5; this.vz += Math.cos(this.face) * 5;
  }
  private doSlashHit(combo: number, mul: number, echo: boolean) {
    const g = this.g, full = combo === 2, range = (full ? 3.9 : 3.5) * (0.6 + 0.4 * this.reach) * (echo ? 1.15 : 1), half = full ? Math.PI : Math.min(2.6, 1.25 * (0.7 + 0.3 * this.reach));
    const dir = this.atkDir, sweep = combo === 1 ? -1 : 1;
    g.fx.arc(this.x, echo ? 1.5 : 1.15, this.z, dir, range, half, sweep, echo ? P.gold : full ? P.vermilion : P.prussian, echo ? P.white : full ? P.pink : P.prussianPale, full ? 0.3 : 0.2);
    let hits = 0; const dmg = 22 * this.dmgMul * mul * (full ? 1.5 : 1);
    for (const e of g.horde.list) {
      if (!e.active) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d - e.r > range) continue;
      if (!full && d > e.r + 0.9) { let da = Math.atan2(dx, dz) - dir; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > half + Math.min(0.5, e.r / d)) continue; }
      g.strike(e, dmg, full ? 13 : 7); hits++;
    }
    if (hits) { g.hitstop(full ? 0.07 : 0.035); g.stage.addShake(full ? 0.3 : 0.14 + Math.min(0.2, hits * 0.02)); g.audio.play('hit', 0.7 + Math.min(0.5, hits * 0.08)); }
  }

  pose(time: number, dt: number) {
    const R = this.rig, g = this.g;
    R.root.position.set(this.x, 0, this.z);
    const run = Math.min(1, this.moving);
    this.runPh += dt * (6 + run * 9) * (run > 0.05 ? 1 : 0);
    const s = Math.sin(this.runPh), c = Math.cos(this.runPh);
    let yaw = this.face, torsoY = 0, armX = -0.55 + s * 0.12 * run, armZ = 0.12, lean = run * 0.2, hipsY = 0.92 + Math.abs(c) * 0.06 * run + Math.sin(time * 2) * 0.012;
    let armLX = -s * 0.7 * run, bladeTwist = 0;
    if (this.atkT >= 0) {
      const k = Math.min(1, this.atkT / this.atkDur), e = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3);
      yaw = this.atkDir;
      if (this.combo === 0) { torsoY = 1.25 - 2.5 * e; armX = -1.5; armZ = 0.1; bladeTwist = 1.57; }
      else if (this.combo === 1) { torsoY = -1.25 + 2.5 * e; armX = -1.5; armZ = 0.1; bladeTwist = 1.57; }
      else { yaw = this.atkDir + e * Math.PI * 2; armX = -1.5; armZ = 0.5; bladeTwist = 1.57; lean = 0.15; }
      armLX = 0.6;
    }
    if (this.dashT > 0) { lean = 0.75; armX = 0.9; armLX = 0.9; yaw = Math.atan2(this.dashX, this.dashZ); }
    if (this.dead) { const k = Math.min(1, this.deadT / 0.5); lean = -1.45 * k; hipsY = 0.92 - 0.6 * k; armX = -2.6; }
    const sq = this.squash;
    R.root.rotation.y = yaw;
    R.root.scale.set(1.25 * (1 + sq * 0.5), 1.25 * (1 - sq * 0.72), 1.25 * (1 + sq * 0.5));
    R.hips.position.y = hipsY; R.hips.rotation.x = lean;
    R.torso.rotation.y = torsoY; R.torso.rotation.x = this.atkT >= 0 ? 0.12 : 0;
    R.head.rotation.y = -torsoY * 0.6; R.head.rotation.x = -lean * 0.5;
    R.armR.rotation.set(armX, 0, armZ); R.armL.rotation.set(armLX, 0, -0.12);
    R.blade.rotation.y = bladeTwist;
    R.footL.position.set(-0.17, Math.max(0, c) * 0.2 * run, s * 0.36 * run); R.footR.position.set(0.17, Math.max(0, -c) * 0.2 * run, -s * 0.36 * run);
    R.footL.rotation.x = -Math.max(0, c) * 0.5 * run; R.footR.rotation.x = -Math.max(0, -c) * 0.5 * run;
    const blink = this.inv > 0 && this.dashT <= 0 && !this.dead ? (Math.floor(time * 24) % 2) : 0;
    const fl = Math.max(this.flash, blink * 0.5);
    for (const m of R.meshes) { ((m.material as THREE.ShaderMaterial).uniforms.uFx.value as THREE.Vector4).x = fl; (((m.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uFx.value as THREE.Vector4).x = this.flash; }
    // scarf: a chain dragged behind the neck
    const P0 = this.sp[0]; P0.set(this.x - Math.sin(yaw) * 0.22, (hipsY + 0.82) * 1.25 * (1 - sq * 0.72), this.z - Math.cos(yaw) * 0.22);
    for (let i = 1; i < this.sp.length; i++) {
      const p = this.sp[i], q = this.sp[i - 1];
      p.y += (-0.9 + Math.sin(time * 9 + i * 1.3) * 0.5) * dt; p.x += Math.sin(time * 3 + i) * 0.25 * dt; p.z += 0.5 * dt;
      const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d = Math.hypot(dx, dy, dz) || 1e-3, L = 0.22;
      p.x = q.x + dx / d * L; p.y = Math.max(0.25, q.y + dy / d * L); p.z = q.z + dz / d * L;
    }
    for (const [mesh, w, yo] of [[this.scarf, 0.11, 0], [this.scarfLine, 0.17, -0.03]] as const) {
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < 9; i++) {
        const p = this.sp[i], a = this.sp[Math.max(0, i - 1)], b = this.sp[Math.min(8, i + 1)];
        let nx = -(b.z - a.z), nz = b.x - a.x; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        const ww = w * (i === 8 ? 0.4 : 1) + (w > 0.15 && i === 8 ? 0.05 : 0);
        pos.setXYZ(i * 2, p.x - nx * ww, p.y + yo, p.z - nz * ww); pos.setXYZ(i * 2 + 1, p.x + nx * ww, p.y + yo, p.z + nz * ww);
      }
      pos.needsUpdate = true;
    }
    g.fx.shadows.push(this.x, this.z, 0.7, 0.7, 0, P.sumi, 0.24, DK.disc);
  }
}
