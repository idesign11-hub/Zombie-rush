// Original low-poly 3D models. Many characters are written into ONE mesh per frame (1 draw call).
import * as THREE from './vendor/three.js';

function prim(geo, color, x = 0, y = 0, z = 0, limb = null) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  return { p: g.getAttribute('position').array, n: g.getAttribute('normal').array, c: [c.r, c.g, c.b], limb };
}
export const box = (w, h, d, c, x, y, z, limb) => prim(new THREE.BoxGeometry(w, h, d), c, x, y, z, limb);
export const ball = (r, c, x, y, z, limb) => prim(new THREE.SphereGeometry(r, 8, 6), c, x, y, z, limb);
export const cyl = (a, b, h, c, x, y, z, seg = 7) => prim(new THREE.CylinderGeometry(a, b, h, seg), c, x, y, z);
export const cone = (r, h, c, x, y, z, seg = 7) => prim(new THREE.ConeGeometry(r, h, seg), c, x, y, z);

// limb = [pivotHeight, swingSign] ; faces -z (soldiers) — zombies are turned around with yaw
const leg = (x, c) => [box(0.17, 0.5, 0.2, c, x, 0.28, 0, [0.52, Math.sign(x)]), box(0.19, 0.12, 0.28, 0x15181d, x, 0.06, -0.03, [0.52, Math.sign(x)])];

export const SOLDIER = [
  ...leg(-0.13, 0x1d3f7a), ...leg(0.13, 0x1d3f7a),
  box(0.5, 0.5, 0.3, 0x2563c9, 0, 0.78, 0), box(0.4, 0.3, 0.1, 0x17335f, 0, 0.8, -0.19),
  box(0.3, 0.36, 0.16, 0x24344f, 0, 0.8, 0.23),
  ball(0.17, 0xf2c29a, 0, 1.17, 0), ball(0.2, 0x3f93ff, 0, 1.27, 0.02), box(0.46, 0.06, 0.4, 0x8fd0ff, 0, 1.22, 0.03), box(0.16, 0.13, 0.28, 0x8fd0ff, -0.3, 1.0, 0), box(0.16, 0.13, 0.28, 0x8fd0ff, 0.3, 1.0, 0), box(0.3, 0.08, 0.06, 0x56e6ff, 0, 1.2, -0.2),
  box(0.13, 0.13, 0.42, 0x1d4f9e, -0.27, 0.86, -0.18), box(0.13, 0.13, 0.42, 0x1d4f9e, 0.27, 0.86, -0.18),
  box(0.1, 0.13, 0.75, 0x23262b, 0.14, 0.82, -0.52), box(0.07, 0.18, 0.1, 0x23262b, 0.14, 0.7, -0.42),
];

function zombie(skin, shirt, pants, extra = []) {
  return [
    ...leg(-0.14, pants), ...leg(0.14, pants),
    box(0.5, 0.52, 0.3, shirt, 0, 0.8, -0.03), box(0.18, 0.22, 0.03, skin, 0.1, 0.78, -0.19),
    ball(0.25, skin, 0, 1.26, -0.08), box(0.08, 0.07, 0.04, 0xffe23a, -0.09, 1.3, -0.32), box(0.08, 0.07, 0.04, 0xffe23a, 0.09, 1.3, -0.32),
    box(0.18, 0.07, 0.05, 0x3a0d0d, 0, 1.15, -0.3),
    box(0.14, 0.14, 0.62, skin, -0.3, 0.93, -0.36, [0.93, 0.15]), box(0.14, 0.14, 0.62, skin, 0.3, 0.93, -0.36, [0.93, -0.15]),
    ...extra,
  ];
}
export const ZOMBIES = {
  walker: zombie(0x7fae4a, 0x6a5a52, 0x39414d),
  runner: zombie(0xa9c46a, 0xa8432f, 0x2c2c34, [box(0.3, 0.12, 0.3, 0x3b2b1c, 0, 1.49, -0.06)]),
  brute:  zombie(0x5f8f3c, 0x3f4a3a, 0x2a2a2a, [ball(0.24, 0x5f8f3c, -0.36, 1.02, 0), ball(0.24, 0x5f8f3c, 0.36, 1.02, 0), box(0.54, 0.14, 0.34, 0x222222, 0, 0.6, -0.03)]),
  toxic:  zombie(0x9ee83a, 0x385c2a, 0x2d3a24, [ball(0.14, 0xc8ff2e, 0.18, 1.02, 0.12), ball(0.11, 0xc8ff2e, -0.2, 0.86, 0.14), ball(0.08, 0xc8ff2e, -0.12, 1.47, -0.02)]),
  boss:   zombie(0x8a7f8f, 0x23232b, 0x1b1b20, [ball(0.3, 0x8a7f8f, -0.42, 1.03, 0), ball(0.3, 0x8a7f8f, 0.42, 1.03, 0), ball(0.13, 0x66ff55, 0, 0.88, -0.2),
    cone(0.08, 0.3, 0xe8e0c8, -0.45, 1.36, 0), cone(0.08, 0.3, 0xe8e0c8, 0.45, 1.36, 0), cone(0.07, 0.24, 0xe8e0c8, 0, 1.57, -0.05)]),
};
export const BULLET = [box(0.07, 0.07, 0.55, 0xffe58a, 0, 0, 0)];
export const CUBE = [box(1, 1, 1, 0xffffff, 0, 0, 0)];
export const COIN = [prim(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10).rotateX(Math.PI / 2), 0xffc526)];
export const SHADOW = [prim(new THREE.CylinderGeometry(0.42, 0.42, 0.01, 8), 0x05070a)];

export class Batch {
  constructor(maxVerts, material) {
    this.max = maxVerts;
    this.pos = new Float32Array(maxVerts * 3); this.nor = new Float32Array(maxVerts * 3); this.col = new Float32Array(maxVerts * 3);
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) {
      const attr = new THREE.BufferAttribute(a, 3); attr.setUsage(35048); g.setAttribute(k, attr);
    }
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.n = 0;
  }
  begin() { this.n = 0; }
  // o: {s scale, sy, yaw, fall, swing, flash, color:[r,g,b]}
  add(parts, x, y, z, o = {}) {
    const s = o.s ?? 1, sy = o.sy ?? s, sz = o.sz ?? s, yaw = o.yaw || 0, cy = Math.cos(yaw), syw = Math.sin(yaw);
    const fall = o.fall || 0, cf = Math.cos(fall), sf = Math.sin(fall), flash = o.flash || 0, P = this.pos, N = this.nor, C = this.col;
    for (const part of parts) {
      const count = part.p.length / 3;
      if (this.n + count > this.max) return;
      let cl = 1, sl = 0, pivot = 0;
      if (part.limb && o.swing !== undefined) { const a = o.swing * part.limb[1]; cl = Math.cos(a); sl = Math.sin(a); pivot = part.limb[0]; }
      const col = o.color || part.c;
      const r = col[0] + (1 - col[0]) * flash, g = col[1] + (1 - col[1]) * flash, b = col[2] + (1 - col[2]) * flash;
      for (let i = 0; i < part.p.length; i += 3) {
        let px = part.p[i], py = part.p[i + 1], pz = part.p[i + 2], nx = part.n[i], ny = part.n[i + 1], nz = part.n[i + 2];
        if (sl) { const dy = py - pivot; py = pivot + dy * cl - pz * sl; pz = dy * sl + pz * cl; const t = ny * cl - nz * sl; nz = ny * sl + nz * cl; ny = t; }
        px *= s; py *= sy; pz *= sz;
        if (sf) { const t = py * cf - pz * sf; pz = py * sf + pz * cf; py = t; const u = ny * cf - nz * sf; nz = ny * sf + nz * cf; ny = u; }
        const k = this.n * 3;
        P[k] = x + px * cy + pz * syw; P[k + 1] = y + py; P[k + 2] = z - px * syw + pz * cy;
        N[k] = nx * cy + nz * syw; N[k + 1] = ny; N[k + 2] = -nx * syw + nz * cy;
        C[k] = r; C[k + 1] = g; C[k + 2] = b; this.n++;
      }
    }
  }
  end() {
    const g = this.mesh.geometry; g.setDrawRange(0, this.n);
    for (const k of ['position', 'normal', 'color']) { const a = g.getAttribute(k); a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 3); a.needsUpdate = true; }
  }
  static static(parts, material) {          // one fixed mesh from many parts (scenery)
    const total = parts.reduce((a, p) => a + p.p.length / 3, 0), b = new Batch(total, material);
    b.begin(); b.add(parts, 0, 0, 0); b.end(); return b.mesh;
  }
}
