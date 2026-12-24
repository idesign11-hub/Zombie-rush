// Run: npm test   (no extra packages needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdManager, resolveAdMode } from '../src/ads.js';
import { createSave, dailyState, rollLucky, dayKey } from '../src/save.js';
import { createGame, update, revive, buildLevel } from '../src/sim.js';
import { statsFor, LEVELS, UPGRADES, upgradePrice, nextPrice, MAX_UPGRADE } from '../src/data.js';
import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../src/ads-config.json', import.meta.url)));

function fake(script) {
  const L = {}, emit = (n) => (L[n] || []).forEach((f) => f({}));
  const p = {
    shows: 0, listeners: () => Object.values(L).flat().length,
    async addListener(n, f) { (L[n] ||= []).push(f); return { remove() { L[n] = L[n].filter((x) => x !== f); } }; },
    async requestConsentInfo() { if (script === 'offline') throw new Error('no network'); return { canRequestAds: script !== 'noconsent' }; },
    async initialize() {},
    async prepareRewardVideoAd() { if (script === 'noload') throw new Error('no fill'); if (script === 'hang') await new Promise(() => {}); },
    showRewardVideoAd() {
      p.shows++;
      setTimeout(() => {
        if (script === 'failshow') return emit('onRewardedVideoAdFailedToShow');
        if (script === 'silent') return;
        emit('onRewardedVideoAdShowed');
        if (script === 'ok') emit('onRewardedVideoAdReward');
        emit('onRewardedVideoAdDismissed');
        if (script === 'late') emit('onRewardedVideoAdReward');
      }, 5);
      return new Promise(() => {});
    },
    async prepareInterstitial() {}, async showInterstitial() { setTimeout(() => { emit('interstitialAdShowed'); emit('interstitialAdDismissed'); }, 5); },
  };
  return p;
}
const mgr = (script, extra = {}) => { const plugin = fake(script); return { plugin, ads: createAdManager({ plugin, native: true, config, build: 'debug', timeouts: { load: 50, show: 50, grace: 20 }, ...extra }) }; };

test('reward only when the SDK reports it', async () => {
  for (const [script, want] of [['ok', true], ['late', true], ['skip', false], ['noload', false], ['hang', false], ['failshow', false], ['silent', false], ['offline', false], ['noconsent', false]]) {
    const { ads, plugin } = mgr(script);
    assert.equal((await ads.showRewarded()).rewarded, want, script);
    assert.equal(plugin.listeners(), 0, `listeners leaked: ${script}`);
    assert.equal(ads.isBusy(), false);
  }
});
test('a double tap cannot show or reward twice', async () => {
  const { ads, plugin } = mgr('ok');
  const [a, b] = await Promise.all([ads.showRewarded(), ads.showRewarded()]);
  assert.deepEqual([a.rewarded, b.rewarded, plugin.shows], [true, false, 1]);
});
test('no ads in a browser', async () => {
  const ads = createAdManager({ plugin: fake('ok'), native: false, config, build: 'debug' });
  assert.equal((await ads.showRewarded()).rewarded, false);
});
test('release build keeps ads off until fully configured', () => {
  assert.equal(resolveAdMode(config, 'debug'), 'test');
  assert.equal(resolveAdMode(config, 'release'), 'off');
  const real = { ...config, mode: 'production', productionEnabled: true, consentConfigured: true, androidAppId: 'ca-app-pub-1234567890123456~1234567890', rewardedAdUnitId: 'ca-app-pub-1234567890123456/1', interstitialAdUnitId: 'ca-app-pub-1234567890123456/2', bannerAdUnitId: 'ca-app-pub-1234567890123456/3' };
  assert.equal(resolveAdMode(real, 'release'), 'live');
  assert.equal(resolveAdMode(real, 'debug'), 'test');
  assert.equal(resolveAdMode({ ...real, consentConfigured: false }, 'release'), 'off');
  assert.equal(resolveAdMode({ ...real, rewardedAdUnitId: config.testIds.rewardedAdUnitId }, 'release'), 'off');
});
test('interstitial: not at launch, not every level, cooldown', async () => {
  let t = 0; const { ads } = mgr('ok', { now: () => t });
  assert.equal(ads.interstitialDue(3), false); t = 200000;
  assert.equal(ads.interstitialDue(1), false); assert.equal(ads.interstitialDue(2), true);
  assert.equal(await ads.showInterstitial(), true);
  assert.equal(ads.interstitialDue(3), false); t += 91000; assert.equal(ads.interstitialDue(3), true);
});

const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => (m[k] = v) }; };
test('save survives a restart; pending victory coins are not lost', () => {
  const s = mem(), a = createSave(s);
  a.data.coins = 50; a.data.unlocked = 4; a.data.upgrades.damage = 2; a.data.settings.music = false; a.data.pending = 120; a.write();
  const b = createSave(s);
  assert.deepEqual([b.data.coins, b.data.unlocked, b.data.upgrades.damage, b.data.settings.music, b.data.settings.sound, b.data.pending], [170, 4, 2, false, true, 0]);
  assert.equal(createSave({ getItem: () => '{broken', setItem() {} }).data.coins, 0);
});
test('daily streak continues, resets after a missed day, wraps after day 7', () => {
  const now = new Date(2026, 0, 10), y = new Date(2026, 0, 9);
  assert.equal(dailyState({ streak: 3, last: dayKey(y) }, now).next, 3);
  assert.equal(dailyState({ streak: 3, last: '2026-01-05' }, now).next, 0);
  assert.equal(dailyState({ streak: 7, last: dayKey(y) }, now).next, 0);
  assert.equal(dailyState({ streak: 7, last: dayKey(now) }, now).next, 6);
});
test('lucky odds add to 100', () => { assert.ok(rollLucky(0).coins); assert.equal(rollLucky(0.999).label, 'Damage boost'); });
test('upgrades stop at max', () => { assert.equal(upgradePrice(MAX_UPGRADE, 0), null); assert.ok(nextPrice(11) > nextPrice(10)); assert.equal(UPGRADES.length, 7); });
test('10 levels build, gates and bosses present', () => {
  assert.equal(LEVELS.length, 10);
  LEVELS.forEach((l, i) => { const e = buildLevel(i); assert.ok(e.some((x) => x.kind === 'gates')); assert.equal(e.some((x) => x.kind === 'boss'), !!l.boss); });
});
test('losing, then one extra life only', () => {
  const g = createGame(0, statsFor({})); g.army = 0; g.status = 'lost';
  assert.equal(revive(g), true); assert.equal(g.army, 12);
  g.status = 'lost'; assert.equal(revive(g), false);
  g.status = 'playing'; update(g, 0.016);
});
