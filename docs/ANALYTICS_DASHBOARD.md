# Monitoring performance and earnings

The game counts events locally (`src/analytics.js`). Nothing is sent to you: Firebase is NOT set up.
To see data from real players, add Firebase Analytics later and connect it with `analytics.setSink(...)`.

| Metric | Where to look |
|---|---|
| Earnings, eCPM, impressions, match rate | AdMob > Home / Reports |
| Rewarded ads completed, engagement | AdMob reports, event `rewarded_completed` |
| Rewarded opportunities accepted / skipped / failed | `rewarded_opportunity_accepted`, `rewarded_skipped`, `rewarded_failed` |
| Interstitial impressions | AdMob, event `interstitial_impression` |
| Level completions / failures | `level_complete`, `level_failed` |
| Daily active users, retention, session length | Firebase (after setup); installs and crashes in Play Console |

Weekly review: ARPDAU (earnings / daily users), ads per user, day-1 and day-7 retention, which level players fail most.
