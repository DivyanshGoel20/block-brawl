import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const CHARS = ['Knight', 'Barbarian', 'Mage', 'Rogue_Hooded', 'Skeleton_Minion', 'Skeleton_Warrior', 'Skeleton_Rogue', 'Skeleton_Mage'] as const;
export type CharName = typeof CHARS[number];
export const assets = { chars: new Map<string, THREE.Object3D>(), clips: new Map<string, THREE.AnimationClip>(), props: new Map<string, THREE.Object3D>(), ramp: null as unknown as THREE.DataTexture };

function toon(src: THREE.Material): THREE.MeshToonMaterial {
  const s = src as THREE.MeshStandardMaterial;
  const m = new THREE.MeshToonMaterial({ map: s.map, gradientMap: assets.ramp, side: s.side, transparent: s.transparent, alphaTest: s.alphaTest });
  m.name = s.name; return m;
}
export async function loadAssets(onProgress: (f: number) => void) {
  // four-band cel ramp
  const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  assets.ramp = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); assets.ramp.minFilter = assets.ramp.magFilter = THREE.NearestFilter; assets.ramp.needsUpdate = true;
  const loader = new GLTFLoader(); let done = 0; const total = CHARS.length + 1;
  const base = import.meta.env.BASE_URL + 'assets/';
  const mats = new Map<THREE.Material, THREE.Material>();
  const fix = (o: THREE.Object3D, shadow: boolean) => o.traverse(c => {
    const m = c as THREE.Mesh; if (!m.isMesh) return;
    m.castShadow = shadow; m.receiveShadow = !shadow; m.frustumCulled = false;
    const src = m.material as THREE.Material; let t = mats.get(src); if (!t) { t = toon(src); mats.set(src, t); } m.material = t;
  });
  await Promise.all([
    ...CHARS.map(async n => {
      const g = await loader.loadAsync(base + n + '.glb'); fix(g.scene, true); assets.chars.set(n, g.scene);
      // the Knight carries the adventurer clips, the Minion the skeleton clips; both rigs share bone names
      for (const c of g.animations) assets.clips.set((n.startsWith('Skeleton') ? 'S:' : 'A:') + c.name, c);
      onProgress(++done / total);
    }),
    (async () => { const g = await loader.loadAsync(base + 'props.glb'); fix(g.scene, false); for (const c of [...g.scene.children]) assets.props.set(c.name, c); onProgress(++done / total); })(),
  ]);
}
export function prop(name: string): THREE.Object3D { const p = assets.props.get(name); if (!p) throw new Error('no prop ' + name); const c = p.clone(true); c.position.set(0, 0, 0); return c; }

/** One animated character: a clone of a rigged model with its own mixer and its own material (for hit flashes / tints). */
export class Actor {
  root = new THREE.Group(); model: THREE.Object3D; mixer: THREE.AnimationMixer; mat: THREE.MeshToonMaterial; cur = ''; private acts = new Map<string, THREE.AnimationAction>(); private pre: string;
  bones = new Map<string, THREE.Object3D>(); private flashV = 0; private tint = new THREE.Color(0, 0, 0);
  constructor(public name: CharName) {
    this.model = skClone(assets.chars.get(name)!); this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model); this.pre = name.startsWith('Skeleton') ? 'S:' : 'A:';
    let mat: THREE.MeshToonMaterial | null = null;
    this.model.traverse(c => { this.bones.set(c.name, c); const m = c as THREE.Mesh; if (m.isMesh) { if (!mat) mat = (m.material as THREE.MeshToonMaterial).clone(); m.material = mat; } });
    this.mat = mat!;
  }
  /** show only these optional parts (weapons, shields, hats…); body parts always stay */
  gear(show: string[], hide: string[]) { for (const n of hide) { const o = this.bones.get(n); if (o) o.visible = false; } for (const n of show) { const o = this.bones.get(n); if (o) o.visible = true; } }
  attach(propName: string, bone: 'handslotr' | 'handslotl', rot: [number, number, number] = [0, 0, 0]) { const p = prop(propName); p.traverse(c => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } }); p.rotation.set(...rot); this.bones.get(bone)?.add(p); return p; }
  has(name: string) { return assets.clips.has(this.pre + name) || assets.clips.has('A:' + name); }
  private act(name: string) {
    let a = this.acts.get(name);
    if (!a) { const clip = assets.clips.get(this.pre + name) ?? assets.clips.get('A:' + name) ?? assets.clips.get('S:' + name); if (!clip) throw new Error('no clip ' + name); a = this.mixer.clipAction(clip); this.acts.set(name, a); }
    return a;
  }
  dur(name: string) { return this.act(name).getClip().duration; }
  /** cross-fade to a looping or one-shot clip; returns its duration at this speed */
  play(name: string, o: { loop?: boolean; fade?: number; speed?: number; restart?: boolean } = {}) {
    const a = this.act(name), loop = o.loop ?? true, speed = o.speed ?? 1;
    if (this.cur === name && !o.restart) { a.timeScale = speed; return a.getClip().duration / speed; }
    const prev = this.cur ? this.acts.get(this.cur) : null;
    a.reset(); a.timeScale = speed; a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = !loop; a.enabled = true; a.setEffectiveWeight(1);
    if (prev && prev !== a) { a.crossFadeFrom(prev, o.fade ?? 0.12, false); } else if (prev === a) { /* restart */ } a.play();
    this.cur = name; return a.getClip().duration / speed;
  }
  time() { return this.cur ? this.acts.get(this.cur)!.time : 0; }
  setTint(c: number, amount: number) { this.tint.set(c).multiplyScalar(amount); this.mat.emissive.copy(this.tint); }
  flash(v = 1) { this.flashV = v; }
  update(dt: number) {
    this.mixer.update(dt);
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 6); this.mat.emissive.copy(this.tint).addScalar(this.flashV * 0.55); if (this.flashV === 0) this.mat.emissive.copy(this.tint); }
  }
  dispose() { this.mixer.stopAllAction(); this.root.removeFromParent(); this.mat.dispose(); }
}
