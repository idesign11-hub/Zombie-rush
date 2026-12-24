import { AdMob, RewardAdPluginEvents as RE, InterstitialAdPluginEvents as IE } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import config from './ads-config.json';
import { createAdManager } from './ads.js';
import { createSave, dayKey, dailyState, DAILY, LUCKY, rollLucky } from './save.js';
import { createAnalytics } from './analytics.js';
import { createAudio } from './audio.js';
import { createGame, update, revive, levelReward, ROAD } from './sim.js';
import { LEVELS, ENVS, UPGRADES, MAX_UPGRADE, upgradePrice, nextPrice, totalUpgrades, statsFor } from './data.js';
import { Renderer } from './render.js';

/* global __BUILD__ */
const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'debug';
const native = Capacitor.isNativePlatform();
const save = createSave(localStorage);
const analytics = createAnalytics(save);
const audio = createAudio(() => save.data.settings);
const ads = createAdManager({ plugin: AdMob, native, config, build: BUILD, track: analytics.track, events: {   // names come from the plugin itself
  rewarded: { reward: RE.Rewarded, showed: RE.Showed, dismissed: RE.Dismissed, failed: RE.FailedToShow },
  interstitial: { showed: IE.Showed, dismissed: IE.Dismissed, failed: IE.FailedToShow },
} });
const ui = document.getElementById('ui');
const canvas = document.getElementById('game');
let renderer, game = null, screen = 'splash', paused = false, backTo = 'menu', toastTimer, victory = null, lostCoins = 0, hud = null, last = 0, clock = 0;

const data = () => save.data;
const $ = (s) => ui.querySelector(s);
const coins = () => `<span class="pill coin" data-coins>${data().coins}</span>`;

function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; ui.append(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
}

function show(name, html, cls = '') {
  screen = name;
  ui.innerHTML = `<div class="screen ${cls}" data-screen="${name}">${html}</div>`;
  const banner = name === 'shop' && data().settings.banner && ads.available();
  $('.screen').classList.toggle('bannered', banner);
  ads.banner(banner);
}

// Buttons: <button data-a="action" data-v="value">
ui.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled || ads.isBusy()) return;
  audio.unlock(); audio.play('click');
  await actions[b.dataset.a]?.(b.dataset.v, b);
});

// One rewarded video. Returns true only if the reward was earned.
async function watch(button) {
  analytics.track('rewarded_opportunity_accepted');
  const label = button.innerHTML; button.disabled = true; button.textContent = 'Loading video…';
  audio.pause(true);
  const r = await ads.showRewarded();
  audio.pause(false);
  button.disabled = false; button.innerHTML = label;
  if (!r.rewarded) toast(r.reason === 'skipped' ? 'Video closed early — no reward given.' : 'No video available right now. Check your internet and try again later.');
  return r.rewarded;
}
const adButton = (action, title, sub, extra = '', cls = 'gold', off = false) =>
  `<button class="${cls}" data-a="${action}" data-v="${extra}" ${off || !ads.available() ? 'disabled' : ''}>▶ ${title}<small>${ads.available() ? sub : 'Video ads are not available in this version'}</small></button>`;

const freeCoins = () => Math.max(config.rewards.freeCoinsMin, Math.round((nextPrice(totalUpgrades(data().upgrades)) * config.rewards.freeCoinsShareOfPrice) / 10) * 10);
const boostedCoins = (n) => n * config.rewards.videoCoinMultiplier;

const header = (title, back = 'menu') => `<div class="top"><button class="alt" data-a="go" data-v="${back}">‹ Back</button>${coins()}</div><h1>${title}</h1>`;

const freeWait = () => Math.max(0, Math.ceil((data().ads.freeAt + config.limits.freeCoinsCooldownSec * 1000 - Date.now()) / 1000));
const freeOff = () => freeWait() > 0 || data().ads.free >= config.limits.freeCoinsPerDay;
const freeSub = () => (freeWait() ? `Ready in ${freeWait()}s` : `${config.limits.freeCoinsPerDay - data().ads.free} left today`);

const screens = {
  menu() {
    game = null; save.rollDay();
    const d = dailyState(data().daily);
    show('menu', `<div class="top"><span class="pill">Level ${data().unlocked}</span>${coins()}</div>
      <img class="logo" style="align-self:center" src="assets/img/logo.jpg" alt="Zombie Rush: Army Evolution">
      <button class="go" data-a="play" data-v="${data().unlocked - 1}">PLAY<small>Level ${data().unlocked}</small></button>
      <div class="row"><button data-a="go" data-v="levels">Levels</button><button data-a="go" data-v="shop">Upgrades</button></div>
      <div class="row"><button class="alt" data-a="go" data-v="daily">Daily Reward${d.claimed ? '' : ' ●'}</button><button class="alt" data-a="go" data-v="rewards">Free Coins</button></div>
      <button class="alt" data-a="go" data-v="settings">Settings</button>`);
  },
  levels() {
    show('levels', header('Select Level') + `<div class="grid">${LEVELS.map((l, i) => `<button ${i < data().unlocked ? '' : 'disabled'} class="${i + 1 === data().unlocked ? 'go' : ''}" data-a="play" data-v="${i}">${i + 1}${l.boss ? ' ☠' : ''}<small>${i < data().unlocked ? ENVS[l.env].name : 'Locked'}</small>${data().best[i] ? `<small>Best army ${data().best[i]}</small>` : ''}</button>`).join('')}</div>`);
  },
  shop() {
    save.rollDay();
    show('shop', header('Upgrade Shop') + UPGRADES.map((u) => {
      const l = data().upgrades[u.id] || 0, price = upgradePrice(l, totalUpgrades(data().upgrades));
      return `<div class="card up"><div><b>${u.name}</b> <small>Lv ${l}/${MAX_UPGRADE}</small><span>${u.desc}</span><div class="pips"><i style="width:${(l / MAX_UPGRADE) * 100}%"></i></div></div><button class="${price && data().coins >= price ? 'go' : 'alt'}" style="font-size:16px" data-a="buy" data-v="${u.id}" ${price && data().coins >= price ? '' : 'disabled'}>${price ? `<span class="coin">${price}</span>` : 'MAX'}</button></div>`;
    }).join('') + adButton('free', `Short of coins? Watch video: +${freeCoins()}`, freeSub(), 'shop', 'gold', freeOff()));
  },
  daily() {
    const d = dailyState(data().daily), bonus = d.claimed && data().daily.bonusFor !== data().daily.last;
    show('daily', header('Daily Reward') + `<p>Come back every day. Missing a day restarts at Day 1.</p>
      <div class="days">${DAILY.map((r, i) => `<div class="day ${i < d.next || (d.claimed && i === d.next) ? 'done' : i === d.next ? 'now' : ''}">Day ${i + 1}<b>${r.coins}</b>${r.fire ? '+ fire boost' : r.damage ? '+ dmg boost' : 'coins'}</div>`).join('')}</div>
      <button class="go" data-a="claim" ${d.claimed ? 'disabled' : ''}>${d.claimed ? 'Claimed — come back tomorrow' : `Claim Day ${d.next + 1}: ${d.reward.coins} coins`}</button>
      ${bonus ? adButton('dailyBonus', `Watch video: +${d.reward.coins} bonus coins`, 'Optional') : ''}`);
  },
  rewards() {
    save.rollDay();
    const a = data().ads, L = config.limits, R = config.rewards, now = Date.now();
    const wait = (at, cd) => Math.max(0, Math.ceil((at + cd * 1000 - now) / 1000));
    const lw = wait(a.luckyAt, L.luckyCooldownSec);
    const boostOff = a.boost >= L.boostAdsPerDay;
    show('rewards', header('Free Rewards') + `<p>All videos are optional. Rewards can only be used inside this game.</p>
      <div class="card">${adButton('free', `Watch video: +${freeCoins()} coins`, freeSub(), 'rewards', 'gold', freeOff())}</div>
      <div class="card">${adButton('boost', `Watch video: 2x fire rate`, data().boosts.fire ? 'Ready for your next level' : `First ${R.fireBoostSeconds}s of your next level`, 'fire', '', boostOff || data().boosts.fire > 0)}
        ${adButton('boost', `Watch video: +50% damage`, data().boosts.damage ? 'Ready for your next level' : `First ${R.damageBoostSeconds}s of your next level`, 'damage', '', boostOff || data().boosts.damage > 0)}</div>
      <div class="card"><h2>Lucky Reward (random)</h2><p>${LUCKY.map((p) => `${p.label}: ${p.chance}%`).join('<br>')}</p>
        ${adButton('lucky', 'Watch video for 1 random reward', lw ? `Ready in ${lw}s` : `${L.luckyPerDay - a.lucky} left today`, '', 'gold', lw > 0 || a.lucky >= L.luckyPerDay)}</div>`);
  },
  settings() {
    const s = data().settings, row = (k, label) => `<div class="card switch">${label}<button class="${s[k] ? 'go' : 'alt'}" style="font-size:16px" data-a="toggle" data-v="${k}">${s[k] ? 'ON' : 'OFF'}</button></div>`;
    show('settings', header('Settings') + row('music', 'Music') + row('sound', 'Sound effects') + row('banner', 'Banner ad in shop') +
      (ads.privacyRequired() ? '<button class="alt" data-a="privacyOptions">Ad privacy choices</button>' : '') +
      `<button class="alt" data-a="go" data-v="privacy">Privacy policy</button><button class="alt" data-a="reset">Reset progress</button>
       <p>Version 1.0.0 · Ads: ${ads.mode === 'test' ? 'TEST mode' : ads.mode === 'live' ? 'on' : 'off'}</p>`);
  },
  privacy() {
    show('privacy', header('Privacy', 'settings') + `<div class="card"><p>Your progress is stored only on this device. The game has no account and no server of its own.</p><p>Ads are provided by Google AdMob, which may process the advertising ID, IP address, device and ad-interaction data. Where required, you are asked for consent first.</p>${config.privacyPolicyUrl ? `<p>Full policy:<br>${config.privacyPolicyUrl}</p>` : ''}</div>`);
  },
};

function showGameScreen() {
  screen = 'game';
  ads.banner(false);
  ui.innerHTML = `<div id="hud"><div class="top"><button class="alt" data-a="pause">❚❚</button><span class="pill">Level ${game.index + 1}</span><span class="pill coin" id="hcoins">0</span></div>
    <div class="bar"><i id="prog"></i></div><div class="bar boss" id="bossbar" hidden><i></i></div><div id="boost"></div>
    <div id="army" class="pill"></div>${game.index === 0 ? '<div id="tip">Drag left and right to move your army</div>' : ''}</div>`;
  hud = { coins: $('#hcoins'), prog: $('#prog'), boss: $('#bossbar'), boost: $('#boost'), army: $('#army'), tip: $('#tip') };
}

function start(i) {
  const b = data().boosts;
  const mods = { fireBoost: b.fire ? config.rewards.fireBoostSeconds : 0, dmgBoost: b.damage ? config.rewards.damageBoostSeconds : 0 };
  if (b.fire) b.fire--; if (b.damage) b.damage--;
  save.write();
  game = createGame(i, statsFor(data().upgrades), mods);
  paused = false; victory = null; renderer.slots = [];
  analytics.track('level_start');
  showGameScreen();
}

function pause() {
  if (!game || game.status !== 'playing' || paused) return;
  paused = true;
  show('pause', `<h1>Paused</h1><button class="go" data-a="resume">Resume</button><button data-a="play" data-v="${game.index}">Restart level</button><button class="alt" data-a="go" data-v="menu">Main menu</button>`, 'dim');
}

function onWin() {
  const i = game.index, reward = levelReward(game, data().best[game.index] !== undefined);
  victory = { reward, done: false };
  data().pending = reward;                     // safe even if the app is closed now
  data().unlocked = Math.max(data().unlocked, Math.min(LEVELS.length, i + 2));
  data().best[i] = Math.max(data().best[i] || 0, game.army);
  data().ads.levelsSince++;
  save.write();
  analytics.track('level_complete', { level: i + 1 });
  const lastLevel = i === LEVELS.length - 1;
  show('victory', `<h1>${lastLevel ? 'Final victory!' : 'Level complete!'}</h1><h2>Survivors: ${game.army} · Zombies: ${game.kills}</h2><div class="big">+${reward} coins</div>
    ${adButton('double', `Watch video: get ${boostedCoins(reward)} coins (${config.rewards.videoCoinMultiplier}x)`, 'Optional')}
    <button class="go" data-a="collect">Collect ${reward} coins</button>`, 'dim');
}

function onLose() {
  data().coins += game.coins; const got = game.coins; game.coins = 0; data().ads.levelsSince++; save.write();
  lostCoins = got;
  analytics.track('level_failed', { level: game.index + 1 });
  if (!game.revived && ads.available()) analytics.track('rewarded_opportunity');
  show('gameover', `<h1>Army wiped out</h1><p>You keep the ${got} coins from this run.</p>
    ${got ? adButton('salvage', `Watch video: +${boostedCoins(got) - got} more coins`, `${config.rewards.videoCoinMultiplier}x this run · optional`) : ''}
    ${game.revived ? '' : adButton('revive', `Watch video: continue with ${12 + game.index} soldiers`, 'Once per level · optional')}
    <button class="go" data-a="next" data-v="${game.index}">Retry</button><button data-a="next" data-v="shop">Upgrade army</button><button class="alt" data-a="next" data-v="menu">Main menu</button>`, 'dim');
}

async function finishVictory(amount) {
  data().coins += amount; data().pending = 0; save.write();
  const next = Math.min(game.index + 1, LEVELS.length - 1), wasLast = game.index === LEVELS.length - 1;
  show('victory', `<h1>Coins collected</h1><div class="big">+${amount}</div>
    ${wasLast ? '' : `<button class="go" data-a="next" data-v="${next}">Next level</button>`}<button data-a="next" data-v="shop">Upgrades</button><button class="alt" data-a="next" data-v="menu">Main menu</button>`, 'dim');
}

const actions = {
  go: (v) => screens[v](),
  play: (v) => start(+v),
  pause,
  resume: () => { paused = false; showGameScreen(); },
  async next(v) {                                       // natural break: the only place for interstitials
    if (ads.interstitialDue(data().ads.levelsSince)) {
      show('wait', '<h2>Loading…</h2>', 'dim'); audio.pause(true);
      if (await ads.showInterstitial()) { data().ads.levelsSince = 0; save.write(); }
      audio.pause(false);
    }
    if (screens[v]) screens[v](); else start(+v);
  },
  async collect() { if (!victory || victory.done) return; victory.done = true; await finishVictory(victory.reward); },
  async double(_, b) {
    if (!victory || victory.done) return;
    if (await watch(b) && !victory.done) { victory.done = true; await finishVictory(boostedCoins(victory.reward)); }
  },
  async salvage(_, b) {
    const amount = boostedCoins(lostCoins) - lostCoins;
    if (amount > 0 && (await watch(b))) { lostCoins = 0; data().coins += amount; save.write(); b.remove(); toast(`+${amount} coins`); }
  },
  async revive(_, b) {
    const g = game;
    if (await watch(b) && game === g && revive(g)) { paused = false; showGameScreen(); }
  },
  async free(from, b) {
    const a = data().ads;
    if (freeOff()) return;
    const amount = freeCoins();
    if (await watch(b)) { a.free++; a.freeAt = Date.now(); data().coins += amount; save.write(); screens[from](); toast(`+${amount} coins`); }
  },
  async boost(v, b) {
    if (data().boosts[v] > 0 || data().ads.boost >= config.limits.boostAdsPerDay) return;
    if (await watch(b)) { data().boosts[v] = 1; data().ads.boost++; save.write(); screens.rewards(); toast('Boost ready for your next level'); }
  },
  async lucky(_, b) {
    const a = data().ads;
    if (a.lucky >= config.limits.luckyPerDay) return;
    if (await watch(b)) {
      const p = rollLucky(); a.lucky++; a.luckyAt = Date.now();
      data().coins += p.coins || 0; data().boosts.fire += p.fire || 0; data().boosts.damage += p.damage || 0;
      save.write(); screens.rewards(); toast(`You got: ${p.label}`);
    }
  },
  claim() {
    const d = dailyState(data().daily);
    if (d.claimed) return;
    data().daily.streak = d.streak + 1; data().daily.last = dayKey();
    data().coins += d.reward.coins; data().boosts.fire += d.reward.fire || 0; data().boosts.damage += d.reward.damage || 0;
    save.write(); audio.play('coin'); screens.daily();
  },
  async dailyBonus(_, b) {
    const d = data().daily;
    if (d.bonusFor === d.last) return;
    const amount = dailyState(d).reward.coins;
    if (await watch(b) && d.bonusFor !== d.last) { d.bonusFor = d.last; data().coins += amount; save.write(); screens.daily(); toast(`+${amount} coins`); }
  },
  buy(id) {
    const l = data().upgrades[id] || 0, price = UPGRADES.some((x) => x.id === id) && upgradePrice(l, totalUpgrades(data().upgrades));
    if (!price || data().coins < price) return;
    data().coins -= price; data().upgrades[id] = l + 1; save.write(); audio.play('coin');
    const y = $('.screen').scrollTop; screens.shop(); $('.screen').scrollTop = y;
  },
  toggle(k) { data().settings[k] = !data().settings[k]; save.write(); audio.syncMusic(); screens.settings(); },
  privacyOptions: () => ads.showPrivacyOptions().catch(() => toast('Could not open privacy choices.')),
  reset() { show('confirm', `<h1>Reset progress?</h1><p>Coins, upgrades and levels will be erased.</p><button data-a="resetYes">Yes, erase</button><button class="alt" data-a="go" data-v="settings">Cancel</button>`, 'dim'); },
  resetYes() { save.reset(); screens.menu(); },
};

// drag to move
let dragX = null;
canvas.addEventListener('pointerdown', (e) => { audio.unlock(); dragX = e.clientX; canvas.setPointerCapture?.(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (dragX === null || !game || paused) return;
  game.targetX = Math.max(-ROAD, Math.min(ROAD, game.targetX + ((e.clientX - dragX) / canvas.clientWidth) * ROAD * 2.6));
  dragX = e.clientX; hud?.tip?.remove();
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => (dragX = null));
addEventListener('keydown', (e) => { if (game && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) game.targetX += e.key === 'ArrowLeft' ? -0.7 : 0.7; });

const idle = createGame(0, statsFor({}));
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
  if (screen === 'game' && game && !paused) {
    for (let left = dt; left > 0; left -= 1 / 60) update(game, Math.min(1 / 60, left));
    clock += dt;
    for (const s of game.sounds) audio.play(s);
    game.sounds.length = 0;
    hud.coins.textContent = game.coins;
    hud.prog.style.width = `${Math.min(100, (game.dist / game.level.length) * 100)}%`;
    hud.army.textContent = `Army ${game.army}`;
    const boss = game.boss && !game.boss.dead ? game.boss : null;
    hud.boss.hidden = !boss; if (boss) hud.boss.firstChild.style.width = `${Math.max(0, (boss.hp / boss.max) * 100)}%`;
    hud.boost.textContent = [game.fireBoost > 0 ? `2x FIRE RATE ${Math.ceil(game.fireBoost)}s` : '', game.dmgBoost > 0 ? `DAMAGE BOOST ${Math.ceil(game.dmgBoost)}s` : ''].filter(Boolean).join('  ·  ');
    if (game.status === 'won') { screen = 'ending'; setTimeout(onWin, 900); }
    if (game.status === 'lost') { screen = 'ending'; setTimeout(onLose, 700); }
  }
  // 3D is only redrawn while a level is on screen
  if (game && (screen === 'game' || screen === 'ending')) { if (screen === 'ending') { clock += dt; for (const s of game.sounds) audio.play(s); game.sounds.length = 0; } renderer.draw(game, clock); }
  requestAnimationFrame(frame);
}

// pause / resume / Android back button
let hiddenAt = 0, since = Date.now();
function visibility(active) {
  if (!active) { if (!ads.isBusy()) pause(); audio.pause(true); analytics.time(Math.round((Date.now() - since) / 1000)); hiddenAt = Date.now(); save.write(); }
  else if (hiddenAt) { since = Date.now(); hiddenAt = 0; if (!ads.isBusy()) audio.pause(false); }
}
document.addEventListener('visibilitychange', () => visibility(!document.hidden));
addEventListener('resize', () => renderer?.resize());
if (native) App.addListener('backButton', () => {
  if (ads.isBusy()) return;
  if (screen === 'game') pause();
  else if (screen === 'pause') actions.resume();
  else if (screen === 'victory') { if (victory?.done) screens.menu(); }
  else if (screen === 'menu') App.exitApp();
  else if (screen === 'privacy') screens.settings();
  else if (screen !== 'ending' && screen !== 'splash') screens.menu();
});

function boot() {
  show('splash', `<div style="flex:1"></div><img class="logo" style="align-self:center" src="assets/img/logo.jpg" alt=""><h2>Loading…</h2><div class="loader"><i></i></div>`);
  try { renderer = new Renderer(canvas); renderer.draw(idle, 0); }
  catch (e) { show('error', '<h1>Graphics error</h1><p>This phone could not start 3D graphics (WebGL). Please update Android System WebView.</p>'); return; }
  analytics.session(dayKey());
  requestAnimationFrame(frame);
  setTimeout(() => { screens.menu(); ads.init(); }, 1400);
}
boot();
// read-only hook used by automated tests
window.__zr = { get game() { return game; }, get screen() { return screen; }, save };
