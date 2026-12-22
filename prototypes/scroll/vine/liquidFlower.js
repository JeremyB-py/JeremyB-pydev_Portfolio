// The petals, corona and floating orbs are tapered segments and beads in
// the same height field as the vine. Emit them before magnetic attraction.
// Only the exposed annulus needs geometry under the frosted contact pane.
function liquidFlower(bloom, time, seg, bead, quality, drawOrbs = true) {
  const { sin, cos, PI } = Math;
  const { x, y, r, progress } = bloom;
  if (!progress) return;
  const tau = 2 * PI;
  const compact = quality < 0.8;
  const phase = (from, to) => ease((progress - from) / (to - from));
  const unfurl = phase(0, 0.83);
  const corona = phase(0.14, 0.93);
  // Let the beads clear the petal tips as they finish opening, even
  // when a swipe stops just shy of the last few pixels of the page.
  const lift = phase(0.62, 0.84);
  const spread = 0.24 + 0.76 * unfurl;
  const scale = r * spread;
  const drift = 0.022 * sin(time * 0.54);
  // Ten folded blades. A broad curved back and a finer lip taper to one
  // point. Stagger their opening so that the bud unfolds in two whorls.
  for (let i = 0; i < 10; i++) {
    const back = i % 2 === 0;
    const open = back ? unfurl : phase(0.11, 0.9);
    const a = (tau * i) / 10 - 0.16 + drift + (1 - open) * 0.55;
    const dx = cos(a),
      dy = sin(a);
    const tip = (back ? 1.035 : 0.935) + 0.028 * sin(time * 0.93 + i * 8);
    const sway = 0.044 * sin(time * 0.86 + i * 3.2);
    for (const edge of [-1, 1]) {
      let px, py, pr;
      const n = compact ? 7 : 10;
      for (let j = 0; j <= n; j++) {
        const f = j / n;
        const lobe = sin(PI * f);
        const u = scale * (0.37 + (tip - 0.37) * f);
        const v =
          scale * (lobe * (0.053 + edge * 0.067) + (0.15 + sway) * f ** 5);
        const bx = x + dx * u - dy * v,
          by = y + dy * u + dx * v;
        const width =
          0.52 +
          scale * ((edge === 1 ? 0.066 : 0.086) * lobe + 0.056 * (1 - f) ** 2);
        if (j) seg(px, py, bx, by, pr, width);
        px = bx;
        py = by;
        pr = width;
      }
    }
  }
  if (!corona) return;
  // Filaments curl away from the center as pressure is released.
  // Favor different lengths and clusters over a mechanically even wheel.
  const count = compact ? 60 : 80;
  const steps = compact ? 6 : 9;
  for (let i = 0; i < count; i++) {
    const angle = (i * tau) / count;
    const odd = i % 2;
    const wave = sin(i * 2.75 + time * 0.85);
    const a = angle - drift + 0.038 * wave - 0.38 * (1 - corona);
    const dx = cos(a),
      dy = sin(a);
    const length =
      (odd ? 0.845 : 0.928) + 0.066 * wave + 0.04 * cos(angle * 10);
    const start = 0.47;
    const end = start + (length - start) * corona;
    let px, py, pr;
    for (let j = 0; j <= steps; j++) {
      const f = j / steps;
      const u = scale * (start + (end - start) * f);
      const v =
        scale *
        corona *
        (0.042 * sin(f * 10 + angle * 3 + time * 0.52) +
          0.075 * sin(f * PI) +
          0.03 * wave * f);
      const bx = x + dx * u - dy * v,
        by = y + dy * u + dx * v;
      const width = 0.58 + scale * corona * (0.018 * (1 - f) + 0.006);
      if (j)
        seg(
          px,
          py,
          bx,
          by,
          pr,
          width,
          j === steps - 2 ? 0.78 : 0,
          scale * 0.069 * corona,
        );
      px = bx;
      py = by;
      pr = width;
    }
    bead(
      px,
      py,
      scale * corona * (0.014 + 0.005 * wave),
      i % 4 === 0 ? 1 : 0.3,
      scale * 0.074 * corona,
    );
  }
  // Inner ring of pearls. The same light as the vine travels across them.
  const ring = scale * 0.611;
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60 + drift;
    const distance = ring * (1 + 0.015 * sin(5 * a + time));
    bead(
      x + distance * cos(a),
      y + distance * sin(a),
      scale * corona * 0.033,
      0.94,
      scale * 0.102 * corona,
    );
  }
  if (!lift || !drawOrbs) return;
  for (let i = 0; i < orbCount; i++) {
    const [dx, dy] = orbOffset(i, time, scale, lift);
    bead(x + dx, y + dy, lift * orbRadius(i, scale), 1, -0.1);
  }
}

const orbCount = 19;
function orbRadius(i, scale) {
  return scale * (0.016 + 0.036 * (0.5 + 0.5 * Math.cos(i * 42)) ** 2);
}

// Use the same trajectories for the interactive surface and the idle orbs.
function orbOffset(i, time, scale, lift) {
  const { sin, cos } = Math;
  const a =
    i * 2.39996 + time * (0.051 + 0.016 * cos(i * 39)) + 0.049 * sin(time + i);
  const distance =
    scale * (0.83 + lift * (0.29 + 0.125 * sin(i * 71 + time * 0.65)));
  return [
    distance * cos(a),
    distance * sin(a) + scale * 0.034 * sin(time * 1.4 + i),
  ];
}

// After release, let the compositor drift small pre-painted glows between
// liquid frames. A nearby magnet immediately hands them back to WebGL.
function floatingOrbs(track) {
  const layer = document.createElement("div");
  layer.id = "orbits";
  layer.hidden = true;
  track.append(layer);
  const animations = [];
  function cancel() {
    for (const anim of animations) anim.cancel();
    animations.length = 0;
    until = 0;
  }
  let until = 0,
    radius = 0;
  return (bloom, now, enabled) => {
    if (!enabled) {
      if (!layer.hidden) {
        layer.hidden = true;
        cancel();
      }
      return;
    }
    const { x, y, r } = bloom;
    if (layer.hidden) layer.hidden = false;
    layer.style.transform = "translate(" + x + "px," + (scrollY + y) + "px)";
    if (now < until && radius === r) return;
    if (!layer.childElementCount) {
      for (let i = 0; i < orbCount; i++)
        layer.append(document.createElement("i"));
    }
    radius = r;
    // The paths are slow. Interpolate quarter-second samples on the
    // compositor and replace them shortly before the ten-second run ends.
    cancel();
    until = now + 9800;
    for (const [i, orb] of [...layer.children].entries()) {
      const size = orbRadius(i, r) * 5.3;
      orb.style.width = orb.style.height = size + "px";
      const frames = Array.from({ length: 41 }, (_, j) => {
        const [dx, dy] = orbOffset(i, now / 1000 + j / 4, r, 1);
        return {
          transform:
            "translate3d(" +
            (dx - size / 2).toFixed(2) +
            "px," +
            (dy - size / 2).toFixed(2) +
            "px,0)",
        };
      });
      const animation = orb.animate(frames, { duration: 10000, fill: "both" });
      animation.startTime = now;
      animations.push(animation);
    }
  };
}
