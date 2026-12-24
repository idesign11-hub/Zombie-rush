// Central AdManager. `plugin` is the native @capacitor-community/admob object.
const SAMPLE_PUBLISHER = '3940256099942544';

export function resolveAdMode(config, build) {
  if (build !== 'release') return 'test';           // debug APKs can never show live ads
  const ids = [config.androidAppId, config.rewardedAdUnitId, config.interstitialAdUnitId, config.bannerAdUnitId];
  const valid = /^ca-app-pub-\d{16}~\d+$/.test(ids[0]) && ids.slice(1).every((i) => /^ca-app-pub-\d{16}\/\d+$/.test(i)) && !ids.some((i) => i.includes(SAMPLE_PUBLISHER));
  return config.mode === 'production' && config.productionEnabled && config.consentConfigured && valid ? 'live' : 'off';
}

export function createAdManager({ plugin, native, config, build, track = () => {}, now = () => Date.now(), timeouts = {}, events = {} }) {
  const mode = native && plugin ? resolveAdMode(config, build) : 'off';
  const ids = mode === 'live' ? config : config.testIds;
  const T = { load: 15000, show: 8000, grace: 400, ...timeouts };
  const launched = now();
  let ready = false, busy = false, starting = null, bannerWanted = false, lastFullScreen = 0, privacyRequired = false;

  const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

  function init() {
    if (mode === 'off') return Promise.resolve(false);
    if (ready) return Promise.resolve(true);
    starting ||= (async () => {
      try {
        let info = await plugin.requestConsentInfo();
        if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await plugin.showConsentForm();
        privacyRequired = info.privacyOptionsRequirementStatus === 'REQUIRED';
        if (info.canRequestAds === false) return false;
        await plugin.initialize({ initializeForTesting: mode === 'test' });
        ready = true; return true;
      } catch (e) { console.warn('Ads init failed', e); return false; } finally { starting = null; }   // retried next time
    })();
    return starting;
  }

  // Shows one full-screen ad. Resolves only after it is closed or has failed.
  async function fullScreen(kind, prepare, show, events) {
    const handles = [];
    let earned = false, shown = false, finish;
    const closed = new Promise((res) => (finish = res));
    let watchdog, grace;
    try {
      const on = async (name, fn) => handles.push(await plugin.addListener(name, fn));
      if (events.reward) await on(events.reward, () => { earned = true; });
      await on(events.showed, () => { shown = true; clearTimeout(watchdog); });
      // some devices report the reward just after the close event, so wait briefly
      await on(events.dismissed, () => { grace = setTimeout(() => finish('closed'), T.grace); });
      await on(events.failed, () => finish('failed'));
      await withTimeout(prepare(), T.load);
      watchdog = setTimeout(() => { if (!shown) finish('failed'); }, T.show);
      show().then((item) => { if (kind === 'rewarded' && item) earned = true; }, () => finish('failed'));
      const how = await closed;
      return { shown: how === 'closed', earned };
    } catch (e) {
      return { shown: false, earned: false };
    } finally {
      clearTimeout(watchdog); clearTimeout(grace);
      for (const h of handles) h?.remove?.();
    }
  }

  return {
    mode,
    init,
    isBusy: () => busy,
    available: () => mode !== 'off',
    privacyRequired: () => privacyRequired,
    async showPrivacyOptions() { if (mode !== 'off') await plugin.showPrivacyOptionsForm(); },

    // Returns {rewarded:true} only when the SDK reported an earned reward.
    async showRewarded() {
      if (mode === 'off') return { rewarded: false, reason: 'unavailable' };
      if (busy) return { rewarded: false, reason: 'busy' };
      busy = true;
      try {
        if (!(await init())) { track('rewarded_failed'); return { rewarded: false, reason: 'unavailable' }; }
        const r = await fullScreen('rewarded',
          () => plugin.prepareRewardVideoAd({ adId: ids.rewardedAdUnitId, isTesting: mode === 'test' }),
          () => plugin.showRewardVideoAd(),
          { reward: 'onRewardedVideoAdReward', showed: 'onRewardedVideoAdShowed', dismissed: 'onRewardedVideoAdDismissed', failed: 'onRewardedVideoAdFailedToShow', ...events.rewarded });
        if (r.shown || r.earned) lastFullScreen = now();
        track(r.earned ? 'rewarded_completed' : r.shown ? 'rewarded_skipped' : 'rewarded_failed');
        return { rewarded: r.earned, reason: r.earned ? null : r.shown ? 'skipped' : 'unavailable' };
      } finally { busy = false; }
    },

    interstitialDue(levelsSince) {
      const c = config.interstitial, t = now();
      return mode !== 'off' && levelsSince >= c.everyNLevels && t - launched >= c.minSecondsAfterLaunch * 1000 && (!lastFullScreen || t - lastFullScreen >= c.minSecondsBetween * 1000);
    },
    async showInterstitial() {
      if (mode === 'off' || busy) return false;
      busy = true;
      try {
        if (!(await init())) return false;
        const r = await fullScreen('interstitial',
          () => plugin.prepareInterstitial({ adId: ids.interstitialAdUnitId, isTesting: mode === 'test' }),
          () => plugin.showInterstitial(),
          { showed: 'interstitialAdShowed', dismissed: 'interstitialAdDismissed', failed: 'interstitialAdFailedToShow', ...events.interstitial });
        if (r.shown) { lastFullScreen = now(); track('interstitial_impression'); }
        return r.shown;
      } finally { busy = false; }
    },

    async banner(wanted) {
      bannerWanted = wanted;
      if (mode === 'off') return;
      try {
        if (!wanted) { await plugin.removeBanner(); return; }
        if (!(await init()) || !bannerWanted) return;
        await plugin.showBanner({ adId: ids.bannerAdUnitId, adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 0, isTesting: mode === 'test' });
        if (!bannerWanted) await plugin.removeBanner();     // user already left the screen
      } catch (e) { /* no banner is fine */ }
    },
  };
}
