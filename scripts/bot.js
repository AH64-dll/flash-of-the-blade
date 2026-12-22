(() => {
  const f = window.__fotb;
  const seenSlots = new WeakSet();
  const seenPress = new Set();
  const plannedJumps = [];
  function schedule(g, action, pressT) {
    if (action === 'jump' || action === 'slide') {
      if (plannedJumps.some((p) => Math.abs(p - pressT) < 0.16)) return false;
      plannedJumps.push(pressT);
    }
    g.queuePress(action, pressT);
    return true;
  }
  function tick() {
    const g = f.game;
    if (!g || f.phase !== 'playing' || g.gameOver) return;
    const now = f.audio.gameTime();
    const tl = g.tl;
    while (plannedJumps.length && plannedJumps[0] < now - 3) plannedJumps.shift();

    // 1) required action slots (enemies, shields, ranged, duelists, rival exchanges, ripostes)
    for (const s of g.slots) {
      if (!s.armed || s.status !== 'pending' || seenSlots.has(s)) continue;
      if (s.t < now - 0.25) continue;
      if (now >= s.t - 0.018) {
        seenSlots.add(s);
        schedule(g, s.action, s.t);
      }
    }

    // 2) obstacles requiring jump / slide
    for (let i = 0; i < g.eventsRT.length; i++) {
      const ev = g.eventsRT[i];
      if (ev.def.type !== 'obstacle' || ev.status !== 'pending') continue;
      const t = ev.def.t;
      const lead = ev.def.kind === 'beam' ? tl.slideDur / 2 : tl.jumpAir / 2;
      const target = t - lead;
      const key = 'o' + i;
      if (seenPress.has(key)) continue;
      if (now > t + 0.12) { seenPress.add(key); continue; }
      if (now >= target - 0.004) {
        seenPress.add(key);
        schedule(g, ev.def.kind === 'beam' ? 'slide' : 'jump', target);
      }
    }

    // 3) crest rings of free-standing jump arcs (collect the high rings)
    for (let i = 0; i < g.ringsRT.length; i++) {
      const r = g.ringsRT[i];
      if (r.collected || r.missed) continue;
      if (r.def.h < 165 || r.def.h > 185) continue;
      const target = r.def.t - tl.jumpAir / 2;
      const key = 'r' + i;
      if (seenPress.has(key)) continue;
      if (now > r.def.t + 0.1) { seenPress.add(key); continue; }
      if (now >= target - 0.004) {
        seenPress.add(key);
        const p = g.player;
        const busy = p.jumping && now < p.jumpStart + tl.jumpAir - 0.08;
        if (!busy) schedule(g, 'jump', target);
      }
    }
  }
  window.__botTimer = setInterval(tick, 2);
  window.__botStop = () => clearInterval(window.__botTimer);
})();
