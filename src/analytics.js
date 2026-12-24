// Local counters only. To add Firebase later, pass a sink: analytics.setSink((name, params) => ...)
export function createAnalytics(save) {
  let sink = null;
  return {
    setSink(fn) { sink = fn; },
    track(name, params) { const e = save.data.stats.events; e[name] = (e[name] || 0) + 1; save.write(); try { sink?.(name, params); } catch { /* never break the game */ } },
    session(today) { const s = save.data.stats; s.sessions++; if (!s.days.includes(today)) s.days = [...s.days.slice(-59), today]; save.write(); },
    time(sec) { save.data.stats.seconds += sec; save.write(); },
  };
}
