/** Keyboard + pointer-locked mouse look. */
export class Input {
  keys = new Set<string>(); pressed = new Set<string>(); lmb = false; rmb = false; lmbHit = false; rmbHit = false; rmbUp = false;
  dx = 0; dy = 0; locked = false; wantLock = false; free = false; onFail: (() => void) | null = null;
  constructor(public el: HTMLElement) {
    addEventListener('keydown', e => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.repeat) return; this.keys.add(e.code); this.pressed.add(e.code); if (['Space', 'Tab', 'KeyQ', 'KeyE'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = false; });
    addEventListener('mousemove', e => { if (this.locked || this.free) { this.dx += e.movementX; this.dy += e.movementY; } });
    el.addEventListener('mousedown', e => { if (!this.locked && this.wantLock) { this.lock(); return; } if (e.button === 0) { this.lmb = true; this.lmbHit = true; } if (e.button === 2) { this.rmb = true; this.rmbHit = true; } });
    addEventListener('mouseup', e => { if (e.button === 0) this.lmb = false; if (e.button === 2) { if (this.rmb) this.rmbUp = true; this.rmb = false; } });
    addEventListener('contextmenu', e => e.preventDefault());
    // some browsers refuse mouse capture; fall back to plain mouse movement instead of leaving the game stuck on pause
    document.addEventListener('pointerlockerror', () => { this.free = true; this.onFail?.(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; if (!this.locked) { this.lmb = this.rmb = false; this.keys.clear(); } });
  }
  lock() { try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => { }); } catch { /* headless */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  endFrame() { this.pressed.clear(); this.lmbHit = this.rmbHit = this.rmbUp = false; this.dx = this.dy = 0; }
}
