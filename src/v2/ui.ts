import './style.css';
import * as THREE from 'three';
import type { Game, Mode, State, UIHooks } from './game';
import { UPGRADES, Upgrade } from './upgrades';
import { ULT_NEED } from './player';
import { ChainId, CHAINS, fetchAccount, fmtEth, short } from '../chain/chain';
import { DEFS, EKind } from './enemies';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
interface Trophy { name: string; address: string; chain: ChainId; time: number; kills: number; date: number; }
const load = <T>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? 'null') as T) ?? d; } catch { return d; } };

export class UI implements UIHooks {
  root = $('#ui'); private hudT = 0; private blockChain: ChainId = 'ethereum'; private toastT = 0; private pickFn: ((i: number) => void) | null = null; last: Mode | null = null; private seen = new Set<string>(load<string[]>('bb.hints', [])); private hintT = 0; private hintQ: string[] = []; private v = new THREE.Vector3(); private pops: HTMLElement[] = []; private pi = 0;
  constructor(public g: Game) {
    this.root.innerHTML = `
    <div id="tags"></div><div id="pops"></div><div id="hurt"></div><div id="flash"></div>
    <div id="menu">
      <div id="logo"><h1 class="h">BLOCK<span>BRAWL</span></h1><p>Every wave is a real block. Every enemy is a real transaction. Step into the arena and cut them down before the next block lands.</p></div>
      <div id="modes">
        <div class="mode panel"><h2 class="h">Live chain</h2><p>Fight the newest block, then the one after it, for as long as you last.</p>
          <div class="row"><button class="btn" data-live="base">Base · squads of ~15</button><button class="btn alt" data-live="ethereum">Ethereum · the heavy hitters</button></div></div>
        <div class="mode panel"><h2 class="h">Hunt a wallet</h2><p>Name anyone. Their real transactions rise against you, then the wallet itself.</p>
          <div class="row"><input id="who" placeholder="vitalik.eth or 0x…" spellcheck="false" autocomplete="off" /><button class="btn" id="hunt">Hunt</button></div>
          <div class="row"><span class="chip" data-who="vitalik.eth">vitalik.eth</span><span class="chip" data-who="nick.eth">nick.eth</span><span class="chip" data-who="dwr.eth">dwr.eth</span></div>
          <div id="err"></div></div>
        <div class="mode panel"><h2 class="h">Pick a block</h2><p>Any block in history. Start there and fight forward.</p>
          <div class="row"><input id="num" placeholder="block number" inputmode="numeric" autocomplete="off" /><button class="btn" id="fight">Fight</button></div>
          <div class="row"><span class="chip" data-num="15537394">The Merge</span><span class="chip" data-num="12965000">London fork</span><span class="chip" data-num="19426587">Dencun</span><button class="btn alt" id="practice" style="margin-left:auto;font-size:12px;padding:.3em .7em">Practice</button></div></div>
      </div>
      <div id="foot"><div id="keys" class="panel"><kbd>WASD</kbd>move <kbd>Mouse</kbd>look <kbd>Click</kbd>attack combo <kbd>Right-click</kbd>heavy attack<br><kbd>Space</kbd>dodge roll <kbd>Shift</kbd>block (tap just in time to parry) <kbd>E</kbd>whirlwind<br><kbd>R</kbd>Finality when charged <kbd>Esc</kbd>pause <kbd>M</kbd>mute</div><div id="trophies" class="panel hide"></div></div>
    </div>
    <div id="hud" class="hide">
      <div id="cross"></div>
      <div id="blk" class="panel"><div class="t h"></div><div class="s"></div><div class="bar"><i></i></div></div>
      <div id="boss" class="panel hide"><div class="t h"></div><div class="bar"><i></i></div></div>
      <div id="feed"></div>
      <div id="vit" class="panel"><div class="l"><span class="h" id="hpt"></span><span id="lvl"></span></div><div class="bar" id="hp"><i></i></div><div class="bar" id="xp"><i></i></div><div id="owned"></div></div>
      <div id="abil">
        <div class="ab ready"><div class="s">⚔</div><b>Attack</b>Click</div>
        <div class="ab ready"><div class="s">⚒</div><b>Heavy</b>R-click</div>
        <div class="ab" id="a-dodge"><div class="s">➠</div><b>Dodge</b>Space</div>
        <div class="ab ready"><div class="s">◈</div><b>Block</b>Shift</div>
        <div class="ab" id="a-spin"><div class="s">❂</div><b>Whirlwind</b>E</div>
        <div class="ab ult" id="a-ult"><div class="s">♛</div><b>Finality</b>R</div>
      </div>
      <div id="tally" class="panel"></div>
    </div>
    <div id="banner"><div class="t h"></div><div class="s"></div></div>
    <div id="load" class="hide"></div><div id="toast" class="hide"></div>
    <div id="cards" class="veil hide"><div class="in"><h2 class="h">Block reward</h2><div class="sub">Choose one — click, or press 1 · 2 · 3</div><div class="deck"></div></div></div>
    <div id="pause" class="veil hide"><div class="sheet panel"><h2 class="h">Paused</h2><div class="sub">Click anywhere to step back into the arena.</div><div class="row"><button class="btn" id="resume">Resume</button><button class="btn alt" id="quit">Leave run</button></div></div></div>
    <div id="over" class="veil hide"><div class="sheet panel"></div></div>`;
    const go = (m: Mode) => { this.last = m; g.start(m); };
    this.root.querySelectorAll<HTMLElement>('[data-live]').forEach(b => b.onclick = () => go({ type: 'live', chain: b.dataset.live as ChainId }));
    const who = $<HTMLInputElement>('#who'), num = $<HTMLInputElement>('#num'), err = $('#err'), huntBtn = $<HTMLButtonElement>('#hunt');
    const hunt = async () => {
      const v = who.value.trim(); if (!v) { who.focus(); return; }
      err.textContent = ''; huntBtn.disabled = true; huntBtn.textContent = 'Tracking…'; g.audio.init(); g.audio.play('ui');
      try { const account = await fetchAccount('ethereum', v); go({ type: 'wallet', chain: 'ethereum', account }); } catch (e) { err.textContent = (e as Error).message; }
      huntBtn.disabled = false; huntBtn.textContent = 'Hunt';
    };
    huntBtn.onclick = hunt; who.onkeydown = e => { if (e.key === 'Enter') hunt(); };
    this.root.querySelectorAll<HTMLElement>('[data-who]').forEach(c => c.onclick = () => { who.value = c.dataset.who!; hunt(); });
    const fight = () => { const n = parseInt(num.value.replace(/[^0-9]/g, ''), 10); if (!n) { num.focus(); return; } go({ type: 'block', chain: this.blockChain, number: n }); };
    $('#fight').onclick = fight; num.onkeydown = e => { if (e.key === 'Enter') fight(); };
    this.root.querySelectorAll<HTMLElement>('[data-num]').forEach(c => c.onclick = () => { num.value = c.dataset.num!; fight(); });
    $('#practice').onclick = () => go({ type: 'mock', count: 14 });
    $('#pause').onclick = () => g.resume(); $('#quit').onclick = e => { e.stopPropagation(); g.toMenu(); };
    addEventListener('keydown', e => { if (this.pickFn && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) this.choose(+e.code.slice(5) - 1); });
    for (let i = 0; i < 24; i++) { const d = document.createElement('div'); d.className = 'pop'; d.style.display = 'none'; $('#pops').appendChild(d); this.pops.push(d); }
    this.trophies();
  }
  private trophies() {
    const t = load<Trophy[]>('bb.trophies', []), best = load<{ blocks: number; kills: number } | null>('bb.best3', null), el = $('#trophies');
    if (!t.length && !best) { el.classList.add('hide'); return; } el.classList.remove('hide');
    el.innerHTML = (best ? `<h3>Best run</h3>${best.blocks} blocks · ${best.kills} transactions<br>` : '') + (t.length ? `<h3 style="margin-top:6px">Wallets defeated</h3>` + t.slice(-8).reverse().map(x => `${x.name} · ${fmtT(x.time)}`).join('<br>') : '');
  }
  state(s: State) {
    $('#menu').classList.toggle('hide', s !== 'menu'); $('#hud').classList.toggle('hide', s === 'menu' || s === 'loading');
    $('#pause').classList.toggle('hide', s !== 'paused'); $('#cards').classList.toggle('hide', s !== 'cards');
    if (s !== 'dead' && s !== 'victory') $('#over').classList.add('hide');
    if (s === 'menu') { this.trophies(); $('#feed').innerHTML = ''; $('#banner').className = ''; $('#tags').innerHTML = ''; }
    if (s !== 'cards') this.pickFn = null;
  }
  loading(t: string | null) { const el = $('#load'); el.classList.toggle('hide', !t); if (t) el.textContent = t; }
  toast(t: string) { const el = $('#toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => el.classList.add('hide'), 4500); }
  banner(title: string, sub: string, kind: 'block' | 'clear' | 'boss' = 'block') { const b = $('#banner'); b.querySelector('.t')!.textContent = title; b.querySelector('.s')!.textContent = sub; b.className = ''; void b.offsetWidth; b.className = 'show ' + kind; }
  feed(html: string) { const f = $('#feed'), d = document.createElement('div'); d.innerHTML = html; f.prepend(d); while (f.children.length > 5) f.lastChild!.remove(); setTimeout(() => d.remove(), 4300); }
  tag(label: string, sub: string, boss: boolean) { const d = document.createElement('div'); d.className = 'tag' + (boss ? ' boss' : ''); d.innerHTML = `<b>${label}</b>${sub ? `<em>${sub}</em>` : ''}<span><i></i></span>`; d.style.display = 'none'; $('#tags').appendChild(d); return d; }
  pop(text: string, x: number, y: number, z: number, cls = '') {
    this.v.set(x, y, z).project(this.g.world.camera); if (this.v.z > 1) return;
    const d = this.pops[this.pi++ % this.pops.length]; d.className = 'pop ' + cls; d.textContent = text; d.style.display = 'none'; void d.offsetWidth; d.style.display = '';
    d.style.transform = `translate(-50%,-50%) translate(${((this.v.x + 1) / 2 * innerWidth + (Math.random() - 0.5) * 30).toFixed(0)}px,${((1 - this.v.y) / 2 * innerHeight).toFixed(0)}px)`;
  }
  /** one-time coaching lines, shown one at a time */
  hint(id: string, text: string) { if (this.seen.has(id)) return; this.seen.add(id); try { localStorage.setItem('bb.hints', JSON.stringify([...this.seen])); } catch { /* */ } this.hintQ.push(text); }
  hurt() { const h = $('#hurt'); h.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('on'))); }
  flash() { const h = $('#flash'); h.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove('on'))); }
  cards(c: { u: Upgrade; lvl: number }[], pick: (i: number) => void) {
    const deck = $('#cards .deck'); this.pickFn = c.length ? pick : null;
    deck.innerHTML = c.map((x, i) => `<div class="card panel ${x.u.kind}" data-i="${i}"><div class="k">${x.u.sym}</div><div class="n">${x.u.name}</div><div class="lv">${x.lvl === 1 ? 'NEW' : '●'.repeat(x.lvl) + '○'.repeat(Math.max(0, x.u.max - x.lvl))}</div><div class="d">${x.u.desc(x.lvl)}</div><kbd class="key">${i + 1}</kbd></div>`).join('');
    deck.querySelectorAll<HTMLElement>('.card').forEach(el => el.onclick = () => this.choose(+el.dataset.i!));
  }
  private choose(i: number) { const f = this.pickFn; if (!f) return; if (i >= $('#cards .deck').children.length) return; this.pickFn = null; f(i); }

  hud(now: number) {
    const g = this.g, p = g.player, b = g.block;
    if (this.hintQ.length && now > this.hintT && g.state === 'playing') { this.hintT = now + 6.2; $('#hintbox')?.remove(); const d = document.createElement('div'); d.id = 'hintbox'; d.className = 'panel'; d.textContent = this.hintQ.shift()!; $('#hud').appendChild(d); setTimeout(() => d.remove(), 6000); }
    if (now - this.hudT < 0.08) return; this.hudT = now; if (!b || g.state === 'menu') return;
    const wallet = g.mode.type === 'wallet', alive = g.enemies.filter(e => e.alive && !e.mini).length, left = g.queue.length + alive;
    $('#blk .t').textContent = wallet ? (b.title ?? '') : 'Block ' + b.number.toLocaleString('en-US');
    $('#blk .s').textContent = `${CHAINS[b.chain].name}${b.mock ? ' · practice' : ''} · wave ${g.waveIdx} · ${left ? left + ' of ' + g.waveTotal + ' left' : 'cleared'}`;
    ($('#blk .bar i') as HTMLElement).style.width = (g.waveTotal ? (g.waveTotal - left) / g.waveTotal * 100 : 0) + '%';
    $('#hpt').textContent = `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`; $('#lvl').textContent = `Level ${g.level}${g.pending ? ' · reward waiting' : ''}`;
    ($('#hp i') as HTMLElement).style.width = Math.max(0, p.hp / p.maxHp * 100) + '%'; $('#hp').classList.toggle('low', p.hp < p.maxHp * 0.3);
    ($('#xp i') as HTMLElement).style.width = g.xp / g.xpNeed * 100 + '%';
    const cd = (id: string, frac: number) => { const el = $(id); (el.querySelector('.s') as HTMLElement).style.setProperty('--cd', Math.max(0, Math.min(1, frac)) * 100 + '%'); el.classList.toggle('ready', frac <= 0); };
    cd('#a-dodge', p.dodgeCd / (0.75 * p.cdMul)); cd('#a-spin', p.spinCd / (6 * p.cdMul)); cd('#a-ult', 1 - p.ult / ULT_NEED);
    $('#tally').innerHTML = `<b>${g.stats.kills}</b> transactions slain<br><b>${fmtEth(g.stats.eth)}</b> ETH undone<br>${fmtT(g.stats.t)}`;
    const own = Object.entries(g.levels).map(([id, l]) => { const u = UPGRADES.find(x => x.id === id)!; return `<span title="${u.name}">${u.sym}${l > 1 ? '×' + l : ''}</span>`; }).join('');
    const o = $('#owned'); if (o.dataset.k !== own) { o.dataset.k = own; o.innerHTML = own; }
    const boss = g.boss, bel = $('#boss'); bel.classList.toggle('hide', !boss || !boss.alive);
    if (boss && boss.alive) { bel.querySelector('.t')!.textContent = boss.kind === 'account' ? `${b.title} · ${fmtEth(boss.tx.valueEth)} ETH` : `The Whale · ${fmtEth(boss.tx.valueEth)} ETH · ${short(boss.tx.from)}`; (bel.querySelector('.bar i') as HTMLElement).style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%'; }
  }
  over(victory: boolean) {
    const g = this.g, s = g.stats, el = $('#over'), sheet = el.querySelector('.sheet') as HTMLElement, m = g.mode;
    const top = Object.entries(s.byKind).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} ${DEFS[k as EKind].name}${n > 1 ? 's' : ''}`).join(', ');
    const rows = `<table><tr><td>Transactions slain</td><td>${s.kills}</td></tr><tr><td>ETH undone</td><td>${fmtEth(s.eth)}</td></tr><tr><td>${m.type === 'wallet' ? 'Waves cleared' : 'Blocks finalized'}</td><td>${s.blocks}</td></tr><tr><td>Parries</td><td>${s.parries}</td></tr><tr><td>Time</td><td>${fmtT(s.t)}</td></tr></table>`;
    const again = `<div class="row"><button class="btn" id="again">${victory ? 'Hunt again' : 'Try again'}</button><button class="btn alt" id="home">Back to title</button>`;
    if (victory && m.type === 'wallet') {
      const name = m.account.name ?? short(m.account.address);
      const t = load<Trophy[]>('bb.trophies', []); t.push({ name, address: m.account.address, chain: m.chain, time: s.t, kills: s.kills, date: Date.now() }); localStorage.setItem('bb.trophies', JSON.stringify(t.slice(-40)));
      sheet.innerHTML = `<canvas width="1200" height="630"></canvas>${again}<button class="btn alt" id="dl">Save card</button><button class="btn alt" id="copy">Copy brag</button></div>`;
      const cv = sheet.querySelector('canvas')!; this.drawCard(cv, name, m.account.balanceEth, s.kills, s.t);
      $('#dl').onclick = () => { const a = document.createElement('a'); a.download = `block-brawl-${name}.png`; a.href = cv.toDataURL('image/png'); a.click(); };
      $('#copy').onclick = () => { navigator.clipboard?.writeText(`I defeated ${name} in Block Brawl — cut down ${s.kills} of their transactions in ${fmtT(s.t)}.`); $('#copy').textContent = 'Copied'; };
    } else {
      const best = load<{ blocks: number; kills: number } | null>('bb.best3', null); if (!best || s.kills > best.kills) localStorage.setItem('bb.best3', JSON.stringify({ blocks: s.blocks, kills: s.kills }));
      const where = m.type === 'wallet' ? `${m.account.name ?? short(m.account.address)} lives to transact another day.` : `You were reorged out of block ${g.block?.number.toLocaleString('en-US') ?? ''}.`;
      sheet.innerHTML = `<h2 class="h">Reorged</h2><div class="sub">${where}${top ? `<br>You cut down ${top}.` : ''}</div>${rows}${again}</div>`;
    }
    $('#again').onclick = () => { if (this.last) g.start(this.last); }; $('#home').onclick = () => g.toMenu();
    el.classList.remove('hide');
  }
  private drawCard(cv: HTMLCanvasElement, name: string, bal: number, kills: number, time: number) {
    const x = cv.getContext('2d')!, W = 1200, H = 630, bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1a1a3c'); bg.addColorStop(0.6, '#7a3a66'); bg.addColorStop(1, '#f08a55'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; x.fillRect(Math.random() * W, Math.random() * H * 0.5, 2, 2); }
    x.fillStyle = '#fff0d0'; x.beginPath(); x.arc(960, 210, 90, 0, 7); x.fill();
    x.fillStyle = '#15121f'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 24; i++) x.lineTo(i * 50, H - 120 - (i % 2 ? 46 : 0) - (i % 5 === 0 ? 70 : 0)), x.lineTo(i * 50 + 50, H - 120 - (i % 2 ? 46 : 0) - (i % 5 === 0 ? 70 : 0)); x.lineTo(W, H); x.fill();
    x.textBaseline = 'alphabetic'; x.fillStyle = '#ffd678'; x.font = '900 44px Cinzel, Georgia, serif'; x.fillText('BLOCK BRAWL', 60, 92);
    x.fillStyle = '#ff5a4d'; x.font = '900 118px Cinzel, Georgia, serif'; x.fillText('DEFEATED', 54, 240);
    x.fillStyle = '#f3e9d2'; x.font = '900 82px Cinzel, Georgia, serif'; x.fillText(name, 60, 340, 780);
    x.font = '400 30px Georgia, serif'; x.fillText(`${fmtEth(bal)} ETH wallet · ${kills} transactions cut down in ${fmtT(time)}`, 62, 400, 800);
    x.strokeStyle = '#ffd678'; x.lineWidth = 6; x.strokeRect(14, 14, W - 28, H - 28);
    x.fillStyle = '#5ee6d2'; x.font = '400 22px Georgia, serif'; x.fillText('Every wave is a real block. Every enemy is a real transaction.', 62, 590);
  }
}
