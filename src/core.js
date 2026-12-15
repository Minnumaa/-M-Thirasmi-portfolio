// Tracking core: picks exactly ONE still per tick. No DOM access, so it can be tested in Node.
export function createTracker(angles, nSpoke, opts = {}) {
  const o = Object.assign({ ease: 0.16, maxDeg: 420, maxFrameStep: 3, spokeFps: 40, entry: 252 }, opts);
  const N = angles.length;
  const norm = (a) => ((a % 360) + 360) % 360;
  const LUT = new Uint16Array(720); // 0.5 degree steps
  for (let k = 0; k < 720; k++) {
    const a = k / 2; let best = 0, bd = 1e9;
    for (let i = 0; i < N; i++) {
      const d = Math.abs(((angles[i] - a + 540) % 360) - 180);
      if (d < bd) { bd = d; best = i; }
    }
    LUT[k] = best;
  }
  const idxOf = (a) => LUT[Math.round(norm(a) * 2) % 720];
  const ringDist = (i, j) => { const d = Math.abs(i - j); return Math.min(d, N - d); };
  const upper = (a) => Math.sin((a * Math.PI) / 180) < 0; // screen angle: 270 = up
  const shortest = (from, to) => ((to - from + 540) % 360) - 180;
  const st = { ang: 90, mode: 'circle', pos: 0, idx: idxOf(90), dir: 1 };

  function ease(tgt, dt) {
    const k = 1 - Math.pow(1 - o.ease, dt * 60);
    const cap = o.maxDeg * dt;
    let step = Math.max(-cap, Math.min(cap, shortest(st.ang, tgt) * k));
    for (let t = 0; t < 12 && ringDist(st.idx, idxOf(st.ang + step)) > o.maxFrameStep; t++) step *= 0.7;
    st.ang = norm(st.ang + step);
    st.idx = idxOf(st.ang);
  }

  // inp: { dx, dy, dist, zonePx, scrolling, idle, time }
  function tick(dt, inp) {
    // before the first pointer/touch: hold still on the centre frame
    if (inp.idle) { st.mode = 'center'; return { kind: 'center', i: 0 }; }
    const target = inp.idle ? norm(inp.time * 30 + 90) : inp.scrolling ? 90 : norm((Math.atan2(inp.dy, inp.dx) * 180) / Math.PI);
    const wantCenter = !inp.idle && !inp.scrolling && inp.dist < inp.zonePx;

    if (st.mode === 'center' && !wantCenter) {
      if (nSpoke && upper(target)) { st.mode = 'spoke'; st.pos = 0; }
      else { st.mode = 'circle'; st.ang = target; st.idx = idxOf(target); }
    }
    if (st.mode === 'circle') {
      if (wantCenter) {
        if (nSpoke && upper(st.ang)) {
          ease(o.entry, dt);
          if (Math.abs(shortest(st.ang, o.entry)) < 3) { st.mode = 'spoke'; st.pos = nSpoke - 1; }
        } else st.mode = 'center';
      } else ease(target, dt);
    }
    if (st.mode === 'spoke') {
      st.dir = wantCenter ? -1 : 1;
      st.pos += (st.dir * o.spokeFps * dt);
      if (st.pos <= 0) { st.pos = 0; if (wantCenter) st.mode = 'center'; }
      else if (st.pos >= nSpoke - 1) { st.pos = nSpoke - 1; if (!wantCenter) { st.mode = 'circle'; st.ang = o.entry; st.idx = idxOf(o.entry); } }
    }
    if (st.mode === 'center') return { kind: 'center', i: 0 };
    if (st.mode === 'spoke') return { kind: 'spoke', i: Math.round(st.pos) };
    return { kind: 'frame', i: st.idx };
  }
  return { tick, state: st, idxOf };
}
