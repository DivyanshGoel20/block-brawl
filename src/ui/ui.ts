import './style.css';
import type { Game, Mode, State, UIHooks } from '../game/game';
import type { Upgrade } from '../game/upgrades';
import { UPGRADES } from '../game/upgrades';
import { ULT_NEED } from '../game/player';
import { ChainId, CHAINS, fetchAccount, fmtEth, short } from '../chain/chain';
import { DEFS, EType } from '../game/enemies';

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
interface Trophy { name: string; address: string; chain: ChainId; time: number; kills: number; date: number; }
const load = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } };

export class UI implements UIHooks {
  root = $('#ui'); private hudT = 0; private walletChain: ChainId = 'ethereum'; private blockChain: ChainId = 'ethereum'; private toastT = 0; private pickFn: ((i: number) => void) | null = null; private last: Mode | null = null;
  constructor(public g: Game) {
    this.root.innerHTML = `
    <div id="menu">
      <div id="logo"><h1 class="h">BLOCK<span>BRAWL</span></h1><p>Every wave is a real block. Every enemy is a real transaction. Cut them all down before the next block lands.</p></div>
      <div id="seal" class="h">乱闘</div>
      <div id="modes">
        <div class="mode paper"><h2 class="h"><b>壱</b>Live chain</h2><p>Fight the newest block, then the one after it, for as long as you last.</p>
          <div class="row"><button class="btn" data-live="ethereum">Ethereum · big blocks</button><button class="btn alt" data-live="base">Base · rapid fire</button></div></div>
        <div class="mode paper"><h2 class="h"><b>弐</b>Hunt a wallet</h2><p>Name anyone. Their real transactions rise against you — then the wallet itself.</p>
          <div class="row"><input id="who" placeholder="vitalik.eth or 0x…" spellcheck="false" autocomplete="off" /><button class="btn" id="hunt">Hunt</button></div>
          <div class="row"><span class="chip" data-who="vitalik.eth">vitalik.eth</span><span class="chip" data-who="nick.eth">nick.eth</span><span class="chip" data-who="dwr.eth">dwr.eth</span>
            <span class="seg" style="margin-left:auto"><button class="btn on" data-wc="ethereum">ETH</button><button class="btn alt" data-wc="base">Base</button></span></div>
          <div id="err"></div></div>
        <div class="mode paper"><h2 class="h"><b>参</b>Pick a block</h2><p>Any block in history. Start there and fight forward.</p>
          <div class="row"><input id="num" placeholder="block number" inputmode="numeric" autocomplete="off" /><button class="btn" id="fight">Fight</button></div>
          <div class="row"><span class="chip" data-num="15537394">The Merge</span><span class="chip" data-num="12965000">London fork</span><span class="chip" data-num="19426587">Dencun</span>
            <span class="seg" style="margin-left:auto"><button class="btn on" data-bc="ethereum">ETH</button><button class="btn alt" data-bc="base">Base</button></span></div></div>
      </div>
      <div id="foot"><div id="keys" class="paper"><kbd>WASD</kbd>move &nbsp; <kbd>Mouse</kbd>aim &nbsp; <kbd>Click</kbd>katana<br><kbd>Space</kbd>dash &nbsp; <kbd>Right-click</kbd>great wave &nbsp; <kbd>Q</kbd>thunder drum<br><kbd>R</kbd>Finality (when charged) &nbsp; <kbd>Esc</kbd>pause &nbsp; <kbd>M</kbd>mute</div><div id="trophies" class="paper hide"></div></div>
    </div>
    <div id="hud" class="hide">
      <div id="blk" class="paper"><div class="t h"></div><div class="s"></div><div class="bar"><i></i></div></div>
      <div id="boss" class="paper hide"><div class="t h"></div><div class="bar"><i></i></div></div>
      <div id="feed"></div>
      <div id="vit" class="paper"><div class="l"><span class="h" id="hpt"></span><span id="lvl"></span></div><div class="bar" id="hp"><i></i></div><div class="bar" id="xp"><i></i></div><div id="owned"></div></div>
      <div id="abil">
        <div class="ab" id="a-dash"><div class="s">瞬<em></em></div><kbd>Space</kbd></div>
        <div class="ab" id="a-wave"><div class="s">波</div><kbd>R-click</kbd></div>
        <div class="ab" id="a-drum"><div class="s">鼓</div><kbd>Q</kbd></div>
        <div class="ab ult" id="a-ult"><div class="s">確</div><kbd>R</kbd></div>
      </div>
      <div id="tally" class="paper"></div>
    </div>
    <div id="banner"><div class="t h"></div><div class="s"></div></div>
    <div id="load" class="hide"></div>
    <div id="toast" class="hide"></div>
    <div id="cards" class="veil hide"><div class="in"><h2 class="h">Level up</h2><div class="sub">Choose one — click, or press 1 · 2 · 3</div><div class="deck"></div></div></div>
    <div id="pause" class="veil hide"><div class="sheet paper"><h2 class="h">Paused</h2><div class="sub">The mempool waits for no one. Well — it waits for you.</div><div class="row"><button class="btn" id="resume">Resume</button><button class="btn alt" id="quit">Leave run</button></div></div></div>
    <div id="over" class="veil hide"><div class="sheet paper"></div></div>`;
    const go = (m: Mode) => { this.last = m; g.start(m); };
    this.root.querySelectorAll<HTMLElement>('[data-live]').forEach(b => b.onclick = () => go({ type: 'live', chain: b.dataset.live as ChainId }));
    const seg = (attr: string, set: (c: ChainId) => void) => this.root.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach(b => b.onclick = () => { set(b.dataset[attr] as ChainId); this.root.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach(o => { o.classList.toggle('on', o === b); o.classList.toggle('alt', o !== b); }); });
    seg('wc', c => this.walletChain = c); seg('bc', c => this.blockChain = c);
    const who = $<HTMLInputElement>('#who'), num = $<HTMLInputElement>('#num'), err = $('#err'), huntBtn = $<HTMLButtonElement>('#hunt');
    const hunt = async () => {
      const v = who.value.trim(); if (!v) { who.focus(); return; }
      err.textContent = ''; huntBtn.disabled = true; huntBtn.textContent = 'Tracking…'; g.audio.init(); g.audio.play('ui');
      try { const account = await fetchAccount(this.walletChain, v); go({ type: 'wallet', chain: this.walletChain, account }); }
      catch (e) { err.textContent = (e as Error).message; }
      huntBtn.disabled = false; huntBtn.textContent = 'Hunt';
    };
    huntBtn.onclick = hunt; who.onkeydown = e => { if (e.key === 'Enter') hunt(); };
    this.root.querySelectorAll<HTMLElement>('[data-who]').forEach(c => c.onclick = () => { who.value = c.dataset.who!; hunt(); });
    const fight = () => { const n = parseInt(num.value.replace(/[^0-9]/g, ''), 10); if (!n) { num.focus(); return; } go({ type: 'block', chain: this.blockChain, number: n }); };
    $('#fight').onclick = fight; num.onkeydown = e => { if (e.key === 'Enter') fight(); };
    this.root.querySelectorAll<HTMLElement>('[data-num]').forEach(c => c.onclick = () => { num.value = c.dataset.num!; this.blockChain = 'ethereum'; fight(); });
    $('#resume').onclick = () => g.togglePause(); $('#quit').onclick = () => g.toMenu();
    addEventListener('keydown', e => { if (this.pickFn && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) this.choose(+e.code.slice(5) - 1); });
    this.root.querySelectorAll('.btn').forEach(b => b.addEventListener('mouseenter', () => g.audio.play('ui', 0.4)));
    this.trophies();
  }
  private trophies() {
    const t = load<Trophy[]>('bb.trophies', []), best = load<{ blocks: number; kills: number } | null>('bb.best', null), el = $('#trophies');
    if (!t.length && !best) { el.classList.add('hide'); return; }
    el.classList.remove('hide');
    el.innerHTML = (best ? `<h3>Best run</h3>${best.blocks} blocks · ${best.kills} transactions<br>` : '') + (t.length ? `<h3 style="margin-top:6px">Wallets defeated</h3>` + t.slice(-8).reverse().map(x => `${x.name} · ${fmtT(x.time)}`).join('<br>') : '');
  }
  state(s: State) {
    $('#menu').classList.toggle('hide', s !== 'menu'); $('#hud').classList.toggle('hide', s === 'menu' || s === 'loading');
    $('#pause').classList.toggle('hide', s !== 'paused'); $('#cards').classList.toggle('hide', s !== 'levelup');
    if (s !== 'dead' && s !== 'victory') $('#over').classList.add('hide');
    if (s === 'menu') { this.trophies(); $('#feed').innerHTML = ''; $('#banner').className = ''; }
    if (s !== 'levelup') this.pickFn = null;
  }
  loading(t: string | null) { const el = $('#load'); el.classList.toggle('hide', !t); if (t) el.textContent = t; }
  toast(t: string) { const el = $('#toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(this.toastT); this.toastT = window.setTimeout(() => el.classList.add('hide'), 4500); }
  banner(title: string, sub: string, kind: 'block' | 'clear' | 'boss' = 'block') {
    const b = $('#banner'); b.querySelector('.t')!.textContent = title; b.querySelector('.s')!.textContent = sub;
    b.className = ''; void b.offsetWidth; b.className = 'show ' + kind;
  }
  feed(html: string) { const f = $('#feed'), d = document.createElement('div'); d.innerHTML = html; f.prepend(d); while (f.children.length > 6) f.lastChild!.remove(); setTimeout(() => d.remove(), 4300); }
  cards(c: { u: Upgrade; lvl: number }[], pick: (i: number) => void) {
    const deck = $('#cards .deck'); this.pickFn = c.length ? pick : null;
    deck.innerHTML = c.map((x, i) => `<div class="card paper ${x.u.kind}" data-i="${i}"><span class="tag">${x.u.kind}</span><div class="k">${x.u.kanji}</div><div class="n">${x.u.name}</div><div class="lv">${x.lvl === 1 ? 'NEW' : '●'.repeat(x.lvl) + '○'.repeat(Math.max(0, x.u.max - x.lvl))}</div><div class="d">${x.u.desc(x.lvl)}</div><div class="key">${i + 1}</div></div>`).join('');
    deck.querySelectorAll<HTMLElement>('.card').forEach(el => el.onclick = () => this.choose(+el.dataset.i!));
  }
  private choose(i: number) { const f = this.pickFn; if (!f) return; const n = $('#cards .deck').children.length; if (i >= n) return; this.pickFn = null; f(i); }

  hud(now: number) {
    if (now - this.hudT < 0.07) return; this.hudT = now;
    const g = this.g, p = g.player, b = g.block; if (!b || g.state === 'menu') return;
    const wallet = g.mode.type === 'wallet';
    $('#blk .t').textContent = wallet ? (b.title ?? '') : 'Block ' + b.number.toLocaleString('en-US');
    const left = g.queue.length + g.horde.aliveCount, done = Math.max(0, g.waveTotal - g.queue.length - g.horde.list.filter(e => e.alive && !e.mini).length);
    $('#blk .s').textContent = `${CHAINS[b.chain].name}${b.mock ? ' · practice' : ''} · wave ${g.waveIdx} · ${left ? left + ' left' : 'cleared'}`;
    ($('#blk .bar i') as HTMLElement).style.width = (g.waveTotal ? done / g.waveTotal * 100 : 0) + '%';
    $('#hpt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`; $('#lvl').textContent = `Lv ${g.level}`;
    ($('#hp i') as HTMLElement).style.width = p.hp / p.maxHp * 100 + '%'; $('#hp').classList.toggle('low', p.hp < p.maxHp * 0.3);
    ($('#xp i') as HTMLElement).style.width = g.xp / g.xpNeed * 100 + '%';
    const cd = (id: string, frac: number) => { const el = $(id); (el.querySelector('.s') as HTMLElement).style.setProperty('--cd', Math.max(0, Math.min(1, frac)) * 100 + '%'); el.classList.toggle('ready', frac <= 0); };
    cd('#a-dash', p.dashN > 0 ? 0 : 1 - p.dashRe / 1.5); $('#a-dash em').textContent = p.dashMax > 1 ? String(p.dashN) : '';
    cd('#a-wave', p.waveCd / Math.max(2.5, (7.5 - p.waveLvl * 0.7) * p.cdMul)); cd('#a-drum', p.drumCd / Math.max(4, 11 * p.cdMul)); cd('#a-ult', 1 - p.ult / ULT_NEED);
    $('#tally').innerHTML = `<b>${g.stats.kills}</b> transactions slain<br><b>${fmtEth(g.stats.eth)}</b> ETH undone<br>${fmtT(g.stats.t)}`;
    const own = Object.entries(g.levels).map(([id, l]) => { const u = UPGRADES.find(x => x.id === id)!; return `<span title="${u.name}">${u.kanji}${l > 1 ? `<sup>${l}</sup>` : ''}</span>`; }).join('');
    const o = $('#owned'); if (o.dataset.k !== own) { o.dataset.k = own; o.innerHTML = own; }
    const boss = g.boss, bel = $('#boss'); bel.classList.toggle('hide', !boss || !boss.alive);
    if (boss && boss.alive) { bel.querySelector('.t')!.textContent = boss.type === 'account' ? `${b.title} · ${fmtEth(boss.tx.valueEth)} ETH` : `Oni · ${fmtEth(boss.tx.valueEth)} ETH · ${short(boss.tx.from)}`; (bel.querySelector('.bar i') as HTMLElement).style.width = Math.max(0, boss.hp / boss.maxHp * 100) + '%'; }
  }

  over(victory: boolean) {
    const g = this.g, s = g.stats, el = $('#over'), sheet = el.querySelector('.sheet') as HTMLElement, m = g.mode;
    const top = Object.entries(s.byKind).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} ${DEFS[k as EType].name}`).join(', ');
    const rows = `<table><tr><td>Transactions slain</td><td>${s.kills}</td></tr><tr><td>ETH undone</td><td>${fmtEth(s.eth)}</td></tr><tr><td>${m.type === 'wallet' ? 'Pages cleared' : 'Blocks finalized'}</td><td>${s.blocks}</td></tr><tr><td>Level reached</td><td>${g.level}</td></tr><tr><td>Time</td><td>${fmtT(s.t)}</td></tr></table>`;
    const again = `<div class="row"><button class="btn" id="again">${victory ? 'Hunt again' : 'Try again'}</button><button class="btn alt" id="home">Back to title</button>`;
    if (victory && m.type === 'wallet') {
      const name = m.account.name ?? short(m.account.address);
      const t = load<Trophy[]>('bb.trophies', []); t.push({ name, address: m.account.address, chain: m.chain, time: s.t, kills: s.kills, date: Date.now() }); localStorage.setItem('bb.trophies', JSON.stringify(t.slice(-40)));
      sheet.innerHTML = `<canvas width="1200" height="630"></canvas>${again}<button class="btn alt" id="dl">Save card</button><button class="btn alt" id="copy">Copy brag</button></div>`;
      const cv = sheet.querySelector('canvas')!; this.drawCard(cv, name, m.account.balanceEth, s.kills, s.t, g.level);
      $('#dl').onclick = () => { const a = document.createElement('a'); a.download = `block-brawl-${name}.png`; a.href = cv.toDataURL('image/png'); a.click(); };
      $('#copy').onclick = () => { navigator.clipboard?.writeText(`I defeated ${name} in Block Brawl — cut down ${s.kills} of their transactions in ${fmtT(s.t)}.`); $('#copy').textContent = 'Copied'; };
    } else {
      const best = load<{ blocks: number; kills: number } | null>('bb.best', null);
      if (!best || s.kills > best.kills) localStorage.setItem('bb.best', JSON.stringify({ blocks: s.blocks, kills: s.kills }));
      const where = m.type === 'wallet' ? `${m.account.name ?? short(m.account.address)} lives to transact another day.` : `You were reorged out of block ${g.block?.number.toLocaleString('en-US') ?? ''}.`;
      sheet.innerHTML = `<h2 class="h">Reorged</h2><div class="sub">${where}${top ? `<br>You cut down ${top}.` : ''}</div>${rows}${again}</div>`;
    }
    $('#again').onclick = () => { if (this.last) g.start(this.last); }; $('#home').onclick = () => g.toMenu();
    el.classList.remove('hide');
  }
  private drawCard(cv: HTMLCanvasElement, name: string, bal: number, kills: number, time: number, level: number) {
    const x = cv.getContext('2d')!, W = 1200, H = 630;
    x.fillStyle = '#efe4c8'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(120,95,50,${Math.random() * 0.07})`; x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 14, 1); }
    const sky = x.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#1f4e79'); sky.addColorStop(1, 'rgba(31,78,121,0)'); x.fillStyle = sky; x.fillRect(0, 0, W, 200);
    x.fillStyle = '#b3252a'; x.beginPath(); x.arc(930, 300, 190, 0, 7); x.fill();
    x.fillStyle = '#1f4e79'; x.strokeStyle = '#1c1a1f'; x.lineWidth = 6;
    x.beginPath(); x.moveTo(600, 630); x.lineTo(840, 330); x.quadraticCurveTo(900, 300, 960, 330); x.lineTo(1200, 600); x.lineTo(1200, 630); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#f7f1e3'; x.beginPath(); x.moveTo(790, 393); x.lineTo(840, 330); x.quadraticCurveTo(900, 300, 960, 330); x.lineTo(1012, 395); x.lineTo(975, 372); x.lineTo(940, 410); x.lineTo(900, 368); x.lineTo(858, 412); x.lineTo(826, 372); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#1c1a1f'; x.font = '400 46px "Reggae One", serif'; x.textBaseline = 'alphabetic'; x.fillText('BLOCK BRAWL', 60, 96);
    x.fillStyle = '#b3252a'; x.font = '400 120px "Reggae One", serif'; x.fillText('DEFEATED', 54, 250);
    x.fillStyle = '#1c1a1f'; x.font = '400 84px "Reggae One", serif'; x.fillText(name, 60, 356, 760);
    x.font = '700 30px "Shippori Mincho B1", serif'; x.fillText(`${fmtEth(bal)} ETH wallet · ${kills} transactions cut down`, 62, 420, 700);
    x.fillText(`in ${fmtT(time)} · reached level ${level}`, 62, 464);
    x.save(); x.translate(1085, 120); x.rotate(0.08); x.fillStyle = '#b3252a'; x.fillRect(-58, -84, 116, 168); x.strokeStyle = '#efe4c8'; x.lineWidth = 5; x.strokeRect(-48, -74, 96, 148); x.fillStyle = '#efe4c8'; x.font = '400 64px "Reggae One", serif'; x.textAlign = 'center'; x.fillText('討', 0, -8); x.fillText('伐', 0, 60); x.restore();
    x.strokeStyle = '#1c1a1f'; x.lineWidth = 12; x.strokeRect(6, 6, W - 12, H - 12);
    x.font = '700 22px "Shippori Mincho B1", serif'; x.fillStyle = '#1c1a1f'; x.fillText('Every wave is a real block. Every enemy is a real transaction.', 62, 582);
  }
}
