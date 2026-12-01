import type { Game } from './game';
export interface Upgrade { id: string; name: string; kanji: string; max: number; kind: 'weapon' | 'skill' | 'passive'; desc: (lvl: number) => string; apply: (g: Game, lvl: number) => void; }
const pct = (n: number) => Math.round(n * 100) + '%';
export const UPGRADES: Upgrade[] = [
  { id: 'katana', name: 'Whale Strength', kanji: '刀', max: 6, kind: 'passive', desc: () => 'Every attack hits 18% harder.', apply: g => { g.player.dmgMul += 0.18; } },
  { id: 'reach', name: 'Long Position', kanji: '長', max: 4, kind: 'passive', desc: () => 'Katana reach and arc grow by 14%.', apply: g => { g.player.reach += 0.14; } },
  { id: 'shuriken', name: 'Batch Transfer', kanji: '投', max: 5, kind: 'weapon', desc: l => l === 1 ? 'Auto-throw a shuriken at the nearest foe.' : '+1 shuriken per volley, +1 pierce.', apply: g => { g.w.shuriken++; } },
  { id: 'orbit', name: 'Liquidity Ring', kanji: '銭', max: 5, kind: 'weapon', desc: l => l === 1 ? 'Two mon coins orbit you, cutting what they touch.' : '+1 orbiting coin, more damage.', apply: g => { g.w.orbit++; } },
  { id: 'thunder', name: 'Raijin Oracle', kanji: '雷', max: 5, kind: 'weapon', desc: l => l === 1 ? 'Lightning strikes a random foe every few seconds.' : '+1 bolt per strike, bigger blast.', apply: g => { g.w.thunder++; } },
  { id: 'crane', name: 'Airdrop', kanji: '鶴', max: 5, kind: 'weapon', desc: l => l === 1 ? 'Paper cranes home in on enemies.' : '+1 crane, faster folding.', apply: g => { g.w.crane++; } },
  { id: 'wave', name: 'Great Wave', kanji: '波', max: 4, kind: 'skill', desc: () => 'Right-click wave: wider, +35% damage, shorter cooldown.', apply: g => { g.player.waveLvl++; } },
  { id: 'drum', name: 'Thunder Drum', kanji: '鼓', max: 4, kind: 'skill', desc: () => 'Q drum: bigger ring, +35% damage, longer stun.', apply: g => { g.player.drumLvl++; } },
  { id: 'dash', name: 'Flash Loan', kanji: '瞬', max: 3, kind: 'skill', desc: l => l === 1 ? 'A second dash charge. Dashing cuts harder.' : 'Dash recharges 20% faster and cuts harder.', apply: (g, l) => { if (l === 1) g.player.dashMax = 2; else g.player.dashRate *= 1.2; g.player.dashDmg += 0.4; } },
  { id: 'hp', name: 'Diamond Hands', kanji: '命', max: 6, kind: 'passive', desc: () => '+25 max health, and heal 30 now.', apply: g => { g.player.maxHp += 25; g.player.hp = Math.min(g.player.maxHp, g.player.hp + 30); } },
  { id: 'speed', name: 'Priority Fee', kanji: '速', max: 4, kind: 'passive', desc: () => 'Move 9% faster.', apply: g => { g.player.speed *= 1.09; } },
  { id: 'cd', name: 'Gas Optimizer', kanji: '省', max: 5, kind: 'passive', desc: () => 'All cooldowns 9% shorter.', apply: g => { g.player.cdMul *= 0.91; } },
  { id: 'crit', name: 'MEV Extraction', kanji: '会', max: 5, kind: 'passive', desc: l => `Critical hit chance ${pct(0.05 + l * 0.1)} (double damage).`, apply: g => { g.player.crit += 0.1; } },
  { id: 'regen', name: 'Staking Yield', kanji: '利', max: 4, kind: 'passive', desc: () => 'Regenerate 0.7 health every second.', apply: g => { g.player.regen += 0.7; } },
  { id: 'magnet', name: 'Fee Collector', kanji: '集', max: 3, kind: 'passive', desc: () => 'Coins fly to you from 45% farther. +10% XP.', apply: g => { g.player.magnet *= 1.45; g.player.xpMul += 0.1; } },
  { id: 'double', name: 'Double Spend', kanji: '双', max: 4, kind: 'passive', desc: l => `${pct(l * 0.2)} chance your slash echoes a second time.`, apply: g => { g.player.echo += 0.2; } },
];
