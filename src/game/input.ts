import * as THREE from 'three';
export class Input {
  keys = new Set<string>(); pressed = new Set<string>(); mx = 0; my = 0; lmb = false; rmb = false; rmbHit = false; lmbHit = false;
  world = new THREE.Vector3(); private ray = new THREE.Raycaster(); private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1); private ndc = new THREE.Vector2();
  constructor(el: HTMLElement) {
    addEventListener('keydown', e => { if (e.repeat) return; if ((e.target as HTMLElement)?.tagName === 'INPUT') return; this.keys.add(e.code); this.pressed.add(e.code); if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = false; });
    addEventListener('mousemove', e => { this.mx = e.clientX; this.my = e.clientY; });
    el.addEventListener('mousedown', e => { if (e.button === 0) { this.lmb = true; this.lmbHit = true; } if (e.button === 2) { this.rmb = true; this.rmbHit = true; } });
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; if (e.button === 2) this.rmb = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    this.mx = innerWidth / 2; this.my = innerHeight * 0.3;
  }
  /** where the cursor touches the page (at sword height) */
  aim(cam: THREE.Camera) { this.ndc.set(this.mx / innerWidth * 2 - 1, -(this.my / innerHeight) * 2 + 1); this.ray.setFromCamera(this.ndc, cam); this.ray.ray.intersectPlane(this.plane, this.world); return this.world; }
  endFrame() { this.pressed.clear(); this.rmbHit = false; this.lmbHit = false; }
}
