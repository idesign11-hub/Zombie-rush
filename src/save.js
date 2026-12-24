const KEY = 'zombie_rush_save_v1';
const fresh = () => ({
  coins: 0, unlocked: 1, upgrades: {}, best: {}, pending: 0, revision: 1,
  daily: { streak: 0, last: null, bonusFor: null },
  boosts: { fire: 0, damage: 0 },
  settings: { music: true, sound: true, banner: true },
  ads: { day: null, free: 0, lucky: 0, boost: 0, freeAt: 0, luckyAt: 0, levelsSince: 0 },
  stats: { days: [], sessions: 0, seconds: 0, events: {} },
});

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function createSave(storage) {
  let data = fresh();
  try {
    const old = JSON.parse(storage.getItem(KEY));
    if (old) for (const k of Object.keys(data)) data[k] = data[k] && typeof data[k] === 'object' && !Array.isArray(data[k]) ? { ...data[k], ...old[k] } : old[k] ?? data[k];
  } catch { /* corrupted save: start fresh */ }
  const write = () => { try { storage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full */ } };
  if (data.pending > 0) { data.coins += data.pending; data.pending = 0; write(); }   // app closed on the victory screen
  return {
    get data() { return data; },
    write,
    rollDay(today = dayKey()) { const a = data.ads; if (a.day !== today) { a.day = today; a.free = a.lucky = a.boost = 0; write(); } },
    reset() { const settings = data.settings; data = fresh(); data.settings = settings; write(); },
  };
}

export const DAILY = [
  { coins: 100 }, { coins: 150 }, { coins: 200 }, { coins: 250, damage: 1 }, { coins: 300 }, { coins: 400 }, { coins: 800, fire: 1 },
];
export function dailyState(daily, now = new Date()) {
  const today = dayKey(now), y = new Date(now); y.setDate(y.getDate() - 1);
  const claimed = daily.last === today;
  const streak = claimed || daily.last === dayKey(y) ? daily.streak : 0;   // a missed day restarts
  const next = claimed ? (streak - 1) % 7 : streak % 7;
  return { claimed, streak, next, reward: DAILY[next] };
}

export const LUCKY = [
  { label: '50 coins', chance: 40, coins: 50 }, { label: '150 coins', chance: 30, coins: 150 },
  { label: '400 coins', chance: 10, coins: 400 }, { label: '2x fire-rate boost', chance: 10, fire: 1 },
  { label: 'Damage boost', chance: 10, damage: 1 },
];
export function rollLucky(r = Math.random()) { let t = r * 100; for (const p of LUCKY) { if ((t -= p.chance) < 0) return p; } return LUCKY[0]; }
