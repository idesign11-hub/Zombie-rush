import * as THREE from './vendor/three.js';
import { Batch, box, ball, cyl, cone, SOLDIER, ZOMBIES, BULLET, CUBE, COIN, SHADOW } from './models.js';
import { ENVS } from './data.js';
import { ROAD, ZTYPES, MAX_SHOWN, formation } from './sim.js';

const TILE = 30, TILES = 5;
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

function prop(type, x, z, r) {
  const o = [];
  const b = (w, h, d, c, dx, y, dz = 0) => o.push(box(w, h, d, c, x + dx, y, z + dz));
  if (type === 'tower') { const h = 4 + r() * 6; b(2.6, h, 2.6, 0x39435a, 0, h / 2); for (let y = 1; y < h - 0.5; y += 1.3) b(2.66, 0.35, 2.66, r() < 0.3 ? 0xf5b84a : 0x141a28, 0, y); b(1, 0.8, 1, 0x2a3242, 0.5, h + 0.4); }
  if (type === 'house') { b(2.6, 1.8, 2.4, 0x8a6a52, 0, 0.9); o.push(cone(2.2, 1.3, 0x5a2e2a, x, 2.45, z, 4)); b(0.6, 1, 2.45, 0x2b1c14, 0, 0.5); b(2.65, 0.45, 0.5, 0xf2c14e, 0, 1.2); }
  if (type === 'car') { const c = [0x7a3b2e, 0x3b5a6b, 0x6b6b4a][Math.floor(r() * 3)]; b(1.3, 0.55, 2.4, c, 0, 0.55); b(1.15, 0.45, 1.1, 0x1d2630, 0, 1.02, 0.1); for (const dx of [-0.65, 0.65]) for (const dz of [-0.75, 0.75]) b(0.2, 0.45, 0.45, 0x0d0d0f, dx, 0.25, dz); }
  if (type === 'lamp') { b(0.14, 3.6, 0.14, 0x4b5563, 0, 1.8); b(0.9, 0.12, 0.2, 0x4b5563, x < 0 ? 0.4 : -0.4, 3.6); o.push(ball(0.2, 0x7df9ff, x + (x < 0 ? 0.8 : -0.8), 3.45, z)); }
  if (type === 'tree') { b(0.35, 1.4, 0.35, 0x4a3426, 0, 0.7); o.push(ball(0.9, 0x3e5c34, x, 2, z), ball(0.6, 0x4d6e3c, x + 0.4, 2.6, z)); }
  if (type === 'pine') { b(0.3, 1, 0.3, 0x3d2b1f, 0, 0.5); o.push(cone(1.1, 1.8, 0x1f5a34, x, 1.8, z), cone(0.8, 1.5, 0x2a7040, x, 2.8, z)); }
  if (type === 'fence') { for (let dz = -2; dz <= 2; dz++) b(0.15, 1, 0.15, 0x8b7355, 0, 0.5, dz); b(0.08, 0.12, 4.2, 0x8b7355, 0, 0.75); }
  if (type === 'cactus') { b(0.45, 2.2, 0.45, 0x3f7a3a, 0, 1.1); b(1.3, 0.3, 0.3, 0x3f7a3a, 0, 1.2); b(0.3, 0.8, 0.3, 0x3f7a3a, -0.6, 1.6); b(0.3, 0.6, 0.3, 0x3f7a3a, 0.6, 1.5); }
  if (type === 'rock') { o.push(cone(1 + r(), 1 + r() * 1.5, 0x8a6f5a, x, 0.6, z, 5), ball(0.5, 0x7a6250, x + 0.8, 0.25, z + 0.5)); }
  if (type === 'chimney') { o.push(cyl(0.6, 0.8, 6, 0x8a4b3a, x, 3, z), cyl(0.66, 0.66, 0.5, 0xe8e8e8, x, 5.5, z), ball(0.7, 0x777777, x + 0.3, 6.8, z)); b(2.6, 1.6, 2.6, 0x55504c, 0, 0.8, 2); }
  if (type === 'tank') { o.push(cyl(1.2, 1.2, 2.2, 0x6f7a80, x, 1.1, z, 10), ball(1.15, 0x8b979e, x, 2.1, z)); b(2.5, 0.2, 2.5, 0xf0a020, 0, 1.6); }
  if (type === 'crate') { b(1.1, 1.1, 1.1, 0x9a7b3f, 0, 0.55); b(0.9, 0.9, 0.9, 0x7a5f30, 0.2, 1.55); b(1.14, 0.12, 1.14, 0x4a3a1d, 0, 0.55); }
  if (type === 'bunker') { b(2.8, 1.6, 3, 0x59633f, 0, 0.8); b(3, 0.3, 3.2, 0x414a2e, 0, 1.75); b(2.85, 0.35, 1.6, 0x10140c, 0, 1.1); o.push(cyl(0.05, 0.05, 2, 0x888888, x, 2.8, z)); b(0.9, 0.5, 0.05, 0x2f80ed, 0.45, 3.6); }
  return o;
}

function labelTexture(text, good) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192;
  const x = c.getContext('2d');
  x.fillStyle = good ? 'rgba(20,200,255,0.55)' : 'rgba(255,50,60,0.55)'; x.fillRect(0, 0, 256, 192);
  x.strokeStyle = good ? '#bff6ff' : '#ffd0d0'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 180);
  x.font = 'bold 110px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = '#06101f';
  x.strokeText(text, 128, 100); x.fillStyle = '#fff'; x.fillText(text, 128, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = 'srgb'; return t;
}

export class Renderer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.5, 120);
    this.scene.add(new THREE.AmbientLight(0xc8d8ff, 1.7));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-4, 9, 5); this.scene.add(sun);
    this.lit = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.chars = new Batch(90000, this.lit);
    this.flat = new Batch(30000, this.glow);
    this.scene.add(this.chars.mesh, this.flat.mesh);
    this.textures = {}; this.gatePool = []; this.world = []; this.envKey = '';
    this.gateGeo = new THREE.PlaneGeometry(ROAD - 0.15, 2.6);
    this.postMesh = Batch.static([box(0.2, 3, 0.2, 0xcfd8e3, -ROAD, 1.5, 0), box(0.2, 3, 0.2, 0xcfd8e3, 0, 1.5, 0), box(0.2, 3, 0.2, 0xcfd8e3, ROAD, 1.5, 0)], this.lit).geometry;
    this.resize();
  }
  resize() {
    const w = this.r.domElement.clientWidth || innerWidth, h = this.r.domElement.clientHeight || innerHeight;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = Math.max(48, Math.min(78, 2 * Math.atan(0.335 / this.cam.aspect) * 180 / Math.PI));
    this.cam.position.set(0, 9.6, 8.6); this.cam.lookAt(0, 0, -6.2); this.cam.updateProjectionMatrix();
  }
  setEnv(key) {
    if (key === this.envKey) return;
    this.envKey = key;
    for (const m of this.world) { this.scene.remove(m); m.geometry.dispose(); }
    const E = ENVS[key], r = rnd(7 + key.length * 31);
    this.scene.background = new THREE.Color(E.sky);
    this.scene.fog = new THREE.Fog(E.sky, 30, 75);
    const parts = [box(60, 0.2, TILE, E.ground, 0, -0.2, 0), box(ROAD * 2 + 0.6, 0.2, TILE, E.road, 0, -0.1, 0)];
    for (const side of [-1, 1]) parts.push(box(0.18, 0.22, TILE, E.line, side * (ROAD + 0.3), 0.02, 0));
    for (let z = -TILE / 2 + 1; z < TILE / 2; z += 5) parts.push(box(0.14, 0.02, 2.2, E.line, 0, 0.01, z));
    for (let i = 0; i < 9; i++) parts.push(box(0.1 + r() * 0.5, 0.02, 0.1 + r() * 0.6, 0x23262d, (r() - 0.5) * 7.5, 0.012, (r() - 0.5) * TILE));
    for (const side of [-1, 1]) for (let z = -TILE / 2 + 3; z < TILE / 2; z += 5) {
      const t = E.props[Math.floor(r() * E.props.length)];
      const x = side * (ROAD + (['car', 'lamp', 'fence', 'crate'].includes(t) ? 1.0 : 1.9) + r() * 0.8);
      parts.push(...prop(t, x, z + r() * 2, r));
    }
    const first = Batch.static(parts, this.lit);
    this.world = [first];
    for (let i = 1; i < TILES; i++) this.world.push(new THREE.Mesh(first.geometry, this.lit));
    for (const m of this.world) { m.frustumCulled = true; this.scene.add(m); }
    first.geometry.computeBoundingSphere();
  }
  gateMesh(i) {
    while (this.gatePool.length <= i) {
      const g = new THREE.Group();
      const mk = (x) => { const m = new THREE.Mesh(this.gateGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.position.set(x, 1.4, 0); g.add(m); return m; };
      g.userData = { l: mk(-ROAD / 2), r: mk(ROAD / 2) };
      g.add(new THREE.Mesh(this.postMesh, this.lit));
      this.scene.add(g); this.gatePool.push(g);
    }
    return this.gatePool[i];
  }
  tex(label) { return (this.textures[label] ||= labelTexture(label, label[0] !== '-')); }

  draw(g, time) {
    this.setEnv(g.level.env);
    this.world.forEach((m, i) => { m.position.z = ((g.dist + i * TILE) % (TILE * TILES)) - TILE * (TILES - 1.6); });
    let gi = 0;
    for (const gt of g.gates) {
      if (gt.used) continue;
      const m = this.gateMesh(gi++); m.visible = true; m.position.z = gt.z;
      for (const [side, label] of [['l', gt.left], ['r', gt.right]]) {
        const mat = m.userData[side].material, t = this.tex(label);
        if (mat.map !== t) { mat.map = t; mat.needsUpdate = true; }
      }
    }
    for (; gi < this.gatePool.length; gi++) this.gatePool[gi].visible = false;

    const C = this.chars, F = this.flat; C.begin(); F.begin();
    const fighting = g.boss && !g.boss.dead, moving = g.status === 'playing' && !fighting;
    const shown = Math.min(g.army, MAX_SHOWN);
    this.slots ??= [];
    for (let i = 0; i < shown; i++) {
      const [fx, fz] = formation(i);
      const s = (this.slots[i] ??= [g.x, 0]);
      s[0] += (g.x + fx - s[0]) * 0.22; s[1] += (fz - s[1]) * 0.12;     // smooth expand / contract
      const win = g.status === 'won';
      const ph = time * 11 + i * 1.7;
      const y = win ? Math.abs(Math.sin(time * 6 + i)) * 0.5 : moving ? Math.abs(Math.sin(ph)) * 0.07 : 0;
      C.add(SOLDIER, s[0], y, s[1], { s: 1.0, swing: moving ? Math.sin(ph) * 0.7 : 0, yaw: win ? Math.PI : 0 });
      F.add(SHADOW, s[0], 0.02, s[1], { s: 0.55 });
    }
    this.slots.length = shown;

    for (const z of g.zombies) {
      const t = ZTYPES[z.type], dead = z.dead;
      const attack = z.type === 'boss' && z.attack < 0.5 ? -0.5 : 0;
      C.add(ZOMBIES[z.type], z.x, dead ? -dead * 0.3 : 0, z.z, { s: t.scale * 1.15, yaw: Math.PI, swing: dead ? 0 : Math.sin(z.phase) * 0.6, fall: dead ? Math.min(1.5, dead * 5) : attack, flash: z.hit > 0 ? 0.55 : 0 });
      if (!dead) {
        F.add(SHADOW, z.x, 0.02, z.z, { s: t.scale * 0.75 });
        if (z.hp < z.max && z.type !== 'boss') {
          const w = 0.9 * t.scale, k = Math.max(0, z.hp / z.max), y = 2.0 * t.scale;
          F.add(CUBE, z.x - (w * (1 - k)) / 2, y, z.z, { s: w * k, sy: 0.11, sz: 0.04, color: [0.1, 0.9, 0.2] });
        }
      }
    }
    for (const b of g.bullets) F.add(BULLET, b.x, 0.75, b.z, { yaw: Math.atan2(b.vx, b.vz) });
    if (g.fireBoost > 0 || g.dmgBoost > 0) F.add(SHADOW, g.x, 0.015, 0, { s: 6, color: [0.05, 0.25, 0.5] });
    for (const o of g.obstacles) {
      if (o.type === 'barricade') { for (let i = 0; i < 5; i++) C.add(CUBE, o.x - 0.88 + i * 0.44, 0.65, o.z, { s: 0.44, sy: 0.45, color: i % 2 ? [0.02, 0.02, 0.02] : [0.95, 0.6, 0.02] }); for (const d of [-0.8, 0.8]) C.add(CUBE, o.x + d, 0.25, o.z, { s: 0.14, sy: 0.6, color: [0.3, 0.3, 0.3] }); }
      else if (o.type === 'saw') {
        for (let i = 0; i < 4; i++) C.add(CUBE, o.x, 0.55, o.z, { s: 1.15, sy: 0.14, sz: 0.14, yaw: time * 9 + (i * Math.PI) / 4, color: [0.62, 0.66, 0.72] });
        C.add(CUBE, o.x, 0.55, o.z, { s: 0.36, sy: 0.3, color: [0.8, 0.05, 0.05] });
      }
      else { C.add(CUBE, o.x, 0.6, o.z, { s: 0.8, sy: 1.2, color: [0.75, 0.04, 0.02] }); C.add(CUBE, o.x, 0.6, o.z, { s: 0.84, sy: 0.2, color: [0.95, 0.75, 0.02] }); }
    }
    for (const f of g.fx) {
      if (f.type === 'coin') F.add(COIN, f.x, 1 + f.t * 3, f.z, { yaw: f.t * 14, s: 1 - f.t });
      else if (f.type === 'boom' || f.type === 'blood') {
        const big = f.type === 'boom';
        for (let i = 0; i < (big ? 14 : 6); i++) {
          const a = i * 2.4, d = f.t * (big ? 6 : 3);
          F.add(CUBE, f.x + Math.cos(a) * d, 0.5 + Math.sin(i) * f.t * 3 + f.t * 2, f.z + Math.sin(a) * d, { s: (big ? 0.45 : 0.2) * (1 - f.t / 0.6), color: big ? (i % 2 ? [1, 0.35, 0] : [1, 0.8, 0.1]) : [0.6, 0.02, 0.02] });
        }
      } else if (f.type === 'slam') for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; F.add(CUBE, f.x + Math.cos(a) * f.t * 5, 0.2, Math.sin(a) * f.t * 2, { s: 0.3 * (1 - f.t), color: [0.9, 0.5, 0.2] }); }
    }
    const boss = g.boss;
    if (boss && !boss.dead && boss.slamX !== undefined) F.add(CUBE, boss.slamX, 0.03, -0.3, { s: 4.4, sy: 0.02, sz: 3.6, color: [0.8, 0.02, 0.02] });
    // finish line
    const fz = -(g.level.length + 4 - g.dist);
    if (!g.level.boss && fz > -40) for (let i = 0; i < 14; i++) F.add(CUBE, -ROAD + 0.3 + i * 0.6, 0.03, fz, { s: 0.6, sy: 0.02, color: i % 2 ? [1, 1, 1] : [0.02, 0.02, 0.02] });
    C.end(); F.end();
    const shake = g.hurt > 0.2 ? Math.sin(time * 80) * 0.08 : 0;
    this.cam.position.x = shake;
    this.r.render(this.scene, this.cam);
  }
}
