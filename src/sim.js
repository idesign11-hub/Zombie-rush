// Pure game logic (no DOM / no 3D) so it can be tested with Node.
import { LEVELS } from './data.js';

export const ROAD = 4.2;           // half width of the road
export const MAX_SHOWN = 45;       // soldiers drawn; the army number can be higher
export const MAX_ARMY = 150;
export const ZTYPES = {
  walker: { hp: 24, speed: 1.6, coin: 1, r: 0.45, scale: 1.0, bite: 14 },
  runner: { hp: 18, speed: 4.2, coin: 1, r: 0.4, scale: 0.9, bite: 10 },
  brute:  { hp: 110, speed: 1.0, coin: 4, r: 0.75, scale: 1.55, bite: 35 },
  toxic:  { hp: 45, speed: 2.0, coin: 2, r: 0.5, scale: 1.1, bite: 22 },
  boss:   { hp: 9000, speed: 2.0, coin: 60, r: 1.5, scale: 2.7, bite: 0 },
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Build the fixed list of things that appear along the road.
export function buildLevel(index) {
  const L = LEVELS[index], r = rng(1000 + index * 77), ev = [];
  const good = ['+1', '+2', '+5', '+10', 'x2'], bad = ['-1', '-5'];
  const pick = (a) => a[Math.floor(r() * a.length)];
  let gateNo = 0, obNo = 0;
  for (let d = 22, step = 0; d < L.length - 20; d += 17, step++) {
    if (step % 3 === 0) {
      let a = gateNo === 0 ? '+5' : pick(good.slice(0, 4)), b = pick(r() < 0.55 ? bad : good.slice(0, 3));
      if (gateNo === 3) a = 'x2';
      if (gateNo === 0) b = '+2';
      if (r() < 0.5) [a, b] = [b, a];
      ev.push({ d, kind: 'gates', left: a, right: b }); gateNo++;
    } else {
      const n = Math.round(L.wave * (0.8 + r() * 0.5));
      const cx = (r() - 0.5) * 4;
      for (let i = 0; i < n; i++) {
        const type = step < 2 ? L.types[0] : pick(L.types);
        ev.push({ d: d + r() * 7, kind: 'zombie', type, x: Math.max(-ROAD + 0.5, Math.min(ROAD - 0.5, cx + (r() - 0.5) * 4.5)) });
      }
      if (step % 3 === 2 && L.obstacles.length) {
        const type = L.obstacles[obNo++ % L.obstacles.length];
        ev.push({ d: d + 9, kind: 'obstacle', type, x: (r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.6) });
      }
    }
  }
  if (L.boss) ev.push({ d: L.length, kind: 'boss' });
  return ev.sort((a, b) => a.d - b.d);
}

export function formation(i) {            // sunflower spiral around the army centre
  const a = i * 2.39996, rad = 0.42 * Math.sqrt(i + 0.3);
  return [Math.cos(a) * rad, Math.sin(a) * rad * 0.8];
}
export const armyRadius = (n) => 0.42 * Math.sqrt(Math.min(n, MAX_SHOWN)) + 0.2;

export function createGame(index, stats, mods = {}) {
  const g = {
    index, level: LEVELS[index], stats, events: buildLevel(index), next: 0,
    dist: 0, time: 0, x: 0, targetX: 0, army: stats.startArmy, wounds: 0,
    zombies: [], bullets: [], gates: [], obstacles: [], fx: [], sounds: [],
    fireTimer: 0, coins: 0, kills: 0, status: 'playing', boss: null, revived: false, hurt: 0,
    fireBoost: mods.fireBoost || 0, dmgBoost: mods.dmgBoost || 0,
  };
  return g;
}

export function revive(g) {
  if (g.revived || g.status !== 'lost') return false;
  g.revived = true; g.status = 'playing'; g.army = 12 + g.index; g.wounds = 0;
  g.zombies = g.zombies.filter((z) => z.type === 'boss' || z.z < -9);
  g.obstacles = g.obstacles.filter((o) => o.z < -9);
  if (g.boss) g.boss.z = Math.min(g.boss.z, -15);
  return true;
}

function loseSoldiers(g, n) {
  g.army = Math.max(0, g.army - n); g.hurt = 0.3;
  if (g.army === 0 && g.status === 'playing') { g.status = 'lost'; g.sounds.push('gameover'); }
}
function damageArmy(g, amount) {
  g.wounds += amount; g.hurt = 0.3;
  const dead = Math.floor(g.wounds / g.stats.health);
  if (dead) { g.wounds -= dead * g.stats.health; g.fx.push({ type: 'blood', x: g.x, z: -armyRadius(g.army), t: 0 }); loseSoldiers(g, dead); }
}

function spawnZombie(g, type, x, z) {
  const t = ZTYPES[type], isBoss = type === 'boss';
  const hp = t.hp * (isBoss ? g.level.boss : g.level.hp);
  const e = { type, x, z, hp, max: hp, hit: 0, dead: 0, phase: Math.random() * 6, attack: 3 };
  g.zombies.push(e);
  if (isBoss) { g.boss = e; g.sounds.push('boss'); }
}

function kill(g, z) {
  if (z.dead) return;
  z.dead = 0.001; g.kills++;
  const c = Math.max(1, Math.round(ZTYPES[z.type].coin * g.stats.coinMult));
  g.coins += c; g.sounds.push('zdie');
  g.fx.push({ type: 'coin', x: z.x, z: z.z, t: 0 });
}
function hitZombie(g, z, dmg) { z.hp -= dmg; z.hit = 0.1; if (z.hp <= 0) kill(g, z); }

function explode(g, x, z, radius, dmg) {
  g.fx.push({ type: 'boom', x, z, t: 0 }); g.sounds.push('boom');
  for (const e of g.zombies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < radius) hitZombie(g, e, dmg);
}

function applyGate(g, label) {
  const n = +label.slice(1), before = g.army;
  if (label[0] === 'x') g.army = Math.min(MAX_ARMY, g.army * n);
  else if (label[0] === '+') g.army = Math.min(MAX_ARMY, g.army + n);
  else loseSoldiers(g, n);
  g.sounds.push(g.army >= before ? 'gate' : 'hurt');
}

export function update(g, dt) {
  if (g.status !== 'playing') return;
  g.time += dt; g.hurt = Math.max(0, g.hurt - dt);
  g.fireBoost = Math.max(0, g.fireBoost - dt); g.dmgBoost = Math.max(0, g.dmgBoost - dt);
  const R = armyRadius(g.army);
  const limit = Math.max(0.3, ROAD - R * 0.85);
  g.targetX = Math.max(-limit, Math.min(limit, g.targetX));
  g.x += (g.targetX - g.x) * Math.min(1, dt * 10);

  // the army stops advancing while the boss is alive
  const bossFight = g.boss && !g.boss.dead;
  const run = bossFight ? 0 : 6.5;
  g.dist += run * dt;

  while (g.next < g.events.length && g.events[g.next].d - g.dist < 38) {
    const e = g.events[g.next++], z = -(e.d - g.dist);
    if (e.kind === 'zombie') spawnZombie(g, e.type, e.x, z);
    else if (e.kind === 'gates') g.gates.push({ z, left: e.left, right: e.right, used: false });
    else if (e.kind === 'obstacle') g.obstacles.push({ type: e.type, x: e.x, base: e.x, z, hp: e.type === 'barrel' ? 20 : 1, dead: false });
    else spawnZombie(g, 'boss', 0, z);
  }

  // shooting
  g.fireTimer -= dt;
  const rate = g.stats.fireRate * (g.fireBoost > 0 ? 2 : 1);
  if (g.fireTimer <= 0 && g.army > 0) {
    let target = null, best = 1e9;
    for (const z of g.zombies) {
      if (z.dead || z.z > 0.5 || -z.z > g.stats.range) continue;
      const score = -z.z + Math.abs(z.x - g.x) * 2.2;
      if (score < best) { best = score; target = z; }
    }
    for (const o of g.obstacles) if (o.type === 'barrel' && !o.dead && -o.z < g.stats.range && o.z < -1 && -o.z + Math.abs(o.x - g.x) * 2.2 < best) { best = -o.z + Math.abs(o.x - g.x) * 2.2; target = o; }
    if (target) {
      g.fireTimer = 1 / rate;
      const shooters = Math.min(g.army, 14);
      // big armies: fewer, stronger bullets (keeps phones fast)
      const power = g.stats.damage * (g.dmgBoost > 0 ? 1.5 : 1) * Math.pow(g.army / shooters, 0.75);
      for (let i = 0; i < shooters && g.bullets.length < 160; i++) {
        const [fx, fz] = formation(i);
        const sx = g.x + fx, sz = fz - 0.5;
        const dx = target.x + (Math.random() - 0.5) * 0.9 - sx, dz = target.z - sz, d = Math.hypot(dx, dz) || 1;
        g.bullets.push({ x: sx, z: sz, vx: (dx / d) * g.stats.bulletSpeed, vz: (dz / d) * g.stats.bulletSpeed, dmg: power, life: (g.stats.range + 2) / g.stats.bulletSpeed });
      }
      g.sounds.push('shot');
    }
  }

  for (const b of g.bullets) {
    const pz = b.z;
    b.x += b.vx * dt; b.z += (b.vz + run) * dt; b.life -= dt;
    for (const z of g.zombies) {
      const r = ZTYPES[z.type].r;
      if (!z.dead && b.z - r <= z.z && pz + r >= z.z && Math.abs(b.x - z.x) < r + 0.1) { hitZombie(g, z, b.dmg); b.life = 0; break; }
    }
    if (b.life > 0) for (const o of g.obstacles) {
      if (o.type === 'barrel' && !o.dead && b.z - 0.5 <= o.z && pz + 0.5 >= o.z && Math.abs(b.x - o.x) < 0.6) {
        o.hp -= b.dmg; b.life = 0;
        if (o.hp <= 0) { o.dead = true; explode(g, o.x, o.z, 4, 90 * g.level.hp); }
        break;
      }
    }
  }
  g.bullets = g.bullets.filter((b) => b.life > 0);

  for (const z of g.zombies) {
    if (z.dead) { z.dead += dt; z.z += run * dt; continue; }
    const t = ZTYPES[z.type]; z.hit = Math.max(0, z.hit - dt); z.phase += dt * t.speed * 4;
    if (z.type === 'boss') {
      if (z.z < -7.5) z.z += (t.speed + run) * dt; else {
        z.x += Math.sign(g.x - z.x) * Math.min(Math.abs(g.x - z.x), dt * 1.1);
        z.attack -= dt;
        if (z.attack <= 0) {                        // ground slam: step aside to avoid it
          z.attack = 2.6;
          g.fx.push({ type: 'slam', x: z.slamX ?? z.x, z: 0, t: 0 });
          if (Math.abs(g.x - (z.slamX ?? z.x)) < 2.2) { loseSoldiers(g, Math.max(2, Math.ceil(g.army * 0.14))); g.sounds.push('hurt'); }
          g.sounds.push('boom');
          z.slamX = undefined;
          if (Math.random() < 0.6) spawnZombie(g, 'walker', (Math.random() - 0.5) * 6, z.z - 3);
        } else if (z.attack < 1 && z.slamX === undefined) z.slamX = g.x;   // warning marker
      }
    } else {
      z.z += (t.speed + run) * dt;
      if (z.z > -7) z.x += Math.sign(g.x - z.x) * Math.min(Math.abs(g.x - z.x), t.speed * dt * 0.8);
      if (z.z > -R - t.r && Math.abs(z.x - g.x) < R + t.r) {       // reached the army
        g.sounds.push('bite');
        damageArmy(g, t.bite * (0.75 + g.level.hp * 0.12));
        if (z.type === 'toxic') explode(g, z.x, z.z, 2, 30);
        kill(g, z);
      }
    }
  }
  g.zombies = g.zombies.filter((z) => (z.dead ? z.dead < 0.6 : z.z < 6));

  for (const gt of g.gates) {
    gt.z += run * dt;
    if (!gt.used && gt.z >= -R * 0.5) { gt.used = true; applyGate(g, g.x < 0 ? gt.left : gt.right); }
  }
  g.gates = g.gates.filter((gt) => gt.z < 6);

  for (const o of g.obstacles) {
    o.z += run * dt;
    if (o.type === 'saw') o.x = o.base * Math.cos(g.time * 1.8);
    const half = o.type === 'barricade' ? 1.1 : 0.6;
    if (!o.dead && o.z > -R && o.z < R && Math.abs(o.x - g.x) < R + half - 0.2) {
      o.dead = true;
      const share = Math.min(1, (R + half - Math.abs(o.x - g.x)) / (R * 2));
      loseSoldiers(g, Math.max(1, Math.ceil(g.army * share * 0.3))); g.sounds.push('hurt');
      if (o.type === 'barrel') explode(g, o.x, o.z, 3, 60);
    }
  }
  g.obstacles = g.obstacles.filter((o) => o.z < 6 && !(o.dead && o.type === 'barrel'));

  for (const f of g.fx) f.t += dt;
  g.fx = g.fx.filter((f) => f.t < 0.6).slice(-40);

  const bossDone = !g.level.boss || (g.boss && g.boss.dead > 0.55);
  if (g.status === 'playing' && g.dist >= g.level.length && bossDone && !g.zombies.some((z) => !z.dead)) {
    g.status = 'won'; g.sounds.push('victory');
  }
}

// replaying a level you already beat pays half the bonus
export function levelReward(g, replay = false) { return Math.round(g.level.reward * (replay ? 0.5 : 1) * g.stats.coinMult) + g.coins; }
