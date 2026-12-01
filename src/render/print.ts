import * as THREE from 'three';
import { P, rgb } from '../palette';

export const shared = {
  uSun: { value: new THREE.Vector3(-0.45, 0.8, 0.4).normalize() },
  uLineK: { value: 0.0022 },   // outline width as a fraction of view height at unit depth
  uTime: { value: 0 },
};

const VERT_COMMON = /* glsl */`
#ifdef USE_INSTANCING
  attribute vec4 iFx;
#else
  uniform vec4 uFx;
#endif
`;

/** Flat pigment + one hard shade band + per-instance flash / ink-over. iFx = (flash, ink, unused, unused). */
export function printMaterial(opts: { side?: THREE.Side; transparent?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexColors: true, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent,
    uniforms: { uSun: shared.uSun, uFx: { value: new THREE.Vector4(0, 0, 0, 0) }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uAlpha: { value: 1 } },
    vertexShader: /* glsl */`
      ${VERT_COMMON}
      varying vec3 vCol; varying vec3 vN; varying vec4 vFx;
      void main(){
        vCol = color;
        #ifdef USE_INSTANCING
          vFx = iFx;
          mat4 mm = modelMatrix * instanceMatrix;
        #else
          vFx = uFx;
          mat4 mm = modelMatrix;
        #endif
        vN = normalize(mat3(mm) * normal);
        gl_Position = projectionMatrix * viewMatrix * mm * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform vec3 uTint; uniform float uAlpha;
      varying vec3 vCol; varying vec3 vN; varying vec4 vFx;
      void main(){
        vec3 n = normalize(vN);
        #ifdef DOUBLE_SIDED
          if(!gl_FrontFacing) n = -n;
        #endif
        float lit = smoothstep(-0.12, -0.06, dot(n, uSun));
        vec3 c = vCol * uTint * mix(vec3(0.70, 0.72, 0.84), vec3(1.0), lit);
        c = mix(c, vec3(${rgb(P.sumi).map(v => v.toFixed(3)).join(',')}), clamp(vFx.y, 0.0, 1.0));
        c = mix(c, vec3(0.99, 0.97, 0.90), clamp(vFx.x, 0.0, 1.0));
        gl_FragColor = vec4(c, uAlpha);
      }`,
  });
}

/** Inverted-hull sumi line with a hand-carved wobble in its width. */
export function outlineMaterial(width = 1, color = P.sumi): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uLineK: shared.uLineK, uW: { value: width }, uCol: { value: new THREE.Color(color) }, uFx: { value: new THREE.Vector4() } },
    vertexShader: /* glsl */`
      ${VERT_COMMON}
      attribute vec3 oNormal; uniform float uLineK; uniform float uW;
      varying float vFlash;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
      void main(){
        #ifdef USE_INSTANCING
          mat4 mm = modelMatrix * instanceMatrix; vFlash = iFx.x;
        #else
          mat4 mm = modelMatrix; vFlash = uFx.x;
        #endif
        vec4 mv = viewMatrix * mm * vec4(position, 1.0);
        vec3 n = normalize(mat3(viewMatrix) * mat3(mm) * oNormal);
        float wob = 0.7 + 0.6 * h(floor(position * 5.0));
        float w = uW * uLineK * max(4.0, -mv.z) * wob;
        mv.xyz += n * w;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; varying float vFlash;
      void main(){ gl_FragColor = vec4(mix(uCol, vec3(0.75, 0.16, 0.12), clamp(vFlash, 0.0, 1.0) * 0.8), 1.0); }`,
  });
}

const MAT = printMaterial(), MAT2 = printMaterial({ side: THREE.DoubleSide }), OUT = outlineMaterial(1), OUT_THICK = outlineMaterial(1.5);

/** A single (non-instanced) printed mesh with its ink line. Each gets its own uFx so it can flash. */
export function inkMesh(geo: THREE.BufferGeometry, o: { double?: boolean; line?: number; own?: boolean } = {}): THREE.Mesh {
  let mat = o.double ? MAT2 : MAT, out = (o.line ?? 1) > 1.2 ? OUT_THICK : OUT;
  if (o.own) { mat = printMaterial({ side: o.double ? THREE.DoubleSide : THREE.FrontSide }); out = outlineMaterial(o.line ?? 1); }
  const m = new THREE.Mesh(geo, mat);
  if ((o.line ?? 1) > 0) { const ol = new THREE.Mesh(geo, out); ol.name = 'outline'; m.add(ol); }
  return m;
}

const _z = new THREE.Matrix4().makeScale(0, 0, 0);
/** Instanced printed part: colour mesh + ink hull sharing one matrix buffer and one iFx buffer. */
export class Batch {
  mesh: THREE.InstancedMesh; line: THREE.InstancedMesh; fx: THREE.InstancedBufferAttribute; n = 0;
  constructor(geo: THREE.BufferGeometry, public cap: number, o: { double?: boolean; line?: number } = {}) {
    const g = geo.clone();
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.fx.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iFx', this.fx);
    this.mesh = new THREE.InstancedMesh(g, o.double ? MAT2 : MAT, cap);
    this.line = new THREE.InstancedMesh(g, (o.line ?? 1) > 1.2 ? OUT_THICK : OUT, cap);
    this.line.instanceMatrix = this.mesh.instanceMatrix;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = this.line.frustumCulled = false;
    this.mesh.count = this.line.count = 0;
    if ((o.line ?? 1) <= 0) this.line.visible = false;
  }
  addTo(s: THREE.Object3D) { s.add(this.mesh, this.line); return this; }
  begin() { this.n = 0; }
  push(m: THREE.Matrix4, flash = 0, ink = 0) {
    if (this.n >= this.cap) return;
    m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    const a = this.fx.array as Float32Array; a[this.n * 4] = flash; a[this.n * 4 + 1] = ink;
    this.n++;
  }
  end() {
    this.mesh.count = this.line.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true; this.fx.needsUpdate = true;
  }
}

// ---------- paper + post ----------
function paperTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d')!;
  // R: fibre/mottle multiplier, G: woodgrain streaks, B: speckle
  const img = x.createImageData(S, S), d = img.data;
  const rnd = mulberry(7);
  const blot = new Float32Array(S * S);
  // low-frequency mottle via summed random blobs
  for (let i = 0; i < 900; i++) {
    const cx = rnd() * S, cy = rnd() * S, r = 20 + rnd() * 90, a = (rnd() - 0.5) * 0.5;
    const x0 = Math.floor(cx - r), y0 = Math.floor(cy - r);
    for (let yy = y0; yy < cy + r; yy++) for (let xx = x0; xx < cx + r; xx++) {
      const dd = Math.hypot(xx - cx, yy - cy) / r; if (dd >= 1) continue;
      blot[((yy + S) % S) * S + ((xx + S) % S)] += a * (1 - dd * dd);
    }
  }
  for (let y = 0; y < S; y++) {
    let streak = 0;
    for (let xx = 0; xx < S; xx++) {
      const i = (y * S + xx) * 4;
      streak = streak * 0.97 + (rnd() - 0.5) * 0.06;
      d[i] = 128 + clampN(blot[y * S + xx] * 90 + (rnd() - 0.5) * 26, -127, 127);
      d[i + 1] = 128 + clampN(streak * 420 + Math.sin(y * 0.9 + Math.sin(xx * 0.01) * 6) * 18, -127, 127);
      d[i + 2] = rnd() > 0.9965 ? 255 : 0;
      d[i + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  // long paper fibres
  for (let i = 0; i < 1500; i++) {
    const px = rnd() * S, py = rnd() * S, a = rnd() * Math.PI, l = 8 + rnd() * 40;
    x.strokeStyle = rnd() > 0.5 ? 'rgba(255,128,0,0.10)' : 'rgba(40,128,0,0.10)';
    x.lineWidth = 0.6 + rnd();
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 8, py + Math.sin(a) * l * 0.5 + (rnd() - 0.5) * 8, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}
export function mulberry(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Renders the scene to a target, then "prints" it: key-block misregistration, pigment mottle, wood grain, paper. */
export class Printer {
  rt: THREE.WebGLRenderTarget; quad: THREE.Mesh; cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); qs = new THREE.Scene();
  u = {
    tScene: { value: null as THREE.Texture | null }, tPaper: { value: paperTexture() }, uRes: { value: new THREE.Vector2(1, 1) },
    uStark: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uVig: { value: 1 }, uFocus: { value: 0 },
  };
  constructor(public r: THREE.WebGLRenderer) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: true, type: THREE.UnsignedByteType });
    this.rt.texture.colorSpace = THREE.NoColorSpace;
    this.u.tScene.value = this.rt.texture;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D tScene, tPaper; uniform vec2 uRes; uniform float uStark, uHurt, uFade, uFlash, uVig, uFocus;
        varying vec2 vUv;
        float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
        void main(){
          vec2 px = 1.0 / uRes;
          vec3 key = texture2D(tScene, vUv).rgb;
          // colour blocks sit a hair off the key block, like a hand-registered print
          vec2 off = vec2(1.6, -1.1) * px * (uRes.y / 900.0);
          vec3 col = texture2D(tScene, vUv + off).rgb;
          float kd = lum(key), cd = lum(col);
          vec3 c = (kd < 0.2 || cd < 0.2) ? key : col;
          vec2 puv = gl_FragCoord.xy / 1024.0 * (900.0 / uRes.y) * 1.3;
          vec3 pap = texture2D(tPaper, puv).rgb;
          vec3 paper = vec3(0.937, 0.894, 0.784);
          float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
          float inked = clamp(sat * 1.6 + (1.0 - lum(c)) * 0.9, 0.0, 1.0);
          // uneven pigment: paper shows through in blotches and along the grain of the block
          float thin = (pap.r - 0.5) * 0.55 + (pap.g - 0.5) * 0.5;
          c = mix(c, paper, clamp(thin, -0.05, 0.3) * inked * 0.55);
          c *= 1.0 + (pap.r - 0.5) * 0.16;
          c = mix(c, c * vec3(0.55, 0.47, 0.38), pap.b * 0.5);
          // stark three-block mode (sumi / paper / vermilion) for the finishing move
          if(uStark > 0.001){
            float l = lum(key);
            vec3 s = l < 0.34 ? vec3(0.11, 0.10, 0.12) : (key.r > key.b * 1.5 && key.r > 0.55 && key.g < 0.5 ? vec3(0.85, 0.27, 0.17) : paper * (0.96 + (pap.r - 0.5) * 0.12));
            c = mix(c, s, uStark);
          }
          vec2 q = vUv - 0.5;
          float v = dot(q, q);
          c *= 1.0 - uVig * smoothstep(0.18, 0.62, v) * 0.42;
          c = mix(c, vec3(0.70, 0.13, 0.11), uHurt * smoothstep(0.08, 0.5, v));
          c = mix(c, paper, uFlash);
          c = mix(c, vec3(0.11, 0.10, 0.12), uFade);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    this.quad.frustumCulled = false; this.qs.add(this.quad);
  }
  resize(w: number, h: number) { this.rt.setSize(w, h); this.u.uRes.value.set(w, h); }
  render(scene: THREE.Scene, cam: THREE.Camera) {
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam);
    this.r.setRenderTarget(null); this.r.render(this.qs, this.cam);
  }
}
