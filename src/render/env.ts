import * as THREE from 'three';
import { P, css, rgb } from '../palette';
import { Batch, inkMesh, mulberry, shared } from './print';
import * as M from './models';

export const ARENA_R = 44;
const PAGE_HALF = ARENA_R + 3;
const v3 = (h: number) => `vec3(${rgb(h).map(v => v.toFixed(3)).join(',')})`;

export interface PageInfo { chain: string; number: number; hashes: string[]; title?: string; }

export class Env {
  group = new THREE.Group();
  pageCanvas = document.createElement('canvas'); pageTex: THREE.CanvasTexture;
  ground: THREE.Mesh; slabPivot = new THREE.Group(); slabTop: THREE.Mesh; slabTopCanvas = document.createElement('canvas'); slabTopTex: THREE.CanvasTexture;
  waves: Batch; waveData: { a: number; r: number; s: number; ph: number }[] = [];
  mist: THREE.Mesh[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();

  constructor() {
    this.pageCanvas.width = this.pageCanvas.height = 2048;
    this.pageTex = new THREE.CanvasTexture(this.pageCanvas);
    this.pageTex.colorSpace = THREE.NoColorSpace; this.pageTex.anisotropy = 8;
    this.paintPage({ chain: 'ethereum', number: 0, hashes: [] });

    // island + sea in one shader
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { tPage: { value: this.pageTex }, uTime: shared.uTime, uR: { value: ARENA_R }, uHalf: { value: PAGE_HALF } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tPage; uniform float uTime, uR, uHalf; varying vec3 vW;
        vec3 seigaiha(vec2 p, float tt){
          float h = 0.25; float j0 = floor(p.y / h); float d = 2.0; float row = 0.0;
          for(int k = -1; k <= 2; k++){
            float j = j0 + float(k);
            float ox = mod(j, 2.0) * 0.5;
            vec2 c = vec2(floor(p.x - ox + 0.5) + ox, j * h);
            float dd = length(p - c);
            if(dd < 0.5){ d = dd; row = j; break; }
          }
          float t = d / 0.5;
          float band = floor(t * 4.0 - tt);
          float f = fract(t * 4.0 - tt);
          vec3 a = ${v3(P.prussian)}, b = ${v3(P.prussianLight)};
          vec3 c = mod(band, 2.0) < 0.5 ? a : mix(a, b, 0.75);
          if(t > 0.9) c = ${v3(P.prussianDeep)};
          if(f < 0.12 && t < 0.9) c = ${v3(P.prussianPale)};
          return c;
        }
        void main(){
          vec2 p = vW.xz; float r = length(p); float th = atan(p.y, p.x);
          float shore = uR + sin(th * 5.0) * 0.9 + sin(th * 11.0 + 1.3) * 0.45 + sin(th * 23.0) * 0.2;
          vec3 c;
          if(r < shore){
            vec2 uv = vec2(p.x / (2.0 * uHalf) + 0.5, 0.5 - p.y / (2.0 * uHalf));
            c = texture2D(tPage, uv).rgb;
            float e = shore - r;
            c = mix(c, ${v3(P.paperShade)}, smoothstep(2.2, 0.0, e) * 0.7);
            if(e < 0.14) c = ${v3(P.sumi)};
          } else {
            float d = r - shore;
            float tt = floor(uTime * 3.0) / 3.0;
            float foam = 1.1 + sin(th * 46.0 + tt * 2.0) * 0.4 + sin(th * 17.0 - tt) * 0.3 + sin(tt * 1.7) * 0.25;
            float foam2 = foam + 2.2 + sin(th * 31.0 - tt * 1.3) * 0.5;
            if(d < foam) c = ${v3(P.white)};
            else if(d < foam + 0.16) c = ${v3(P.prussianDeep)};
            else {
              c = seigaiha(p / 5.5, floor(uTime * 2.0) * 0.25);
              if(d > foam2 && d < foam2 + 0.3) c = ${v3(P.white)};
              c = mix(c, ${v3(P.prussianPale)}, smoothstep(140.0, 700.0, r) * 0.85);
            }
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    this.group.add(this.ground);

    // sky: paper at the horizon, a hand-wiped prussian band at the very top
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(${v3(P.paper)}, ${v3(P.prussianPale)}, smoothstep(0.02, 0.3, h)); c = mix(c, ${v3(P.prussian)}, smoothstep(0.34, 0.5, h)); c = mix(c, ${v3(P.prussianDeep)}, smoothstep(0.5, 0.75, h)); c = mix(c, ${v3(P.pink)}, smoothstep(0.1, 0.0, h) * 0.5); gl_FragColor = vec4(c,1.0); }`,
    }));
    this.group.add(sky);

    // far scenery (seen from the title camera)
    const sun = new THREE.Mesh(new THREE.CircleGeometry(95, 48), new THREE.MeshBasicMaterial({ color: P.beni }));
    sun.position.set(-150, 150, -900); this.group.add(sun);
    const fj = inkMesh(M.fuji(), { line: 0.6 }); fj.scale.set(260, 250, 260); fj.position.set(170, -2, -820); this.group.add(fj);
    const r = mulberry(11);
    for (let i = 0; i < 16; i++) {
      const mb = inkMesh(M.mistBand(8 + r() * 12), { line: 0.5 });
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6, d = 300 + r() * 420;
      mb.position.set(Math.cos(a) * d, 12 + r() * 110, Math.sin(a) * d);
      const sc = 9 + r() * 14; mb.scale.set(sc, sc * 0.9, sc); mb.rotation.y = -a - Math.PI / 2;
      mb.userData.ph = r() * 6; mb.userData.x = mb.position.x;
      this.mist.push(mb); this.group.add(mb);
    }
    // itsukushima-style gate standing in the water to the north
    const gate = inkMesh(M.torii(), { line: 1.3 }); gate.position.set(0, -0.6, -(ARENA_R + 13)); gate.scale.setScalar(1.7); this.group.add(gate);
    // rock islets with pines around the shore
    const rocks = new Batch(M.rock(4), 40).addTo(this.group), rocks2 = new Batch(M.rock(9, P.sumiSoft, P.stoneDark), 40).addTo(this.group);
    const pines = [new Batch(M.pine(2), 20).addTo(this.group), new Batch(M.pine(5), 20).addTo(this.group), new Batch(M.pine(8), 20).addTo(this.group)];
    const lamps = new Batch(M.toro(false)[0], 12).addTo(this.group);
    rocks.begin(); rocks2.begin(); pines.forEach(b => b.begin()); lamps.begin();
    for (let i = 0; i < 13; i++) {
      const a = i / 13 * Math.PI * 2 + 0.35 + (r() - 0.5) * 0.2, d = ARENA_R + 7 + r() * 9;
      if (Math.abs(Math.sin(a) + 1) < 0.08) continue; // keep the gate clear
      const x = Math.cos(a) * d, z = Math.sin(a) * d, sc = 2.2 + r() * 2.6;
      rocks.push(this.trs(x, 0, z, 0, r() * 6, 0, sc * 1.4, sc, sc * 1.2));
      rocks2.push(this.trs(x + sc * 1.3, 0, z + (r() - 0.5) * 3, 0, r() * 6, 0, sc * 0.7, sc * 0.6, sc * 0.7));
      if (r() > 0.25) pines[i % 3].push(this.trs(x, sc * 0.75, z, 0, r() * 6, 0, 1.5 + r() * 0.7, 1.5 + r() * 0.7, 1.5 + r() * 0.7));
    }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; lamps.push(this.trs(Math.cos(a) * (ARENA_R - 1.6), 0, Math.sin(a) * (ARENA_R - 1.6), 0, -a + Math.PI / 2, 0, 1.25, 1.25, 1.25)); }
    rocks.end(); rocks2.end(); pines.forEach(b => b.end()); lamps.end();

    // Hokusai crests rolling toward the shore
    this.waves = new Batch(M.wave(7), 40, { line: 1.3 }).addTo(this.group);
    for (let i = 0; i < 26; i++) this.waveData.push({ a: i / 26 * Math.PI * 2 + r() * 0.2, r: ARENA_R + 16 + r() * 60 + (i % 3) * 18, s: 1.6 + r() * 2.6, ph: r() * 6 });

    // the woodblock itself: hinged on the north shore, slams the whole page
    const S = PAGE_HALF * 2 + 4, T = 7;
    const slab = inkMesh(M.woodblock(S, T), { line: 1.5 }); slab.position.set(0, 0, S / 2);
    this.slabTopCanvas.width = this.slabTopCanvas.height = 1024;
    this.slabTopTex = new THREE.CanvasTexture(this.slabTopCanvas); this.slabTopTex.colorSpace = THREE.NoColorSpace;
    this.slabTop = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.slabTopTex }));
    this.slabTop.position.set(0, T + 0.02, S / 2);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(S * 0.94, S * 0.94).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.pageTex, color: 0x6a4038 }));
    under.position.set(0, -0.27, S / 2); under.scale.x = -1; (under.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
    this.slabPivot.add(slab, this.slabTop, under);
    this.slabPivot.position.set(0, 0.02, -(PAGE_HALF + 2)); this.slabPivot.visible = false;
    this.group.add(this.slabPivot);
    this.paintSlab('BLOCK BRAWL', '');
  }
  private trs(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number) {
    this.e.set(rx, ry, rz); this.q.setFromEuler(this.e); return this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz));
  }
  /** angle 0 = flat on the page, 1 = standing open */
  setSlab(open: number, visible: boolean) { this.slabPivot.visible = visible; this.slabPivot.rotation.x = -open * 1.85; }

  update(t: number) {
    const tt = Math.floor(t * 8) / 8;
    this.waves.begin();
    for (const w of this.waveData) {
      const cyc = ((tt * 0.07 + w.ph) % 1), rr = w.r - cyc * 9;
      const x = Math.cos(w.a) * rr, z = Math.sin(w.a) * rr;
      const rise = Math.sin(cyc * Math.PI);
      this.waves.push(this.trs(x, -1.6 * w.s * (1 - rise), z, 0, Math.atan2(-x, -z), 0, w.s, w.s * (0.5 + rise * 0.6), w.s));
    }
    this.waves.end();
    for (const m of this.mist) m.position.x = m.userData.x + Math.sin(t * 0.05 + m.userData.ph) * 30;
  }

  paintSlab(line1: string, line2: string) {
    const c = this.slabTopCanvas, x = c.getContext('2d')!, S = c.width;
    x.fillStyle = css(P.wood); x.fillRect(0, 0, S, S);
    const r = mulberry(5);
    for (let i = 0; i < 260; i++) {
      x.strokeStyle = r() > 0.5 ? 'rgba(94,59,39,0.35)' : 'rgba(210,160,110,0.25)'; x.lineWidth = 1 + r() * 3;
      const y = r() * S; x.beginPath(); x.moveTo(0, y);
      for (let k = 1; k <= 8; k++) x.lineTo(k * S / 8, y + Math.sin(k * 0.9 + i) * 10 + (r() - 0.5) * 6);
      x.stroke();
    }
    for (let i = 0; i < 5; i++) { const cx = r() * S, cy = r() * S; for (let k = 1; k < 7; k++) { x.strokeStyle = 'rgba(94,59,39,0.3)'; x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, k * 14, k * 6, 0, 0, 7); x.stroke(); } }
    x.fillStyle = 'rgba(40,24,18,0.82)'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '400 150px "Reggae One", "Zen Antique", serif'; x.fillText(line1, S / 2, S * 0.44, S * 0.9);
    x.font = '400 64px "Zen Antique", serif'; x.fillText(line2, S / 2, S * 0.6, S * 0.9);
    x.strokeStyle = 'rgba(40,24,18,0.7)'; x.lineWidth = 10; x.strokeRect(60, 60, S - 120, S - 120);
    this.slabTopTex.needsUpdate = true;
  }

  /** The floor is the block's ledger page: every transaction hash written as a column of the scroll. */
  paintPage(info: PageInfo) {
    const c = this.pageCanvas, x = c.getContext('2d')!, S = c.width, r = mulberry(info.number || 1);
    x.fillStyle = css(P.paper); x.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) {
      x.fillStyle = r() > 0.5 ? 'rgba(201,183,141,0.10)' : 'rgba(255,250,235,0.14)';
      x.beginPath(); x.ellipse(r() * S, r() * S, 30 + r() * 170, 20 + r() * 120, r() * 3, 0, 7); x.fill();
    }
    const cx = S / 2, u = S / (PAGE_HALF * 2);
    // hash columns
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 24px "Shippori Mincho B1", serif';
    const cols = 30, gap = S / cols;
    for (let k = 0; k < cols; k++) {
      const h = info.hashes.length ? info.hashes[k % info.hashes.length] : '';
      const px = gap * (k + 0.5);
      x.strokeStyle = 'rgba(140,90,60,0.16)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px + gap / 2, 0); x.lineTo(px + gap / 2, S); x.stroke();
      x.fillStyle = 'rgba(60,50,48,0.22)';
      for (let i = 0; i < h.length; i++) x.fillText(h[i], px, 150 + i * 27);
    }
    // registration rings
    for (const [rr, a, w] of [[ARENA_R - 4, 0.3, 5], [ARENA_R - 4.6, 0.3, 2], [20, 0.12, 3]] as const) { x.strokeStyle = `rgba(179,37,42,${a})`; x.lineWidth = w; x.beginPath(); x.arc(cx, cx, rr * u, 0, 7); x.stroke(); }
    // seal with the block number
    if (info.number) {
      x.save(); x.translate(cx, cx);
      x.fillStyle = 'rgba(179,37,42,0.20)'; x.strokeStyle = 'rgba(179,37,42,0.42)'; x.lineWidth = 12;
      const w = 15 * u, h = 5.4 * u;
      x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 22); x.fill(); x.stroke();
      x.fillStyle = 'rgba(150,25,30,0.62)'; x.font = '400 92px "Reggae One", "Zen Antique", serif';
      x.fillText((info.title ?? '#' + info.number.toLocaleString('en-US')), 0, 8, w * 0.9);
      x.font = '700 30px "Shippori Mincho B1", serif'; x.fillStyle = 'rgba(150,25,30,0.6)';
      x.fillText(info.chain.toUpperCase() + ' · ' + info.hashes.length + ' TX', 0, h / 2 + 34);
      x.restore();
    }
    this.pageTex.needsUpdate = true;
  }
}
