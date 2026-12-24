const NAMES = ['shot', 'zdie', 'bite', 'coin', 'click', 'gate', 'hurt', 'boom', 'boss', 'victory', 'gameover', 'music'];
export function createAudio(getSettings) {
  let ctx = null, music = null, paused = false;
  const buffers = {}, last = {};
  async function load() {
    for (const n of NAMES) {
      try { buffers[n] = await ctx.decodeAudioData(await (await fetch(`assets/audio/${n}.wav`)).arrayBuffer()); } catch { /* silent */ }
      if (n === 'music') syncMusic();
    }
  }
  function syncMusic() {
    const want = ctx && !paused && getSettings().music && buffers.music;
    if (want && !music) { music = ctx.createBufferSource(); music.buffer = buffers.music; music.loop = true; const g = ctx.createGain(); g.gain.value = 0.3; music.connect(g).connect(ctx.destination); music.start(); }
    if (!want && music) { music.stop(); music = null; }
  }
  return {
    unlock() { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); load(); } if (!paused) ctx.resume(); },
    play(name) {
      if (!ctx || paused || !getSettings().sound || !buffers[name]) return;
      const t = ctx.currentTime;
      if (t - (last[name] || 0) < (name === 'shot' ? 0.09 : 0.06)) return;
      last[name] = t;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffers[name]; g.gain.value = name === 'shot' ? 0.25 : 0.7; s.connect(g).connect(ctx.destination); s.start();
    },
    syncMusic,
    pause(on) { paused = on; if (!ctx) return; syncMusic(); on ? ctx.suspend() : ctx.resume(); },
  };
}
