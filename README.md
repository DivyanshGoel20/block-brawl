# Block Brawl

A third-person arena brawler where **every wave is a real block and every enemy is a real transaction.**

A block drops out of the sky, bursts open, and its transactions climb out of the ground to fight you. Cut them down before the next block lands.

- **Live chain** — fight the newest Base or Ethereum block, then the next one, for as long as you last. Base blocks are small squads; on Ethereum the 24 heaviest transactions of each block take the field.
- **Hunt a wallet** — type an ENS name or address. Their real transactions rise against you, then the wallet itself. Win and you get a "DEFEATED vitalik.eth" card to share.
- **Pick a block** — any block in history (the Merge, the London fork…).

No wallet, no API keys, nothing on-chain. The game only *reads* public data.

## Who you're fighting

| Transaction | Enemy | How to beat it |
| --- | --- | --- |
| ETH transfer | Skeleton with a blade | Trade blows, or parry it |
| Token transfer | Crossbow skeleton | Dodge or block the bolt, then close the gap |
| Contract call | Shield skeleton | Light attacks bounce off — heavy attack to break its guard, or get behind it |
| Approval | Skeleton mage | Curses the ground under you — step out before it erupts |
| Swap / MEV bot | Hooded rogue | Swaps to your back and stabs — turn and block, or roll |
| Mint | Mage | Keeps minting skeletons until you interrupt it |
| Contract deploy / blob | Barbarian brute | Can't be staggered; its slams can't be blocked — roll out of the circle |
| Failed transaction | Ghost skeleton | Runs at you and explodes; one hit ends it |
| Biggest transaction in the block | The Whale | Boss |

Enemies take turns attacking and glow red before they swing, so fights are about reading and reacting. Health scales with the transaction's value and gas.

## Controls

`WASD` move · mouse look · click attack combo · right-click heavy attack · `Space` dodge roll · `Shift` block (tap just before a hit to parry) · `E` whirlwind · `R` Finality when charged · `Esc` pause · `M` mute

## Run it

```
npm install
npm run dev      # http://localhost:5300
npm run build    # static site in dist/
```

Deep links: `?hunt=vitalik.eth`, `?block=15537394`, `?live=base`, `?mock=14` (offline practice).

## How it's made

TypeScript + three.js + Vite. Characters, weapons and dungeon pieces are the CC0 KayKit packs by Kay Lousberg (see CREDITS.md); `npm run assets` rebuilds `public/assets` from them. Sound is synthesised in code. Chain data comes from public RPC endpoints, Blockscout and ENS Ideas.
