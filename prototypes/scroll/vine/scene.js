// Read the portfolio palette once, outside the animation loop.
const scenePalette = (() => {
  const root = getComputedStyle(document.documentElement);
  const color = (key) => root.getPropertyValue(key).trim();
  return {
    ink: color("--ink"),
    paper: color("--paper"),
    stone: "#c6dfe5",
    turquoise: color("--turquoise"),
    deep: color("--accent"),
  };
})();

// Cache the streetscape, code blocks and roof independently of playback.
function createScene(item, index) {
  const find = (selector) => item.pane.querySelector(selector);
  const canvas = find("canvas"),
    ctx = canvas.getContext("2d"),
    phase = find(".phase"),
    code = find(".thought code"),
    phases = item.el.dataset.phases.split("|");
  code.style.setProperty("--characters", code.textContent.length);
  const drop = document.createElement("div");
  drop.className = "spark-drop";
  if (!index) drop.id = "spark-drop";
  drop.hidden = true;
  drop.setAttribute("aria-hidden", "true");
  document.body.append(drop);
  const { ink, paper, stone, turquoise, deep } = scenePalette;
  const parts = [
    { x: -99, width: 98 },
    { x: 0, width: 100 },
    { x: 99, width: 98 },
  ];
  // These four rectangular cuts line up with the top courses and right jamb.
  const cuts = [
    {
      section: 0,
      x: -25,
      y: -45,
      w: 50,
      h: 32,
      dx: -14,
      rise: 54,
      tilt: -0.14,
    },
    { section: 2, x: 25, y: -45, w: 50, h: 32, dx: 13, rise: 46, tilt: 0.14 },
    { section: 1, x: 0, y: -45, w: 72, h: 32, dx: 7, rise: 59, tilt: 0.065 },
    { section: 2, x: 39, y: -10, w: 22, h: 38, dx: 24, rise: 37, tilt: -0.14 },
  ];
  const typeSize = 6,
    center = 85,
    apex = -70;
  let roof, blocks, canvasBottom, illustration;
  // Other projects use the same ink, text edges, cached sprites and timing.
  let scale,
    w,
    h,
    backdrop,
    launchX,
    canvasTop,
    localHub,
    progress = 0,
    pruning = 0,
    playing = false,
    frame = 0,
    begin = 0;
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const impact = 0.76;
  const tools = {
    impact,
    box,
    line,
    disk,
    trim,
    casing,
    type,
    sprite,
    ink,
    paper,
    stone,
    deep,
    turquoise,
    ramp,
  };
  function setup(c) {
    c.setTransform(scale, 0, 0, scale, w / 2, h / 2 - center * scale);
    c.lineJoin = "round";
    c.lineCap = "round";
  }
  function box(c, x, y, width, height, fill, stroke = null, line = 1) {
    if (fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, width, height);
    }
    if (stroke) {
      c.lineWidth = line;
      c.strokeStyle = stroke;
      c.strokeRect(x, y, width, height);
    }
  }
  function line(c, points, color = ink, width = 1, fill = null) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (fill) {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
    if (color) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function disk(c, x, y, r, fill, stroke = null, width = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  function background() {
    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const c = sheet.getContext("2d");
    setup(c);
    const half = w / (2 * scale);
    // Keep the distant buildings subdued on the dark drafting grid.
    c.globalAlpha = 0.42;
    const horiz = 215;
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.strokeStyle = "#9ebfc7";
      for (let i = 0; i < 6; i++) {
        const x = 137 + i * 47,
          y = 130 + Math.sin(i * 9 + side * 2) * 32;
        box(c, x, y, 37, horiz - y, "#dceff3", "#bddce2");
        box(c, x + 5, y - 6, 21, 6, "#cae2e8");
        for (let a = 0; a < 4; a++)
          for (let b = y + 8; b < 208; b += 11)
            box(c, x + 5 + a * 8, b, 4, 6, "#f7fdff");
      }
      for (const [x, y, s] of [
        [187, 138, 1],
        [225, 152, 0.83],
        [273, 179, 0.58],
      ]) {
        const leaf = "#a8d2db";
        disk(c, x, y, 22 * s, leaf);
        disk(c, x - 9 * s, y + 19 * s, 21 * s, leaf);
        disk(c, x + 10 * s, y + 20 * s, 23 * s, leaf);
        line(
          c,
          [
            [x, horiz],
            [x, y - 7],
          ],
          "#588894",
          1.5,
        );
        for (let k = 0; k < 4; k++)
          line(
            c,
            [
              [x, y + k * 9 + 8],
              [x + (k % 2 ? -1 : 1) * 13 * s, y + k * 9 - 3],
            ],
            "#588894",
            1.3,
          );
      }
      for (let i = 0; i < 19; i++)
        box(c, 154 + 7 * i, 191, 4, 24, paper, "#76a2ad", 0.7);
      for (const y of [195, 208]) box(c, 156, y, 129, 2, "#88aeb9");
      for (let i = 0; i < 8; i++)
        disk(
          c,
          150 + i * 10,
          215,
          10 + 6 * Math.sin(i * 4),
          i % 2 ? "#70a1ac" : "#51828f",
        );
      for (let i = 0; i < 3; i++) {
        const x = 162 + i * 68,
          y = 66 + side * 9 + Math.cos(i * 2) * 13;
        line(
          c,
          [
            [x - 4, y],
            [x, y - 3],
            [x + 4, y],
            [x + 9, y - 4],
            [x + 13, y - 2],
          ],
          "#77a4b0",
          1.3,
        );
      }
      c.restore();
    }
    box(c, -half, horiz, half * 2, 20, "#f4fcfd");
    line(
      c,
      [
        [-half * 0.86, horiz],
        [half * 0.86, horiz],
      ],
      "#57828c",
      1.4,
    );
    line(
      c,
      [
        [-250, 221],
        [250, 221],
      ],
      "#98c4ce",
    );
    c.globalAlpha = 1;
    // Leave the loose sections' footprints visible under the moving façade.
    for (const part of parts) {
      box(
        c,
        part.x - part.width / 2,
        95,
        part.width,
        118,
        "#e0f3f6",
        "#6f96a2",
        1,
      );
      c.setLineDash([4, 4]);
      box(
        c,
        part.x - part.width / 2 + 4,
        99,
        part.width - 8,
        109,
        null,
        "#80a8b1",
        1.4,
      );
      c.setLineDash([]);
    }
    trim(c, -151, 212, 151, 212, 6);
    trim(c, -48, 217, 48, 217, 4.5);
    trim(c, -54, 223, 54, 223, 5);
    for (let i = 0; i < 3; i++)
      trim(
        c,
        -28 - i * 7,
        231 + i * 6,
        28 + i * 7,
        231 + i * 6,
        2.8,
        "#94c2ca",
        paper,
      );
    return sheet;
  }

  // Decorative Python, drawn once at device resolution. All the ink moves
  // with its own piece, even when the cursor tilts it away from the grid.
  const source = [
    null,
    [
      "def scan(item):",
      "crew.add(find(code))",
      "path = map.route()",
      "for day in run:",
      "crew.move(path)",
      "if idle: explore()",
      "return crew",
    ],
    [
      "def copy(clip):",
      "history.add(clip)",
      "for peer in devices:",
      "send(clip)",
      "if keyboard.open:",
      "paste(chosen)",
      "return history",
    ],
    [
      "def book(slot):",
      "shop = schedule()",
      "referrals.add()",
      "for day in calendar:",
      "sync(booking)",
      "show(specials)",
      "return shop",
    ],
    [
      "def parse(reply):",
      "if not events:",
      "call = read(text)",
      "for tool in calls:",
      "route(tool)",
      "result = run()",
      "return result",
    ],
    [
      "def check(site):",
      "for test in checks:",
      "status = probe()",
      "evidence.add()",
      "if api.failed:",
      "read(health)",
      "return diagnosis",
    ],
  ][index] ?? [
    "def build(home):",
    "    for part in home:",
    "        part.fit()",
    "    return home",
    "walls = join(parts)",
    "root = trace(issue)",
    "if root is not None:",
    "    solve(root)",
    "def attach(roof):",
    "    roof.bind(walls)",
    "    return roof",
    "home = build(plan)",
    "assert home.ready",
  ];
  function type(c, x, y, width, height, offset, color, size = typeSize) {
    c.save();
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    c.font = "500 " + size + "px Plex, monospace";
    c.fillStyle = color;
    for (let i = 0; i * size * 1.08 < height; i++) {
      const n = (i + offset) % source.length;
      const row =
        source[n].trim() + "  " + source[(n + 3) % source.length].trim();
      c.fillText(
        (row + "  ").repeat(Math.ceil(width / (size * 0.58 * row.length))),
        x,
        y + (i * 1.08 + 0.86) * size,
      );
    }
    c.restore();
  }

  // Lay tiny Python along each architectural edge, including the sloped
  // eaves. Cache the lettering with the piece it belongs to.
  function trim(c, x, y, ex, ey, width = 4.2, base = ink, text = paper) {
    const length = Math.hypot(ex - x, ey - y);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(ey - y, ex - x));
    box(c, 0, -width / 2, length, width, base);
    const size = Math.min(3.6, width * 0.88);
    type(c, 0, -size * 0.55, length, size * 1.08, 2, text, size);
    c.restore();
  }
  function casing(c, x, y, w, h, width = 4.2) {
    trim(c, x, y, x + w, y, width);
    trim(c, x + w, y, x + w, y + h, width);
    trim(c, x + w, y + h, x, y + h, width);
    trim(c, x, y + h, x, y, width);
  }
  function edgePath(c, points, width = 4.2, base = ink, text = paper) {
    for (let j = 1; j < points.length; j++)
      trim(c, ...points[j - 1], ...points[j], width, base, text);
  }
  // Sprites have a fixed local origin so rotating a piece never moves
  // its grab point independently of the cursor.
  function sprite(width, height, draw) {
    const image = document.createElement("canvas");
    const resolution = Math.max(2, scale);
    image.width = Math.ceil(width * resolution);
    image.height = Math.ceil(height * resolution);
    const c = image.getContext("2d");
    c.setTransform(
      resolution,
      0,
      0,
      resolution,
      image.width / 2,
      image.height / 2,
    );
    c.lineJoin = "round";
    draw(c);
    return (dest, x = 0, y = 0, w = width, h = height) =>
      dest.drawImage(
        image,
        image.width / 2 + (x - w / 2) * resolution,
        image.height / 2 + (y - h / 2) * resolution,
        w * resolution,
        h * resolution,
        -w / 2,
        -h / 2,
        w,
        h,
      );
  }
  function facade(part, index) {
    return sprite(part.width + 8, 130, (c) => {
      const a = part.width / 2;
      box(c, -a, -59, part.width, 118, paper);
      type(c, -a + 3, -56, part.width - 6, 112, index * 4, "#254953");
      casing(c, -a + 1.6, -58, part.width - 3.2, 116, 3.8);
      if (index === 1) {
        box(c, -34, -23, 68, 81, paper);
        casing(c, -33, -22, 66, 79, 3);
        box(c, -24, -15, 48, 74, ink);
        type(c, -21, 10, 43, 46, 6, "#d6f3f7");
        box(c, -19, -10, 38, 17, "#d6f3f7");
        for (const x of [-6, 7]) trim(c, x, -10, x, 7, 2.5);
        casing(c, -27, -15, 54, 72);
        disk(c, 17, 29, 3, paper, ink);
        for (const x of [-40, 40]) {
          box(c, x - 4, -20, 8, 78, paper);
          casing(c, x - 4, -20, 8, 77, 3.1);
          box(c, x - 7, 49, 14, 10, stone);
          casing(c, x - 7, 49, 14, 10, 2.9);
        }
        box(c, -47, -26, 94, 9, paper);
        casing(c, -46, -26, 92, 9, 3.5);
      } else {
        box(c, -32, -34, 64, 68, paper);
        box(c, -26, -28, 52, 56, ink);
        type(c, -24, -26, 48, 52, 3 + index, "#c9e9ef");
        trim(c, -26, 0, 26, 0, 4.5, paper, ink);
        trim(c, 0, -28, 0, 28, 4.5, paper, ink);
        casing(c, -29, -31, 58, 62);
        trim(c, -34, 35, 34, 35, 4.5);
      }
    });
  }
  function roofTile() {
    return sprite(350, 112, (c) => {
      // The lower edge is a single beam spanning the three pieces.
      const shape = [
        [-166, 43],
        [-131, -10],
        [-57, -10],
        [0, -51],
        [57, -10],
        [131, -10],
        [166, 43],
      ];
      line(c, shape, null, 0, ink);
      c.save();
      c.clip();
      type(c, -166, -14, 332, 58, 4, "#b1f2fc", typeSize + 0.6);
      c.restore();
      edgePath(c, shape, 4.8);
      const gable = [
        [-64, 42],
        [-64, 10],
        [0, -41],
        [64, 10],
        [64, 42],
      ];
      line(c, gable, null, 0, paper);
      c.save();
      c.clip();
      type(c, -64, -38, 128, 78, 5, "#365d67");
      c.restore();
      edgePath(c, gable);
      const peak = [
        [-76, 11],
        [0, -49],
        [76, 11],
      ];
      line(c, peak, ink, 12);
      edgePath(c, peak, 6, turquoise, deep);
      // Wrap tiny code around the round attic window as well.
      disk(c, 0, 8, 21, ink);
      c.save();
      c.translate(0, 8);
      c.font = "500 3.6px Plex, monospace";
      c.fillStyle = paper;
      const ringText = "def fit(frame): return frame.bind(parts)  ";
      for (const glyph of ringText) {
        c.fillText(glyph, -1, -17);
        c.rotate((2 * Math.PI) / ringText.length);
      }
      c.restore();
      disk(c, 0, 8, 15, turquoise, paper, 1);
      trim(c, 0, -7, 0, 23, 3);
      trim(c, -15, 8, 15, 8, 3);
      trim(c, -167, 44, 167, 44, 11);
      trim(c, -167, 44, 167, 44, 6, turquoise, deep);
    });
  }
  function measure() {
    const rect = canvas.getBoundingClientRect(),
      panel = item.pane.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio, 2);
    w = canvas.width = Math.max(1, Math.round(rect.width * dpr));
    h = canvas.height = Math.max(1, Math.round(rect.height * dpr));
    // On narrow screens crop the street, leaving room for both eaves and
    // the roof at its highest point. Desktop keeps its original framing.
    scale = index
      ? Math.min(w / 424, h / 263)
      : view.w <= 720
        ? Math.min(w / 341, h / 315)
        : Math.min(w / 374, h / 330);
    canvasTop = rect.top - panel.top;
    canvasBottom = canvasTop + rect.height;
    launchX = view.left + view.width * 0.72;
    if (index) {
      illustration = illustrate(index, tools);
      localHub = canvasTop + (h / 2 + illustration.target * scale) / dpr;
    } else {
      localHub = canvasTop + (h / 2 + (apex - center) * scale) / dpr;
      backdrop = background();
      blocks = parts.map(facade);
      roof = roofTile();
    }
    paint(progress);
  }
  function paint(t, fade = 1, seconds = t * 9.4) {
    progress = t;
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    // Fade to paper between cycles without rewinding the entire story.
    if (index && fade < 1) c.globalAlpha = Math.abs(fade * 2 - 1);
    if (index) {
      c.setTransform(scale, 0, 0, scale, w / 2, h / 2);
      c.lineJoin = "round";
      c.lineCap = "round";
      c.save();
      illustration.paint(c, t, fade, seconds);
      c.restore();
    } else paintHouse(c, t, fade);
    c.globalAlpha = 1;
    if (illustration?.prune) {
      pruning = ramp(t, 0.76, 0.98) * fade;
      item.el.toggleAttribute("data-pruned", pruning > 0.5);
    }
    caption(t, fade);
  }
  function paintHouse(c, t, fade) {
    c.drawImage(backdrop, 0, 0);
    setup(c);
    const reveal = ramp(t, 0.76, 0.846);
    const press = ramp(t, 0.846, 0.969);
    const light = ramp(t, 0.94, 0.995) * fade;
    // The cursor repairs two loose corners. Only four cuts can ever move,
    // so the windows and entrance remain legible throughout the loop.
    const drift = [
      ramp(t, 0.025, 0.13) - ramp(t, 0.164, 0.245) + ramp(t, 0.425, 0.56),
      ramp(t, 0.182, 0.28) - ramp(t, 0.317, 0.397),
      ramp(t, 0.334, 0.482),
      ramp(t, 0.542, 0.665),
    ];
    const clearance = 68 * (1 - press);
    const positions = [];
    for (const [i, part] of parts.entries()) {
      c.save();
      c.translate(part.x, 154);
      // Cut only the pieces currently in flight out of the cached image.
      c.beginPath();
      c.rect(-55, -66, 110, 132);
      cuts.forEach((cut, j) => {
        if (cut.section === i && drift[j] > 0 && clearance > 0)
          c.rect(cut.x - cut.w / 2, cut.y - cut.h / 2, cut.w, cut.h);
      });
      c.clip("evenodd");
      blocks[i](c);
      if (light > 0) {
        c.globalAlpha = light;
        if (i === 1) {
          for (const x of [-19, -5, 8]) box(c, x, -10, 11, 17, turquoise);
        } else {
          for (const x of [-25, 2])
            for (const y of [-27, 2]) box(c, x, y, 23, 25, "#49dbf293");
        }
      }
      c.restore();
    }
    cuts.forEach(({ section, x, y, w, h, dx, rise, tilt }, i) => {
      const lift = Math.min(
        clearance,
        drift[i] * (rise + 2 * Math.sin(26 * t + i)),
      );
      const f = lift / rise;
      const px = parts[section].x + x + dx * f,
        py = 154 + y - lift;
      positions.push([px, py]);
      if (!lift) return;
      c.save();
      c.translate(px, py);
      c.rotate(tilt * f);
      c.shadowColor = "rgba(10,49,58," + 0.26 * clamp(f) + ")";
      c.shadowBlur = scale * 5;
      c.shadowOffsetY = scale * 3;
      blocks[section](c, x, y, w, h);
      c.shadowColor = "transparent";
      const grab =
        i === 0
          ? ramp(t, 0.145, 0.164) - ramp(t, 0.238, 0.245)
          : i === 1
            ? ramp(t, 0.3, 0.317) - ramp(t, 0.39, 0.397)
            : 0;
      if (grab > 0) {
        c.globalAlpha = grab;
        for (const sx of [-1, 1])
          for (const sy of [-1, 1])
            box(c, (sx * w) / 2 - 3, (sy * h) / 2 - 3, 6, 6, paper, ink, 1.4);
      }
      c.restore();
    });
    if (reveal > 0) {
      c.save();
      c.globalAlpha = fade;
      c.translate(0, 47 - clearance);
      c.beginPath();
      c.rect(-175 * reveal, -56, 350 * reveal, 112 * clamp(reveal * 1.7));
      c.clip();
      roof(c);
      c.restore();
    }
    if (t >= 0.76 && reveal < 1) {
      c.globalAlpha = 1 - reveal;
      disk(c, 0, apex, 10 + reveal * 18, null, deep, 2);
      disk(c, 0, apex, 9, turquoise, deep);
      c.globalAlpha = 1;
    }
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++)
        disk(c, side * (136 + 8 * j), 211, 7 + 3 * (j % 3), "#325e68", ink);
    // Follow the same corner through the entire drag.
    if (t > 0.058 && t < 0.55) {
      const pos = (i) => positions[i];
      const mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);
      const [x, y] =
        t < 0.245
          ? mix([-24, 213], pos(0), ramp(t, 0.058, 0.148))
          : t < 0.397
            ? mix(pos(0), pos(1), ramp(t, 0.245, 0.305))
            : mix(pos(1), [19, 128], ramp(t, 0.397, 0.495));
      c.save();
      c.globalAlpha = ramp(t, 0.058, 0.09) - ramp(t, 0.49, 0.55);
      c.translate(x, y);
      c.shadowColor = "#052f3b55";
      c.shadowBlur = 4;
      const cursor = [
        [0, 0],
        [2, 31],
        [10, 23],
        [17, 37],
        [24, 33],
        [16, 20],
        [28, 19],
      ];
      line(c, cursor, "white", 3.4, ink);
      c.restore();
    }
  }
  function caption(t, fade) {
    if (t >= 0.645 && t < impact) {
      const f = clamp((t - 0.645) / (impact - 0.645));
      const it = item;
      const x =
        launchX +
        (view.left +
          view.width / 2 +
          ((illustration?.targetX || 0) * scale) /
            Math.min(devicePixelRatio, 2) -
          launchX) *
          ease((f - 0.24) / 0.76);
      const flight = it.paneTop - it.y + localHub;
      const y = it.y + flight * f * f;
      drop.style.transform =
        "translate(" +
        (x - 7.5) +
        "px," +
        (y - 7.5) +
        "px) scale(" +
        (1 + f * 0.16) +
        ")";
      drop.hidden = flight <= 0;
    } else drop.hidden = true;
    const step = t < 0.5 ? 0 : t < impact ? 1 : 2;
    const label = "0" + (step + 1) + " / " + phases[step];
    if (phase.textContent !== label) phase.textContent = label;
    code.style.opacity = fade;
    code.style.clipPath =
      "inset(0 " + (100 - 100 * ramp(t, 0.5, 0.64)) + "% 0 0)";
  }
  function stop(t) {
    if (!playing && progress === t) return;
    cancelAnimationFrame(frame);
    playing = false;
    paint(t);
  }
  function play() {
    if (calm.checked) {
      stop(1);
      return;
    }
    stop(0);
    playing = true;
    begin = performance.now();
    let lastPaint = 0;
    function tick(now) {
      if (index && now - lastPaint < 30) {
        frame = requestAnimationFrame(tick);
        return;
      }
      lastPaint = now;
      // A scroll event can start playback after this frame's timestamp.
      // Keep route indices in range even on that first, coalesced frame.
      const elapsed = Math.max(0, now - begin);
      const duration = illustration?.duration ?? 9400;
      const value = clamp(elapsed / duration);
      // Give the new scenes more time after impact. The house retains its
      // original timing and all players still land their drop at phase .76.
      const t =
        !index || value === 1
          ? value
          : value < 0.35
            ? (value * 0.5) / 0.35
            : value < 0.55
              ? 0.5 + ((value - 0.35) * (impact - 0.5)) / 0.2
              : impact + ((value - 0.55) * (1 - impact)) / 0.45;
      const hold = duration + (illustration?.hold ?? 1800);
      // Leave the resolution onscreen before returning to the opening pose.
      if (
        value < 1 ||
        progress !== 1 ||
        elapsed >= hold ||
        illustration?.animateHold
      ) {
        paint(t, 1 - ease((elapsed - hold) / 620), elapsed / 1000);
        wake();
      }
      if (elapsed >= hold + 620) begin = now;
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    measure,
    stop,
    play,
    get top() {
      return canvasTop;
    },
    get bottom() {
      return canvasBottom;
    },
    get launchX() {
      return launchX;
    },
    get playing() {
      return playing;
    },
    get pruning() {
      return pruning;
    },
    get progress() {
      return progress;
    },
  };
}
