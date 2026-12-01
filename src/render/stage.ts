import * as THREE from 'three';
import { Printer, shared } from './print';
import { P } from '../palette';

export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera: THREE.PerspectiveCamera; printer: Printer;
  shake = 0; private shakeV = new THREE.Vector3();
  target = new THREE.Vector3(); camPos = new THREE.Vector3(0, 30, 26); zoom = 1;
  w = 1; h = 1;
  constructor(canvas: HTMLCanvasElement) {
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(P.prussian);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 3000);
    this.printer = new Printer(this.renderer);
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth; this.h = innerHeight;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.printer.resize(Math.round(this.w * dpr), Math.round(this.h * dpr));
  }
  addShake(a: number) { this.shake = Math.min(1.6, this.shake + a); }
  /** Chase camera: fixed heading, looking north and down at the brawl. */
  follow(x: number, z: number, dt: number, snap = false) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 7);
    this.target.x += (x - this.target.x) * k; this.target.z += (z - this.target.z) * k;
    const s = this.shake * this.shake;
    this.shakeV.set((Math.random() - 0.5) * s * 1.6, (Math.random() - 0.5) * s * 1.2, (Math.random() - 0.5) * s * 1.6);
    this.camera.position.set(this.target.x, 0, this.target.z).addScaledVector(this.camPos, this.zoom).add(this.shakeV);
    this.camera.lookAt(this.target.x + this.shakeV.x * 0.5, 1.0, this.target.z - 1.5 + this.shakeV.z * 0.5);
    this.shake = Math.max(0, this.shake - dt * 3.2);
  }
  render(time: number) {
    shared.uTime.value = time;
    shared.uLineK.value = 0.0026 * 2 * Math.tan(this.camera.fov * Math.PI / 360) / 0.65;
    this.printer.render(this.scene, this.camera);
  }
}
