// Cached botanical layers, drawn from the center out in a 1000-unit square.
// Only depth, opening, and the floating droplets need to change each frame.
function passionflower() {
  const { PI, cos, sin } = Math,
    tau = PI * 2;
  const noise = (i) => 0.5 + 0.5 * sin(i * 87.31 + sin(i * 33) * 73);
  const layer = (draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1200;
    const c = canvas.getContext("2d");
    c.scale(1.2, 1.2);
    c.translate(500, 500);
    c.lineCap = "round";
    c.lineJoin = "round";
    draw(c);
    return canvas;
  };
  function gradient(g, stops) {
    stops.forEach(([at, col]) => g.addColorStop(at, col));
    return g;
  }
  const metal = [
    [0, "#003d4c"],
    [0.05, "#48acbf"],
    [0.12, "#c3f6ff"],
    [0.16, "#378d9e"],
    [0.26, "#065b71"],
    [0.42, "#003848"],
    [0.54, "#003e4e"],
    [0.65, "#036a81"],
    [0.7, "#70daec"],
    [0.72, "#d4f9ff"],
    [0.754, "#257889"],
    [0.83, "#005164"],
    [0.97, "#00323f"],
    [1, "#88cfda"],
  ];
  function bead(c, x, y, r, glow = false) {
    if (r <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    if (glow) {
      c.fillStyle = gradient(c.createRadialGradient(0, 0, 0.7, 0, 0, 2.7), [
        [0, "#2fd4f094"],
        [1, "#39d3ef00"],
      ]);
      c.fillRect(-3, -3, 6, 6);
    }
    c.beginPath();
    c.arc(0, 0, 1, 0, tau);
    c.fillStyle = gradient(
      c.createRadialGradient(-0.31, -0.44, 0.04, -0.12, -0.1, 1.15),
      [
        [0, "#cbf7ff"],
        [0.12, "#caf7ff"],
        [0.25, glow ? "#55e3fb" : "#5bb6c8"],
        [0.48, glow ? "#05aecd" : "#005062"],
        [0.7, glow ? "#006a80" : "#003c4b"],
        [0.83, "#37c2da"],
        [0.95, "#c5f6ff"],
        [1, "#003d4b"],
      ],
    );
    c.fill();
    c.strokeStyle = "#005d7189";
    c.lineWidth = 0.05;
    c.stroke();
    c.beginPath();
    c.ellipse(-0.28, -0.48, 0.35, 0.12, -0.56, 0, tau);
    c.fillStyle = "#d0f8ffdb";
    c.fill();
    c.restore();
  }
  const petals = [0, 1].map((tier) =>
    layer((c) => {
      for (let j = 0; j < 5; j++) {
        const k = j + 5 * tier,
          len = 451 - 39 * tier - 25 * noise(k),
          bend = 45 + 45 * noise(k + 2);
        c.save();
        c.rotate(((j * 2 + tier) * PI) / 5 - 0.19 + 0.13 * noise(k));
        const blade = new Path2D();
        blade.moveTo(0, 0);
        blade.bezierCurveTo(-74, -131, -121, -270, -25, -len + 54);
        blade.bezierCurveTo(
          6,
          -len + 11,
          bend,
          -len + 40,
          bend + 14,
          -len - 15,
        );
        blade.bezierCurveTo(
          bend + 25,
          -len + 51,
          39,
          -len + 34,
          58,
          -len + 102,
        );
        blade.bezierCurveTo(114, -239, 65, -110, 0, 0);
        c.fillStyle = gradient(
          c.createLinearGradient(-95, -256, 82, -286),
          metal,
        );
        c.shadowBlur = 15;
        c.shadowColor = "#00324280";
        c.shadowOffsetY = 8;
        c.fill(blade);
        c.shadowColor = "transparent";
        c.strokeStyle = "#004b5d";
        c.lineWidth = 2;
        c.stroke(blade);
        c.clip(blade);
        for (let i = -10; i <= 10; i++) {
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(i * 3, -142, i * 12, -len + 97, bend + 12, -len - 14);
          c.strokeStyle =
            i === 0 ? "#c4f6ffc4" : i % 2 ? "#cdf7ff2b" : "#003d4e55";
          c.lineWidth = i === 0 ? 4 : 1.65;
          c.stroke();
        }
        c.fillStyle = gradient(c.createLinearGradient(0, -len, 0, -230), [
          [0, "#9cf0ffb0"],
          [0.12, "#1c90a52e"],
          [0.3, "#003d4d52"],
          [0.37, "#b4f4ff70"],
          [0.57, "#004d5d55"],
          [1, "#003a4aee"],
        ]);
        c.fillRect(-140, -500, 280, 500);
        c.restore();
      }
    }),
  );
  const corona = [0, 1].map((tier) =>
    layer((c) => {
      const n = tier ? 105 : 80;
      for (let j = 0; j < n; j++) {
        const len = (tier ? 318 : 378) + noise(j) * 41 + 18 * sin(j * 7),
          a = (tau * j) / n,
          drift = 22 * sin(j * 93);
        c.save();
        c.rotate(a);
        const thread = new Path2D();
        thread.moveTo(0, -115);
        thread.bezierCurveTo(28, -192, 54, -271, 10, -len + 56);
        thread.bezierCurveTo(
          -24,
          -len + 34,
          drift + 32,
          -len + 24,
          drift,
          -len,
        );
        c.strokeStyle = "#003848ce";
        c.lineWidth = tier ? 9 : 12;
        c.stroke(thread);
        c.strokeStyle = gradient(c.createLinearGradient(0, -205, 0, -len), [
          [0, "#00596b"],
          [0.21, "#bff5ff"],
          [0.33, "#52c8dc"],
          [0.37, "#004f61"],
          [0.5, "#003f50"],
          [0.55, "#c4f6ff"],
          [0.64, "#54bcce"],
          [0.68, "#005269"],
          [0.86, "#004456"],
          [1, "#70ecff"],
        ]);
        c.lineWidth = tier ? 6 : 8;
        c.stroke(thread);
        c.translate(-1.6, 0);
        c.strokeStyle = "#d4f9ffe6";
        c.lineWidth = 1;
        c.stroke(thread);
        bead(c, drift, -len, 3 + noise(j + 8) * 4, j % 11 === 1);
        c.restore();
      }
    }),
  );
  const halo = layer((c) => {
    for (let j = 0; j < 32; j++) {
      c.save();
      c.rotate((tau * j) / 32);
      const r = 295 + 40 * noise(j);
      c.beginPath();
      c.moveTo(-12, -140);
      c.quadraticCurveTo(21, -241, 0, -r);
      c.quadraticCurveTo(34, -232, 12, -140);
      c.fillStyle = gradient(c.createLinearGradient(0, -250, 25, -250), metal);
      c.fill();
      bead(c, 0, -r, 6 + noise(j) * 6, j % 5 === 0);
      c.restore();
    }
    c.beginPath();
    c.arc(0, 0, 253, 0, tau);
    c.fillStyle = "#004e62";
    c.fill();
    for (let j = 0; j < 100; j++)
      bead(c, 253 * cos((j * tau) / 100), 253 * sin((j * tau) / 100), 9);
  });
  function draw(c, x, y, r, p, t, orbs = 1) {
    c.save();
    c.translate(x, y);
    c.scale(r / 465, r / 465);
    const layers = [...petals, ...corona, halo];
    layers.forEach((pic, i) => {
      const open = ease((p - 0.08 * i) / 0.68);
      if (!open) return;
      const dir = i % 2 === 0 ? 1 : -1;
      c.save();
      c.rotate(
        dir * ((1 - open) * 0.62 + 0.022 * sin(t * 0.42 + i * 3) + 0.006 * t),
      );
      const scale = open * (1 + 0.014 * sin(i * 7 + t * 0.83));
      c.scale(scale, scale);
      c.drawImage(pic, -500, -500, 1000, 1000);
      c.restore();
    });
    if (orbs > 0)
      for (let j = 0; j < 21; j++) {
        const a =
          j * 2.39996 + t * (0.035 + 0.03 * noise(j)) + 0.05 * sin(t + j);
        const d =
          338 + orbs * (87 + 119 * noise(2 * j) + 28 * sin(j * 17 + t * 0.65));
        const s = orbs * (6 + Math.pow(noise(j + 3), 2) * 19);
        // Elliptical orbits leave headroom for the largest orb's glow.
        const vertical = 336 + (d - 336) * 0.62;
        bead(c, d * cos(a), vertical * sin(a) + 10 * sin(t * 1.4 + j), s, true);
      }
    c.restore();
  }
  return draw;
}
