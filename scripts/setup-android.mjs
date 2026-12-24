// Runs after `npx cap add android`: applies icons, splash, portrait, AdMob ID, version and signing.
import { readFileSync, writeFileSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { resolveAdMode } from '../src/ads.js';

const res = 'android/app/src/main/res';
const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, 'utf8')));
const must = (text, pattern, value, what) => { if (!pattern.test(text)) throw new Error(`Could not set ${what}: Android template changed`); return text.replace(pattern, value); };

const config = JSON.parse(readFileSync('src/ads-config.json', 'utf8'));
const build = process.env.ZR_BUILD || 'debug';
const mode = resolveAdMode(config, build);
const appId = mode === 'live' ? config.androidAppId : config.testIds.androidAppId;
console.log(`Build: ${build} | ads: ${mode}`);

edit(join(res, 'values/strings.xml'), (s) => s.includes('admob_app_id') ? s : must(s, /<\/resources>/, `    <string name="admob_app_id">${appId}</string>\n</resources>`, 'AdMob app id'));

edit('android/app/src/main/AndroidManifest.xml', (s) => {
  if (!s.includes('gms.ads.APPLICATION_ID')) s = must(s, /<\/application>/, '    <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="@string/admob_app_id"/>\n    </application>', 'AdMob meta-data');
  if (!s.includes('screenOrientation')) s = must(s, /<activity\b/, '<activity\n            android:screenOrientation="portrait"', 'portrait');
  if (!s.includes('appCategory')) s = must(s, /<application\b/, '<application\n        android:appCategory="game"', 'game category');
  return s;
});

// icons
for (const dir of readdirSync('resources/android')) {
  mkdirSync(join(res, dir), { recursive: true });
  for (const f of readdirSync(join('resources/android', dir))) copyFileSync(join('resources/android', dir, f), join(res, dir, f));
}
mkdirSync(join(res, 'mipmap-anydpi-v26'), { recursive: true });
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/zr_icon_bg"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
for (const n of ['ic_launcher.xml', 'ic_launcher_round.xml']) writeFileSync(join(res, 'mipmap-anydpi-v26', n), adaptive);
writeFileSync(join(res, 'values/zr_colors.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="zr_icon_bg">#0B1220</color>\n</resources>\n');
// replace every default splash image
for (const dir of readdirSync(res)) if (dir.startsWith('drawable') && readdirSync(join(res, dir)).includes('splash.png')) copyFileSync('resources/android/drawable/splash.png', join(res, dir, 'splash.png'));

// version + release signing (passwords come from GitHub Secrets via environment variables)
const code = Number(process.env.ZR_VERSION_CODE || 1);
edit('android/app/build.gradle', (s) => {
  s = must(s, /versionCode\s+\d+/, `versionCode ${code}`, 'versionCode');
  s = must(s, /versionName\s+"[^"]*"/, `versionName "1.0.${code}"`, 'versionName');
  if (!s.includes('ZR_KEYSTORE_FILE')) s += `
if (System.getenv("ZR_KEYSTORE_FILE")) {
    android {
        signingConfigs {
            zr {
                storeFile file(System.getenv("ZR_KEYSTORE_FILE"))
                storePassword System.getenv("ZR_KEYSTORE_PASSWORD").trim()
                keyAlias System.getenv("ZR_KEY_ALIAS").trim()
                keyPassword System.getenv("ZR_KEY_PASSWORD").trim()
            }
        }
        buildTypes { release { signingConfig signingConfigs.zr } }
    }
}
`;
  return s;
});
console.log('Android project configured.');
