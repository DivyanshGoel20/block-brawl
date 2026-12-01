# Block Brawl

A woodblock-print brawler where **every wave is a real block and every enemy is a real transaction.**

A giant carved woodblock slams down, prints the block onto the page, and its transactions peel up off the paper as yokai. Cut them all down before the next block lands.

- **Live chain** — fight the newest Ethereum or Base block, then the next one, for as long as you last.
- **Hunt a wallet** — type an ENS name or address. Their real transactions rise against you, then the wallet itself. Win and you get a "DEFEATED vitalik.eth" card to share.
- **Pick a block** — any block in history (the Merge, the London fork…).

No wallet, no API keys, nothing on-chain. The game only *reads* public data.

## Who you're fighting

| Transaction | Yokai | What it does |
| --- | --- | --- |
| ETH transfer | Daruma | Winds up and rolls at you |
| Token transfer | Zeni (coin spirit) | Keeps its distance and throws coins |
| Swap | Twin Koi | Dashes straight through you |
| Approval | Hanko (seal) | Leaps and stamps a zone that slows you |
| Mint | Maneki-neko | Splits into three copies when killed |
| Contract deploy | Tōrō (stone lantern) | A turret that fires rings of flame |
| Contract call | Karakasa (umbrella) | Hops in and spins |
| Failed transaction | Hitodama (ghost flame) | Rushes you and fizzles |
| Blob | Umibōzu | Huge, slow, slams shockwaves |
| MEV bot | Kamaitachi | Circles behind you, then strikes |
| Biggest transaction in the block | Oni | The boss |

Health scales with the transaction's value and gas. If a transaction carries a text message, the enemy says it.

## Controls

`WASD` move · mouse aim · click katana · `Space` dash · right-click Great Wave · `Q` Thunder Drum · `R` Finality (when charged) · `Esc` pause · `M` mute

## Run it

```
npm install
npm run dev      # http://localhost:5300
npm run build    # static site in dist/
```

Deep links: `?hunt=vitalik.eth`, `?block=15537394`, `?live=base` (add `&chain=base` for Base).

## How it's made

TypeScript + three.js + Vite. Everything is generated in code — models, animation, the print shader (ink outlines, colour misregistration, paper grain), and all sound. Data comes from public RPC endpoints, Blockscout and ENS Ideas.
