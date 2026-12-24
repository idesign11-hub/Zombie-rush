// Upgrades and levels. Edit numbers here to re-balance the game.
export const UPGRADES = [
  { id: 'damage', name: 'Gun Damage', desc: 'Every bullet hits harder' },
  { id: 'fireRate', name: 'Fire Rate', desc: 'Shoot more often' },
  { id: 'bulletSpeed', name: 'Bullet Speed', desc: 'Faster bullets' },
  { id: 'range', name: 'Shooting Range', desc: 'Open fire from farther away' },
  { id: 'startArmy', name: 'Starting Army', desc: '+2 soldiers at level start' },
  { id: 'health', name: 'Soldier Health', desc: 'Soldiers survive more hits' },
  { id: 'coins', name: 'Coin Rewards', desc: '+10% coins per level of upgrade' },
];
export const MAX_UPGRADE = 15;
// One price ladder for ALL upgrades: every purchase makes the next one dearer (about 4-5 games each).
export const PRICES = [300, 380, 600, 700, 850, 900, 1050, 1100, 1200, 1350];
export const totalUpgrades = (up) => Object.values(up).reduce((a, b) => a + b, 0);
export const nextPrice = (total) => PRICES[total] ?? PRICES[PRICES.length - 1] + 150 * (total - PRICES.length + 1);
export const upgradePrice = (lvl, total) => (lvl >= MAX_UPGRADE ? null : nextPrice(total));

export function statsFor(up) {
  const l = (k) => up[k] || 0;
  return {
    damage: 10 * (1 + 0.22 * l('damage')),
    fireRate: 2.2 * (1 + 0.12 * l('fireRate')),
    bulletSpeed: 30 + 2.5 * l('bulletSpeed'),
    range: 23 + 1.2 * l('range'),
    startArmy: 5 + 2 * l('startArmy'),
    health: 10 * (1 + 0.22 * l('health')),
    coinMult: 1 + 0.1 * l('coins'),
  };
}

export const ENVS = {
  city:     { name: 'Abandoned City',   sky: 0x1b2a44, ground: 0x2b3038, road: 0x3a3f47, line: 0xd8d8d8, props: ['tower', 'car', 'lamp'] },
  village:  { name: 'Zombie Village',   sky: 0x2a2140, ground: 0x2f4a2a, road: 0x6b5a45, line: 0xbfa77a, props: ['house', 'tree', 'fence'] },
  desert:   { name: 'Desert Highway',   sky: 0xd98e55, ground: 0xc99a58, road: 0x4a4644, line: 0xf0c94a, props: ['cactus', 'rock', 'car'] },
  forest:   { name: 'Forest Road',      sky: 0x1d3b3a, ground: 0x1f3d24, road: 0x55463a, line: 0x9a8a66, props: ['pine', 'pine', 'rock'] },
  industry: { name: 'Industrial Area',  sky: 0x3a2b28, ground: 0x2e2b2a, road: 0x45454a, line: 0xf0a020, props: ['chimney', 'tank', 'crate'] },
  military: { name: 'Military Base',    sky: 0x16241f, ground: 0x3d4430, road: 0x3b3e3a, line: 0xe8e8e8, props: ['bunker', 'crate', 'lamp'] },
};

// length = metres to the finish; wave = zombies per wave; hp = health multiplier
export const LEVELS = [
  { env: 'city',     length: 190, wave: 4,  hp: 3.2, types: ['walker'], obstacles: [], boss: 0, reward: 80 },
  { env: 'city',     length: 220, wave: 5,  hp: 4.6, types: ['walker', 'runner'], obstacles: ['barricade'], boss: 0, reward: 90 },
  { env: 'village',  length: 240, wave: 5,  hp: 4.8, types: ['walker', 'runner'], obstacles: ['barricade', 'barrel'], boss: 4.2, reward: 110 },
  { env: 'desert',   length: 250, wave: 5,  hp: 2.85, types: ['walker', 'runner', 'brute'], obstacles: ['barricade', 'barrel'], boss: 0, reward: 120 },
  { env: 'desert',   length: 260, wave: 6,  hp: 2.85, types: ['walker', 'runner', 'brute'], obstacles: ['saw', 'barrel'], boss: 2.9, reward: 140 },
  { env: 'forest',   length: 270, wave: 6,  hp: 3.5, types: ['walker', 'runner', 'brute', 'toxic'], obstacles: ['barricade', 'saw'], boss: 0, reward: 150 },
  { env: 'industry', length: 280, wave: 5,  hp: 5.1, types: ['walker', 'runner', 'brute', 'toxic'], obstacles: ['saw', 'barrel', 'barricade'], boss: 5.1, reward: 170 },
  { env: 'industry', length: 290, wave: 7,  hp: 3.05, types: ['runner', 'brute', 'toxic', 'walker'], obstacles: ['saw', 'barricade'], boss: 0, reward: 180 },
  { env: 'military', length: 300, wave: 7, hp: 3.6, types: ['walker', 'runner', 'brute', 'toxic'], obstacles: ['saw', 'barrel', 'barricade'], boss: 0, reward: 200 },
  { env: 'military', length: 320, wave: 7, hp: 4.2, types: ['walker', 'runner', 'brute', 'toxic'], obstacles: ['saw', 'barrel', 'barricade'], boss: 8.4, reward: 400 },
];
