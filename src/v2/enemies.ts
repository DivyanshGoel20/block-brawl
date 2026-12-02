import type { Tx, Kind } from '../chain/chain';
import { fmtEth } from '../chain/chain';
import { Actor, CharName } from './assets';
import type { Game } from './game';

export type EKind = 'grunt' | 'archer' | 'shield' | 'warlock' | 'assassin' | 'summoner' | 'brute' | 'ghost' | 'whale' | 'account';
interface Melee { clip: string; speed: number; hit: number; reach: number; arc: number; dmg: number; aoe?: number; leap?: boolean; }
interface Def { name: string; model: CharName; hp: number; speed: number; scale: number; xp: number; ai: 'melee' | 'archer' | 'warlock' | 'assassin' | 'summoner' | 'ghost'; attacks: Melee[]; start: number; cd: number; armor?: boolean; show?: string[]; hide?: string[]; attach?: [string, 'handslotr' | 'handslotl', [number, number, number]][]; tint?: [number, number]; tip: string; }
const ADV_HIDE = ['1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug', 'Spellbook', 'Spellbook_open', '1H_Wand', '2H_Staff', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Throwable'];
export const DEFS: Record<EKind, Def> = {
  grunt: { name: 'Transfer', model: 'Skeleton_Minion', hp: 42, speed: 3.6, scale: 1, xp: 2, ai: 'melee', start: 2.7, cd: 1.6, attach: [['Skeleton_Blade', 'handslotr', [0, 0, 0]]], attacks: [{ clip: '1H_Melee_Attack_Slice_Diagonal', speed: 1.0, hit: 0.5, reach: 2.9, arc: 1.3, dmg: 9 }], tip: 'A plain ETH transfer. Swings a blade.' },
  archer: { name: 'Token Transfer', model: 'Skeleton_Rogue', hp: 30, speed: 3.2, scale: 1, xp: 3, ai: 'archer', start: 16, cd: 2.6, attach: [['Skeleton_Crossbow', 'handslotr', [0, 0, 0]]], attacks: [], tip: 'Sends tokens from range. Dodge or block the bolt, then close in.' },
  shield: { name: 'Contract Call', model: 'Skeleton_Warrior', hp: 70, speed: 2.9, scale: 1.05, xp: 4, ai: 'melee', start: 2.8, cd: 2.0, attach: [['Skeleton_Blade', 'handslotr', [0, 0, 0]], ['Skeleton_Shield_Large_A', 'handslotl', [0, 0, 0]]], attacks: [{ clip: '1H_Melee_Attack_Chop', speed: 1.0, hit: 0.55, reach: 3.0, arc: 1.1, dmg: 12 }], tip: 'Guards the front. Break it with a heavy attack, or hit it from behind.' },
  warlock: { name: 'Approval', model: 'Skeleton_Mage', hp: 34, speed: 3.0, scale: 1, xp: 4, ai: 'warlock', start: 16, cd: 4.2, attach: [['Skeleton_Staff', 'handslotr', [0, 0, 0]]], attacks: [], tip: 'Approves a curse under your feet. Move out before it erupts.' },
  assassin: { name: 'Swap', model: 'Rogue_Hooded', hp: 38, speed: 5.6, scale: 1, xp: 4, ai: 'assassin', start: 9, cd: 3.4, show: ['Knife', 'Knife_Offhand'], hide: ADV_HIDE, attacks: [{ clip: 'Dualwield_Melee_Attack_Stab', speed: 1.25, hit: 0.42, reach: 2.9, arc: 1.4, dmg: 13 }], tip: 'Swaps places to get behind you. Turn and block, or roll away.' },
  summoner: { name: 'Mint', model: 'Mage', hp: 46, speed: 3.0, scale: 1, xp: 5, ai: 'summoner', start: 30, cd: 5.5, show: ['2H_Staff'], hide: ADV_HIDE, attacks: [], tip: 'Mints fresh skeletons until you stop it. Kill it first.' },
  brute: { name: 'Contract Deploy', model: 'Barbarian', hp: 210, speed: 2.5, scale: 1.45, xp: 9, ai: 'melee', start: 3.6, cd: 2.4, armor: true, show: ['2H_Axe'], hide: ADV_HIDE, attacks: [{ clip: '2H_Melee_Attack_Chop', speed: 0.8, hit: 0.62, reach: 3.2, arc: 6.3, dmg: 22, aoe: 3.3 }, { clip: '2H_Melee_Attack_Spin', speed: 0.85, hit: 0.5, reach: 0, arc: 6.3, dmg: 18, aoe: 4.0 }], tip: 'Heavy and unstoppable. Its slams can\'t be blocked. Roll out of the circle.' },
  ghost: { name: 'Failed Tx', model: 'Skeleton_Minion', hp: 10, speed: 6.6, scale: 0.9, xp: 2, ai: 'ghost', start: 2.4, cd: 0, tint: [0x3fd0ff, 0.9], attacks: [], tip: 'A reverted transaction. Runs at you and blows up. One hit ends it.' },
  whale: { name: 'Whale', model: 'Skeleton_Warrior', hp: 900, speed: 3.1, scale: 2.2, xp: 40, ai: 'melee', start: 5.2, cd: 1.5, armor: true, tint: [0xffb030, 0.25], attach: [['Skeleton_Axe', 'handslotr', [0, 0, 0]], ['Skeleton_Shield_Large_A', 'handslotl', [0, 0, 0]]], attacks: [{ clip: '1H_Melee_Attack_Slice_Horizontal', speed: 0.85, hit: 0.5, reach: 5.6, arc: 2.2, dmg: 20 }, { clip: '1H_Melee_Attack_Chop', speed: 0.8, hit: 0.55, reach: 5.2, arc: 6.3, dmg: 24, aoe: 4.2 }, { clip: '1H_Melee_Attack_Jump_Chop', speed: 0.8, hit: 0.6, reach: 0, arc: 6.3, dmg: 28, aoe: 4.8, leap: true }], tip: 'The fattest transaction in the block.' },
  account: { name: 'The Wallet', model: 'Barbarian', hp: 1400, speed: 3.3, scale: 2.4, xp: 80, ai: 'melee', start: 5.6, cd: 1.3, armor: true, tint: [0x9a4dff, 0.3], show: ['2H_Axe'], hide: ADV_HIDE, attacks: [{ clip: '2H_Melee_Attack_Slice', speed: 0.85, hit: 0.5, reach: 6.0, arc: 2.4, dmg: 22 }, { clip: '2H_Melee_Attack_Chop', speed: 0.8, hit: 0.6, reach: 5.4, arc: 6.3, dmg: 26, aoe: 4.6 }, { clip: '2H_Melee_Attack_Spin', speed: 0.8, hit: 0.5, reach: 0, arc: 6.3, dmg: 22, aoe: 6.0 }], tip: 'The wallet itself.' },
};
export const KIND_MAP: Record<Kind, EKind> = { transfer: 'grunt', token: 'archer', call: 'shield', approve: 'warlock', swap: 'assassin', mev: 'assassin', mint: 'summoner', deploy: 'brute', blob: 'brute', failed: 'ghost' };
const lerpA = (a: number, b: number, k: number) => { let d = (b - a) % 6.2831853; if (d > Math.PI) d -= 6.2831853; if (d < -Math.PI) d += 6.2831853; return a + d * Math.min(1, k); };

export class Enemy {
  actor: Actor; def: Def; x = 0; z = 0; y = 0; face = 0; hp = 1; maxHp = 1; r = 0.6; sc = 1; st = 'spawn'; t = 0; cd = 1; stun = 0; kx = 0; kz = 0; tok = 0; atk: Melee | null = null; did = false; n = 0;
  ax = 0; az = 0; bx = 0; bz = 0; guardDown = 0; side = Math.random() < 0.5 ? 1 : -1; boss = false; mini = false; el: HTMLElement | null = null; elHp: HTMLElement | null = null; dmg = 1; xp = 1; phase = 0; dead = false; mev = false; casts = 0; vuln = 1;
  constructor(public g: Game, public kind: EKind, public tx: Tx, x: number, z: number, mini = false) {
    const d = this.def = DEFS[kind]; this.actor = new Actor(d.model); this.x = x; this.z = z; this.mini = mini;
    if (d.hide) this.actor.gear(d.show ?? [], d.hide); for (const [p, b, r] of d.attach ?? []) this.actor.attach(p, b, r);
    if (d.tint) this.actor.setTint(d.tint[0], d.tint[1]);
    if (kind === 'ghost') { this.actor.mat.transparent = true; this.actor.mat.opacity = 0.7; }
    const v = Math.max(0, tx.valueEth);
    this.boss = kind === 'whale' || kind === 'account'; this.mev = tx.kind === 'mev';
    this.sc = d.scale * (mini ? 0.72 : this.boss ? 1 : Math.min(1.35, 1 + 0.1 * Math.log10(1 + v * 10))) * (tx.kind === 'blob' ? 1.15 : 1);
    const vf = 1 + 0.4 * Math.log10(1 + v * 100) + 0.15 * Math.max(0, Math.log10(Math.max(21000, tx.gas) / 21000));
    this.maxHp = this.hp = d.hp * vf * g.diff * (mini ? 0.35 : 1) * (tx.kind === 'blob' ? 1.4 : 1);
    this.dmg = (0.75 + 0.25 * g.diff) * (mini ? 0.6 : 1); this.xp = Math.max(1, Math.round(d.xp * (mini ? 0.3 : 1)));
    this.r = 0.62 * this.sc; this.actor.root.scale.setScalar(this.sc); this.cd = 0.5 + Math.random() * 1.5;
    this.face = Math.atan2(g.player.x - x, g.player.z - z);
    g.world.scene.add(this.actor.root); this.sync();
    const sp = this.actor.has('Spawn_Ground_Skeletons') && d.model.startsWith('Skeleton') ? 'Spawn_Ground_Skeletons' : null;
    if (sp) { this.t = -this.actor.play(sp, { loop: false, speed: 1.5, fade: 0 }); } else { this.actor.play('Idle', { fade: 0 }); this.t = -0.7; }
    g.fx.beam(x, z, this.boss ? 0xffb030 : kind === 'ghost' ? 0x3fd0ff : 0x5ee6d2, 0.7, this.r * 1.4, this.boss ? 40 : 14); g.fx.dust(x, z, 8);
    const label = kind === 'account' ? (g.block?.title ?? 'The Wallet') : mini ? 'Minted' : this.mev ? 'MEV Bot' : tx.kind === 'blob' ? 'Blob' : d.name;
    this.el = g.ui.tag(label, v > 0 && !mini ? fmtEth(v) + ' ETH' : '', this.boss); this.elHp = this.el.querySelector('i');
  }
  get alive() { return !this.dead; }
  get active() { return !this.dead && this.st !== 'spawn'; }
  sync() { this.actor.root.position.set(this.x, this.y, this.z); this.actor.root.rotation.y = this.face; }
  private free() { if (this.tok === 1) this.g.meleeTok--; else if (this.tok === 2) this.g.rangedTok--; this.tok = 0; }
  private set(st: string) { this.st = st; this.t = 0; }

  /** returns 'kill' | 'hit' | 'block' | 'miss' */
  takeHit(dmg: number, fromX: number, fromZ: number, o: { heavy?: boolean; knock?: number; crit?: boolean } = {}): string {
    if (this.dead || this.st === 'spawn' || this.st === 'gone') return 'miss';
    const g = this.g, dx = this.x - fromX, dz = this.z - fromZ, d = Math.hypot(dx, dz) || 1;
    const fromFront = Math.sin(this.face) * -dx / d + Math.cos(this.face) * -dz / d > 0.25;
    if (this.kind === 'shield' && this.guardDown <= 0 && this.stun <= 0 && fromFront && this.st !== 'atk' && this.st !== 'hit') {
      if (!o.heavy) { this.actor.play('Block_Hit', { loop: false, restart: true, fade: 0.05 }); this.set('guard'); this.kx += dx / d * 3; this.kz += dz / d * 3; g.fx.hit(this.x - dx / d * 0.8, 1.5 * this.sc, this.z - dz / d * 0.8, false, 0x9fd8ff); g.audio.play('block'); g.ui.hint('guard', 'Its shield stops light attacks — use a heavy attack (right-click) or get behind it'); return 'block'; }
      this.guardDown = 5; this.stun = 1.4; g.ui.pop('GUARD BREAK', this.x, 3 * this.sc, this.z, 'gold'); g.audio.play('parry');
    }
    dmg *= this.vuln * (this.stun > 0 ? 1.35 : 1); this.hp -= dmg; this.actor.flash(1); g.stats.dealt += dmg;
    const kn = (o.knock ?? 3) / (this.def.armor ? 4 : 1) / Math.sqrt(this.sc); this.kx += dx / d * kn; this.kz += dz / d * kn;
    g.ui.pop(String(Math.round(dmg)), this.x, 2.6 * this.sc, this.z, o.crit ? 'crit' : '');
    if (this.hp <= 0) { this.die(dx / d, dz / d); return 'kill'; }
    if ((!this.def.armor || o.heavy) && this.st !== 'leap') { this.free(); this.atk = null; this.set('hit'); this.actor.play(Math.random() < 0.5 ? 'Hit_A' : 'Hit_B', { loop: false, restart: true, fade: 0.05, speed: this.def.armor ? 1.6 : 1.1 }); this.casts += 0; }
    return 'hit';
  }
  parried(stun: number) { if (this.dead) return; this.free(); this.atk = null; this.stun = this.def.armor ? stun * 0.6 : stun; this.set('hit'); this.actor.play('Hit_B', { loop: false, restart: true, fade: 0.05, speed: 0.7 }); this.vuln = this.g.player.parryVuln; }
  die(nx = 0, nz = 0) {
    if (this.dead) return; const g = this.g; this.dead = true; this.free(); this.set('dead'); this.kx = nx * 9; this.kz = nz * 9;
    this.actor.play(this.def.model.startsWith('Skeleton') && Math.random() < 0.6 ? 'Death_C_Skeletons' : Math.random() < 0.5 ? 'Death_A' : 'Death_B', { loop: false, fade: 0.08 });
    this.el?.remove(); this.el = null; g.onKill(this);
  }

  update(dt: number) {
    const g = this.g, p = g.player, a = this.actor;
    this.t += dt; a.update(dt);
    if (this.dead) { this.x += this.kx * dt; this.z += this.kz * dt; const k = Math.exp(-dt * 6); this.kx *= k; this.kz *= k; if (this.t > 2.2) this.y -= dt * 1.2; g.clamp(this, this.r); this.sync(); return this.t < 3.6; }
    if (this.st === 'spawn') { if (this.t < 0 && this.t > -0.7 && this.def.hide) a.root.scale.setScalar(this.sc * Math.min(1, 1 + this.t / 0.7 + 0.25)); if (this.t >= 0) { a.root.scale.setScalar(this.sc); this.set('move'); } this.sync(); return true; }
    this.x += this.kx * dt; this.z += this.kz * dt; const kk = Math.exp(-dt * 8); this.kx *= kk; this.kz *= kk;
    this.cd -= dt; this.guardDown -= dt;
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1e-3, nx = dx / d, nz = dz / d, toP = Math.atan2(nx, nz);
    if (this.stun > 0) { this.stun -= dt; if (Math.random() < dt * 14) g.fx.sparks.emit(this.x, 2.7 * this.sc, this.z, 1, 0xffe27a, 1.5, 0.3, 0.4, 0, 1); if (this.stun <= 0) { this.vuln = 1; this.set('move'); } g.clamp(this, this.r); this.sync(); return true; }
    const sp = this.def.speed * (this.mini ? 1.15 : 1) * (this.mev ? 1.25 : 1);
    const go = (ux: number, uz: number, s: number, anim = 'Running_A', turn = 9) => { this.x += ux * s * dt; this.z += uz * s * dt; this.face = lerpA(this.face, Math.atan2(ux, uz), dt * turn); a.play(anim, { speed: anim.startsWith('Walk') ? 1.1 : Math.max(0.8, s / 4.6) }); };
    const circle = (rad: number, s: number) => { const want = d > rad + 0.8 ? 1 : d < rad - 0.8 ? -1 : 0, tx2 = -nz * this.side, tz2 = nx * this.side; const ux = nx * want * 0.9 + tx2 * 0.55, uz = nz * want * 0.9 + tz2 * 0.55, l = Math.hypot(ux, uz) || 1; this.x += ux / l * s * dt; this.z += uz / l * s * dt; this.face = lerpA(this.face, toP, dt * 8); a.play(want < 0 ? 'Walking_Backwards' : 'Walking_A', { speed: 1.2 }); if (Math.random() < dt * 0.25) this.side *= -1; };

    if (this.st === 'hit' || this.st === 'guard') { if (this.t > (this.st === 'guard' ? 0.35 : this.def.armor ? 0.25 : 0.42)) this.set('move'); }
    else if (this.st === 'recover') { this.face = lerpA(this.face, toP, dt * 4); if (this.t > 0.45) this.set('move'); }
    else if (this.st === 'atk' || this.st === 'leap') this.strike(dt, d, nx, nz, toP);
    else switch (this.def.ai) {
      case 'melee': {
        if (this.boss && this.hp < this.maxHp * (0.66 - this.phase * 0.33) && this.phase < 2) { this.phase++; this.set('taunt'); a.play(a.has('Taunt') ? 'Taunt' : 'Cheer', { loop: false, restart: true }); g.audio.play('gong'); g.world.addShake(0.5); break; }
        if (this.st === 'taunt') { this.face = lerpA(this.face, toP, dt * 5); if (this.t > 1.1) { g.summon(this, 3); this.set('move'); this.cd = 0.6; } break; }
        if (d > this.def.start + this.r * 0.3) { if (g.meleeTok >= g.meleeMax && d < 6.5 && !this.boss) circle(5.2, sp * 0.55); else go(nx, nz, sp, this.def.model.startsWith('Skeleton') ? 'Running_A' : 'Running_B'); }
        else if (this.cd <= 0 && (g.meleeTok < g.meleeMax || this.boss)) this.begin(this.def.attacks[this.n++ % this.def.attacks.length], toP, d);
        else circle(this.def.start - 0.3, sp * 0.45);
        break;
      }
      case 'archer': {
        if (this.st === 'aim') {
          this.face = lerpA(this.face, toP, dt * (this.t < 0.75 ? 10 : 1.5)); this.ax = Math.sin(this.face); this.az = Math.cos(this.face);
          g.fx.lane(this.x, this.z, this.ax, this.az, Math.min(d + 4, 26), 0.5, 0, 0xff5040, 0.25 + 0.5 * Math.min(1, this.t / 1.05));
          if (this.t > 1.05) { a.play('2H_Ranged_Shoot', { loop: false, restart: true, fade: 0.05 }); g.shoot(this.x + this.ax, this.z + this.az, this.ax, this.az, 9 * this.dmg); g.audio.play('arrow'); this.free(); this.set('recover'); this.cd = this.def.cd + Math.random(); }
        } else if (d < 6 && this.t > 0.3) go(-nx, -nz, sp, 'Running_A');
        else if (d > 17) go(nx, nz, sp);
        else if (this.cd <= 0 && g.rangedTok < 2) { g.rangedTok++; this.tok = 2; this.set('aim'); a.play('2H_Ranged_Aiming', { fade: 0.15 }); }
        else circle(12, sp * 0.5);
        break;
      }
      case 'warlock': {
        if (this.st === 'cast') { this.face = lerpA(this.face, toP, dt * 6); if (this.t > 1.0) { g.zone(p.x, p.z, 3.1, 1.15, 13 * this.dmg); g.audio.play('curse'); this.free(); this.set('recover'); this.cd = this.def.cd + Math.random() * 1.5; a.play('Spellcast_Shoot', { loop: false, restart: true }); } }
        else if (d < 6.5) go(-nx, -nz, sp); else if (d > 15) go(nx, nz, sp);
        else if (this.cd <= 0 && g.rangedTok < 2) { g.rangedTok++; this.tok = 2; this.set('cast'); a.play('Spellcasting', { fade: 0.12 }); }
        else circle(10.5, sp * 0.5);
        break;
      }
      case 'summoner': {
        if (this.st === 'cast') { if (Math.random() < dt * 20) g.fx.sparks.emit(this.x, 3 * this.sc, this.z, 1, 0xffd060, 2, 0.4, 0.5, -3, 1); if (this.t > 2.1) { g.summon(this, 2); this.casts++; this.set('recover'); this.cd = this.def.cd; } }
        else if (d < 8) go(-nx, -nz, sp); else if (d > 19) go(nx, nz, sp);
        else if (this.cd <= 0 && this.casts < 3 && g.enemies.length < 11) { this.set('cast'); a.play('Spellcast_Long', { fade: 0.12 }); g.audio.play('curse', 0.6); g.ui.hint('mint', 'The Mint is summoning — hit it to interrupt'); }
        else circle(13, sp * 0.5);
        break;
      }
      case 'assassin': {
        if (this.st === 'vanish') { if (this.t > 0.28) { a.root.visible = false; if (this.el) this.el.style.display = 'none'; this.set('gone'); g.fx.dust(this.x, this.z, 10, 0x8060c0); } }
        else if (this.st === 'gone') { if (this.t > 0.3) { const bx = p.x - Math.sin(p.face) * 2.6, bz = p.z - Math.cos(p.face) * 2.6; this.x = bx; this.z = bz; g.clamp(this, this.r); this.face = Math.atan2(p.x - this.x, p.z - this.z); a.root.visible = true; g.fx.dust(this.x, this.z, 12, 0x8060c0); g.fx.ring(this.x, this.z, 0.3, 2, 0.3, 0xb080ff); g.audio.play('blink'); this.set('appear'); a.play('Idle', { fade: 0 }); } }
        else if (this.st === 'appear') { this.face = lerpA(this.face, toP, dt * 12); if (this.t > (this.mev ? 0.28 : 0.42)) { if (g.meleeTok < g.meleeMax + 1) this.begin(this.def.attacks[0], toP, d); else this.set('move'); } }
        else if (this.st === 'retreat') { this.x -= nx * 9 * dt; this.z -= nz * 9 * dt; if (this.t > 0.45) this.set('move'); }
        else if (this.cd <= 0 && d < 13 && d > 3) { this.set('vanish'); a.play('Dodge_Backward', { loop: false, restart: true }); g.ui.hint('swap', 'The Swap is about to appear behind you — turn around, block or roll'); }
        else if (d < 3.2 && this.cd <= 0.6 && g.meleeTok < g.meleeMax) this.begin(this.def.attacks[0], toP, d);
        else circle(7.5, sp * 0.8);
        break;
      }
      case 'ghost': {
        if (this.st === 'fuse') { g.fx.warn(this.x, this.z, 2.8, this.t / 0.6, 0x3fd0ff); a.setTint(0xffffff, Math.floor(this.t * 14) % 2 ? 1 : 0.2); if (this.t > 0.6) { g.blast(this.x, this.z, 2.8, 14 * this.dmg, 0x3fd0ff); this.die(); } }
        else if (d < 2.3) { this.set('fuse'); a.play('Idle', {}); g.audio.play('fizz'); }
        else go(nx, nz, sp, 'Running_A', 12);
        break;
      }
    }
    // keep out of the player and other enemies
    if (this.st !== 'leap' && this.st !== 'gone') { const min = this.r + p.r; if (d < min && d > 0.01) { this.x -= nx * (min - d); this.z -= nz * (min - d); } }
    g.clamp(this, this.r); this.sync();
    return true;
  }
  private begin(m: Melee, toP: number, d: number) {
    const g = this.g; this.atk = m; this.did = false; this.set(m.leap ? 'leap' : 'atk'); if (!this.tok) { g.meleeTok++; this.tok = 1; }
    this.face = toP; const dur = this.actor.play(m.clip, { loop: false, restart: true, speed: m.speed, fade: 0.1 }); this.ax = dur;
    if (m.leap) { this.bx = this.x; this.bz = this.z; this.az = 0; const p = g.player; (this as any).lx = p.x; (this as any).lz = p.z; }
    g.audio.play('whoosh', this.boss ? 1 : 0.5);
  }
  private strike(dt: number, d: number, nx: number, nz: number, toP: number) {
    const g = this.g, m = this.atk!, p = g.player, hitT = this.ax * m.hit, k = Math.min(1, this.t / hitT);
    if (!this.did) {
      // wind-up: track the player early, then commit; glow red so the swing can be read
      if (k < 0.6) this.face = lerpA(this.face, toP, dt * 7);
      this.actor.setTint(0xff2a1a, 0.15 + k * 0.6);
      const fx = Math.sin(this.face), fz = Math.cos(this.face);
      if (m.leap) { const lx = (this as any).lx as number, lz = (this as any).lz as number; this.x = this.bx + (lx - this.bx) * k; this.z = this.bz + (lz - this.bz) * k; this.y = Math.sin(k * Math.PI) * 3.5; g.fx.warn(lx, lz, m.aoe!, k); }
      else if (m.aoe) g.fx.warn(this.x + fx * m.reach * 0.6, this.z + fz * m.reach * 0.6, m.aoe, k);
      else if (d > m.reach * 0.75) { this.x += fx * 3.5 * dt; this.z += fz * 3.5 * dt; }
      if (this.t >= hitT) {
        this.did = true; this.y = 0; const t = this.def.tint; this.actor.setTint(t ? t[0] : 0, t ? t[1] : 0);
        const cx = m.aoe ? this.x + (m.leap ? 0 : fx * m.reach * 0.6) : this.x, cz = m.aoe ? this.z + (m.leap ? 0 : fz * m.reach * 0.6) : this.z;
        if (m.aoe) { g.blast(cx, cz, m.aoe, m.dmg * this.dmg, 0xff7a40); }
        else { const dd = Math.hypot(p.x - this.x, p.z - this.z); let da = Math.atan2(p.x - this.x, p.z - this.z) - this.face; da = Math.atan2(Math.sin(da), Math.cos(da)); if (dd < m.reach + p.r && Math.abs(da) < m.arc / 2) g.hurt(m.dmg * this.dmg, this.x, this.z, this, false); }
      }
    } else if (this.t >= this.ax * 0.92) {
      this.free(); this.atk = null; this.cd = this.def.cd * (0.8 + Math.random() * 0.5);
      if (this.def.ai === 'assassin') { this.set('retreat'); this.actor.play('Dodge_Backward', { loop: false, restart: true }); } else this.set('recover');
    }
  }
  remove() { this.free(); this.el?.remove(); this.actor.dispose(); }
}
