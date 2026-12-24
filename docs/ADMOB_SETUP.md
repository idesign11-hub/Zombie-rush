# AdMob setup (do this yourself; never share your passwords)

Right now: debug APK = Google TEST ads only. Release AAB = **ads OFF** until you finish these steps.

1. Create an AdMob account at admob.google.com and add an Android app.
2. Create 3 ad units: Rewarded, Interstitial, Banner.
3. In AdMob > Privacy & messaging, publish a GDPR (European regulations) message.
4. Put your privacy policy on GitHub Pages and paste its link in `src/ads-config.json` (privacyPolicyUrl).
5. In `src/ads-config.json` fill androidAppId, rewardedAdUnitId, interstitialAdUnitId, bannerAdUnitId,
   then set "mode": "production", "productionEnabled": true, "consentConfigured": true.
   You can edit this file on github.com with the pencil button.
6. Run the release workflow. The log must say `ads: live`.
7. NEVER tap your own live ads. Test with the debug APK, or register your phone as a test device in AdMob.

AdMob may also ask for an app-ads.txt file on your developer website and for the app to be linked to its Play listing before serving fully.
For a GitHub Pages site, app-ads.txt must sit at the root of `USERNAME.github.io`.

## Test checklist on your phone (debug APK)
- [ ] Each rewarded button shows a "Test Ad"; reward arrives only after the full video
- [ ] Close a video early: no reward
- [ ] Airplane mode: game plays, buttons say no video available
- [ ] Finish 2 games (win or lose), wait 90 seconds after any video, press Next or Retry: interstitial appears
- [ ] Banner only on the Upgrade screen and covers no button
- [ ] Press Home during a level: it is paused when you return

## Ad-free purchase (future)
Not built, and there is no purchase button. To add it, use a Google Play Billing plugin, then skip `showInterstitial` and `banner` in `src/ads.js` when the purchase is verified.
