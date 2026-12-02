import type { Game } from './game';
export interface Upgrade { id: string; name: string; sym: string; max: number; kind: 'offence' | 'defence' | 'skill'; desc: (lvl: number) => string; apply: (g: Game, lvl: number) => void; }
const pct = (n: number) => Math.round(n * 100) + '%';
export const UPGRADES: Upgrade[] = [
  { id: 'dmg', name: 'Whale Strength', sym: '⚔', max: 6, kind: 'offence', desc: () => 'Every attack hits 15% harder.', apply: g => { g.player.dmgMul += 0.15; } },
  { id: 'crit', name: 'MEV Extraction', sym: '✦', max: 5, kind: 'offence', desc: l => `Critical hit chance ${pct(0.05 + l * 0.1)}. Crits deal double.`, apply: g => { g.player.crit += 0.1; } },
  { id: 'reach', name: 'Long Position', sym: '➶', max: 3, kind: 'offence', desc: () => 'Sword reach +12%.', apply: g => { g.player.reach += 0.12; } },
  { id: 'echo', name: 'Double Spend', sym: '❖', max: 4, kind: 'offence', desc: l => `${pct(l * 0.18)} chance each swing lands a second time.`, apply: g => { g.player.echo += 0.18; } },
  { id: 'arc', name: 'Oracle Strike', sym: 'ϟ', max: 3, kind: 'offence', desc: l => `Your combo finisher arcs lightning to ${l + 1} more enemies.`, apply: g => { g.player.arc += 1 + (g.player.arc ? 0 : 1); } },
  { id: 'hp', name: 'Diamond Hands', sym: '♦', max: 6, kind: 'defence', desc: () => '+25 max health, and heal 35 now.', apply: g => { g.player.maxHp += 25; g.player.hp = Math.min(g.player.maxHp, g.player.hp + 35); } },
  { id: 'leech', name: 'Staking Yield', sym: '✚', max: 4, kind: 'defence', desc: l => `Heal ${l * 2} health for every kill.`, apply: g => { g.player.leech += 2; } },
  { id: 'block', name: 'Cold Storage', sym: '◈', max: 2, kind: 'defence', desc: l => l === 1 ? 'Blocking stops all damage instead of most of it.' : 'Parried enemies stay stunned 1s longer.', apply: (g, l) => { if (l === 1) g.player.blockAll = 0; else g.player.parryStun += 1; } },
  { id: 'parry', name: 'Slashing Penalty', sym: '☄', max: 3, kind: 'defence', desc: () => 'Parried or guard-broken enemies take 30% more damage and stay stunned longer.', apply: g => { g.player.parryVuln += 0.3; g.player.parryStun += 0.4; } },
  { id: 'speed', name: 'Priority Fee', sym: '»', max: 4, kind: 'skill', desc: () => 'Move 8% faster.', apply: g => { g.player.speed *= 1.08; } },
  { id: 'cd', name: 'Gas Optimizer', sym: '◔', max: 4, kind: 'skill', desc: () => 'Dodge and Whirlwind recharge 14% faster.', apply: g => { g.player.cdMul *= 0.86; } },
  { id: 'dash', name: 'Flash Loan', sym: '↯', max: 3, kind: 'skill', desc: l => `Rolling through an enemy cuts it for ${l * 25} damage.`, apply: g => { g.player.dashCut += 25; } },
  { id: 'spin', name: 'Liquidity Whirl', sym: '❂', max: 4, kind: 'skill', desc: () => 'Whirlwind deals 35% more damage.', apply: g => { g.player.spinMul += 0.35; } },
  { id: 'ult', name: 'Finality Gadget', sym: '♛', max: 3, kind: 'skill', desc: () => 'Finality charges 30% faster.', apply: g => { g.player.ultGain += 0.3; } },
];
