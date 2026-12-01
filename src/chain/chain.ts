// Everything here uses free, keyless, CORS-enabled public endpoints. Nothing is ever signed or sent.
export type ChainId = 'ethereum' | 'base';
export type Kind = 'transfer' | 'token' | 'swap' | 'approve' | 'mint' | 'deploy' | 'call' | 'failed' | 'blob' | 'mev';
export interface Tx {
  hash: string; from: string; to: string | null; valueEth: number; gas: number; kind: Kind;
  label: string; toName?: string; message?: string; index: number; outgoing?: boolean;
}
export interface BlockData { chain: ChainId; number: number; hash: string; timestamp: number; txs: Tx[]; builder: string; gasUsed: number; baseFeeGwei: number; mock?: boolean; }
export interface Account { chain: ChainId; address: string; name: string | null; avatar: string | null; balanceEth: number; txs: Tx[]; }

export const CHAINS: Record<ChainId, { name: string; rpcs: string[]; scout: string; blockTime: number }> = {
  ethereum: { name: 'Ethereum', rpcs: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://rpc.mevblocker.io', 'https://1rpc.io/eth'], scout: 'https://eth.blockscout.com', blockTime: 12 },
  base: { name: 'Base', rpcs: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://1rpc.io/base'], scout: 'https://base.blockscout.com', blockTime: 2 },
};

const NAMES: Record<string, string> = {
  '0xdac17f958d2ee523a2206206994597c13d831ec7': 'USDT', '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': 'USDC', '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': 'WETH',
  '0x6b175474e89094c44da98b954eedeac495271d0f': 'DAI', '0x7a250d5630b4cf539739df2c5dacb4c659f2488d': 'Uniswap V2', '0xe592427a0aece92de3edee1f18e0157c05861564': 'Uniswap V3',
  '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45': 'Uniswap', '0x3fc91a3afd70395cd496c647d5a6cc9d4b2b7fad': 'Uniswap', '0x66a9893cc07d91d95644aedd05d03f95e1dba8af': 'Uniswap',
  '0x1111111254eeb25477b68fb85ed929f73a960582': '1inch', '0x111111125421ca6dc452d289314280a0f8842a65': '1inch', '0xdef1c0ded9bec7f1a1670819833240f027b25eff': '0x',
  '0x9008d19f58aabd9ed0d60971565aa8510560ab41': 'CoW Swap', '0x00000000000000adc04c56bf30ac9d3c0aaf14dc': 'Seaport', '0x0000000000000068f116a894984e2db1123eb395': 'Seaport',
  '0x000000000022d473030f116ddee9f6b43ac78ba3': 'Permit2', '0xae7ab96520de3a18e5e111b5eaab095312d7fe84': 'Lido', '0x00000000219ab540356cbb839cbe05303d7705fa': 'Beacon Deposit',
  '0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789': 'EntryPoint', '0x0000000071727de22e5e9d8baf0edac6f37da032': 'EntryPoint', '0x49048044d57e1c92a77f79988d21fa8faf74e97e': 'Base Portal',
  '0x3154cf16ccdb4c6d922629664174b904d80f2c35': 'Base Bridge', '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': 'USDC', '0x4200000000000000000000000000000000000006': 'WETH',
  '0xcf77a3ba9a5ca399b7c97c74d54e5b1beb874e43': 'Aerodrome', '0x2626664c2603336e57b271c5c0b26f421741e481': 'Uniswap', '0x6ff5693b99212da76ad316178a184ab56d299b43': 'Uniswap',
  '0x4200000000000000000000000000000000000015': 'L1 Block', '0x57f1887a8bf19b14fc0df6fd9b2acc9af147ea85': 'ENS', '0x7d1afa7b718fb893db30a3abc0cfc608aacfebb0': 'POL',
  '0x514910771af9ca656af840dff83e8264ecf986ca': 'LINK', '0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce': 'SHIB', '0x6982508145454ce325ddbe47a25d4ec3d2311933': 'PEPE',
};
const SWAP = new Set(['0x38ed1739', '0x8803dbee', '0x7ff36ab5', '0x4a25d94a', '0x18cbafe5', '0xfb3bdb41', '0x5c11d795', '0xb6f9de95', '0x791ac947', '0x414bf389', '0xc04b8d59', '0xdb3e2198', '0xf28c0498', '0x04e45aaf', '0xb858183f', '0x5ae401dc', '0x3593564c', '0x24856bc3', '0x12aa3caf', '0x0502b1c5', '0xe449022e', '0x07ed2379', '0x13d79a0b', '0x415565b0', '0xd9627aa4', '0x2213bc0b', '0x1fff991f']);
const MINT = new Set(['0x1249c58b', '0xa0712d68', '0x40c10f19', '0x6a627842', '0x84bb1e42', '0x57bc3d78', '0xefef39a1', '0x2db11544', '0x94bf804d', '0x4e71d92d', '0x379607f5', '0x161ac21f', '0x359f1302', '0x9dbb844d', '0xfb0f3ee1', '0x87201b41', '0xe7acab24']);
const APPROVE = new Set(['0x095ea7b3', '0xa22cb465', '0x39509351', '0x87517c45', '0xd505accf', '0x2b67b570']);
const TOKEN = new Set(['0xa9059cbb', '0x23b872dd', '0x42842e0e', '0xb88d4fde', '0xf242432a', '0x2eb2c2d6']);
const SWAP_NAMES = new Set(['Uniswap', 'Uniswap V2', 'Uniswap V3', '1inch', '0x', 'CoW Swap', 'Aerodrome']);
export const KIND_LABEL: Record<Kind, string> = { transfer: 'Transfer', token: 'Token Transfer', swap: 'Swap', approve: 'Approval', mint: 'Mint', deploy: 'Contract Deploy', call: 'Contract Call', failed: 'Failed Tx', blob: 'Blob', mev: 'MEV Bot' };

function hexText(input: string): string | undefined {
  if (input.length < 12 || input.length > 2000 || input.length % 2) return;
  const bytes = new Uint8Array((input.length - 2) / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(input.substr(2 + i * 2, 2), 16);
  let s: string; try { s = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return; }
  let ok = 0; for (const ch of s) { const c = ch.codePointAt(0)!; if (c >= 32 && c !== 127 && c !== 0xfffd) ok++; }
  if (ok < 4 || ok / [...s].length < 0.92) return;
  return s.trim().slice(0, 140);
}

export function classify(t: { to: string | null; from: string; input: string; type?: string; failed?: boolean; index: number }): { kind: Kind; toName?: string; message?: string } {
  const to = t.to?.toLowerCase() ?? null, input = t.input || '0x', sel = input.slice(0, 10).toLowerCase();
  const toName = to ? NAMES[to] : undefined;
  if (t.failed) return { kind: 'failed', toName };
  if (t.type === '0x3') return { kind: 'blob', toName };
  if (!to) return { kind: 'deploy' };
  if (input === '0x' || input.length < 10) return { kind: 'transfer', toName };
  const message = hexText(input);
  if (message) return { kind: 'transfer', toName, message };
  if (APPROVE.has(sel)) return { kind: 'approve', toName };
  if (TOKEN.has(sel)) return { kind: 'token', toName };
  if (SWAP.has(sel) || (toName && SWAP_NAMES.has(toName))) return { kind: 'swap', toName };
  if (MINT.has(sel) || toName === 'Seaport') return { kind: 'mint', toName };
  if (!toName && t.type !== '0x7e' && (to.startsWith('0x000000') || t.from.toLowerCase().startsWith('0x000000') || ((input.length - 10) % 64 !== 0 && t.index < 16))) return { kind: 'mev' };
  return { kind: 'call', toName };
}

// ---------- JSON-RPC with fallback ----------
const good: Partial<Record<ChainId, string>> = {};
async function timed(url: string, init: RequestInit | undefined, ms: number): Promise<Response> {
  const ac = new AbortController(); const id = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { ...init, signal: ac.signal }); } finally { clearTimeout(id); }
}
async function rpc<T>(chain: ChainId, method: string, params: unknown[], ms = 9000): Promise<T> {
  const list = [...CHAINS[chain].rpcs]; const g = good[chain]; if (g) { list.splice(list.indexOf(g), 1); list.unshift(g); }
  let err: unknown;
  for (const url of list) {
    try {
      const r = await timed(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }, ms);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j.error || j.result === undefined || j.result === null) throw new Error(j.error?.message ?? 'empty result');
      good[chain] = url; return j.result as T;
    } catch (e) { err = e; }
  }
  throw err ?? new Error('all RPCs failed');
}
const n = (h: string | undefined) => (h ? parseInt(h, 16) : 0);
const eth = (h: string | undefined) => (h ? Number(BigInt(h)) / 1e18 : 0);

export async function latestNumber(chain: ChainId): Promise<number> { return n(await rpc<string>(chain, 'eth_blockNumber', [], 6000)); }

export async function fetchBlock(chain: ChainId, num: number | 'latest'): Promise<BlockData> {
  const tag = num === 'latest' ? 'latest' : '0x' + num.toString(16);
  const b = await rpc<any>(chain, 'eth_getBlockByNumber', [tag, true]);
  let receipts: any[] | null = null;
  try { receipts = await rpc<any[]>(chain, 'eth_getBlockReceipts', [b.number], 5000); } catch { /* optional: only tells us which ones failed */ }
  const rmap = new Map<string, any>(); receipts?.forEach(r => rmap.set(r.transactionHash, r));
  const txs: Tx[] = (b.transactions as any[]).map((t, i) => {
    const rc = rmap.get(t.hash);
    const c = classify({ to: t.to, from: t.from, input: t.input, type: t.type, failed: rc ? rc.status === '0x0' : false, index: i });
    return { hash: t.hash, from: t.from, to: t.to, valueEth: eth(t.value), gas: rc ? n(rc.gasUsed) : Math.min(n(t.gas), 400000), kind: c.kind, label: KIND_LABEL[c.kind], toName: c.toName, message: c.message, index: i };
  });
  let builder = '';
  try { builder = hexText(b.extraData) ?? ''; } catch { /* */ }
  return { chain, number: n(b.number), hash: b.hash, timestamp: n(b.timestamp), txs, builder, gasUsed: n(b.gasUsed), baseFeeGwei: n(b.baseFeePerGas) / 1e9 };
}

// ---------- names + wallet history ----------
export async function resolveName(input: string): Promise<{ address: string; name: string | null; avatar: string | null }> {
  const s = input.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) {
    try { const j = await (await timed(`https://api.ensideas.com/ens/resolve/${s}`, undefined, 5000)).json(); return { address: s, name: j.name ?? null, avatar: j.avatar ?? null }; } catch { return { address: s, name: null, avatar: null }; }
  }
  const name = s.toLowerCase().includes('.') ? s.toLowerCase() : s.toLowerCase() + '.eth';
  try {
    const j = await (await timed(`https://api.ensideas.com/ens/resolve/${encodeURIComponent(name)}`, undefined, 7000)).json();
    if (j.address) return { address: j.address, name: j.name ?? name, avatar: j.avatar ?? null };
  } catch { /* fall through */ }
  try {
    const j = await (await timed(`https://eth.blockscout.com/api/v2/search?q=${encodeURIComponent(name)}`, undefined, 8000)).json();
    const hit = (j.items as any[] | undefined)?.find(i => i.ens_info?.name === name && i.address_hash);
    if (hit) return { address: hit.address_hash, name, avatar: null };
  } catch { /* */ }
  throw new Error(`Couldn't find “${name}”. Check the spelling, or paste a 0x address.`);
}

export async function fetchAccount(chain: ChainId, input: string, want = 100): Promise<Account> {
  const who = await resolveName(input);
  const base = CHAINS[chain].scout, addr = who.address, lower = addr.toLowerCase();
  let items: any[] = [], next = '';
  try {
    for (let page = 0; page < 3 && items.length < want; page++) {
      const r = await timed(`${base}/api/v2/addresses/${addr}/transactions${next}`, undefined, 12000);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      items.push(...(j.items ?? []));
      if (!j.next_page_params) break;
      next = '?' + new URLSearchParams(Object.entries(j.next_page_params).map(([k, v]) => [k, String(v)])).toString();
    }
  } catch (e) {
    if (!items.length) throw new Error(`Couldn't load ${CHAINS[chain].name} history for this wallet right now${chain === 'base' ? ' — try Ethereum instead' : ''}.`);
  }
  items = items.slice(0, want);
  if (!items.length) throw new Error(`This wallet has no transactions on ${CHAINS[chain].name}.`);
  let balanceEth = 0, name = who.name;
  try { const j = await (await timed(`${base}/api/v2/addresses/${addr}`, undefined, 7000)).json(); balanceEth = Number(j.coin_balance ?? 0) / 1e18; name = name ?? j.ens_domain_name ?? null; }
  catch { try { balanceEth = eth(await rpc<string>(chain, 'eth_getBalance', [addr, 'latest'], 5000)); } catch { /* */ } }
  const txs: Tx[] = items.reverse().map((t, i) => {
    const to = t.to?.hash ?? null, from = t.from?.hash ?? '0x';
    const c = classify({ to, from, input: t.raw_input ?? '0x', type: t.type !== undefined ? '0x' + Number(t.type).toString(16) : undefined, failed: t.status === 'error', index: 99 });
    return { hash: t.hash, from, to, valueEth: Number(t.value ?? 0) / 1e18, gas: Number(t.gas_used ?? 21000), kind: c.kind, label: KIND_LABEL[c.kind], toName: t.to?.name ?? c.toName, message: c.message, index: i, outgoing: from.toLowerCase() === lower };
  });
  return { chain, address: addr, name, avatar: who.avatar, balanceEth, txs };
}

// ---------- offline / test block ----------
export function mockBlock(num: number, count: number, chain: ChainId = 'ethereum'): BlockData {
  let s = num | 0; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = (len: number) => '0x' + Array.from({ length: len }, () => Math.floor(r() * 16).toString(16)).join('');
  const kinds: [Kind, number][] = [['transfer', 34], ['token', 24], ['call', 14], ['swap', 9], ['approve', 5], ['mint', 4], ['failed', 4], ['mev', 3], ['blob', 1.5], ['deploy', 1.5]];
  const tot = kinds.reduce((a, k) => a + k[1], 0);
  const txs: Tx[] = Array.from({ length: count }, (_, i) => {
    let x = r() * tot, kind: Kind = 'transfer'; for (const [k, w] of kinds) { if ((x -= w) < 0) { kind = k; break; } }
    const v = kind === 'transfer' || r() < 0.2 ? Math.pow(10, r() * 3.6 - 3.4) * (r() < 0.03 ? 60 : 1) : 0;
    return { hash: hex(64), from: hex(40), to: kind === 'deploy' ? null : hex(40), valueEth: v, gas: Math.round(21000 * Math.pow(10, r() * 1.6)), kind, label: KIND_LABEL[kind], index: i, message: kind === 'transfer' && r() < 0.05 ? 'gm ser, wen airdrop?' : undefined };
  });
  return { chain, number: num, hash: hex(64), timestamp: Math.floor(Date.now() / 1000), txs, builder: 'offline practice block', gasUsed: 18e6, baseFeeGwei: 0.15, mock: true };
}
export const short = (a: string | null) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : 'new contract');
export const fmtEth = (v: number) => (v === 0 ? '0' : v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(1) : v >= 0.01 ? v.toFixed(2) : v >= 0.0001 ? v.toFixed(4) : '<0.0001');
