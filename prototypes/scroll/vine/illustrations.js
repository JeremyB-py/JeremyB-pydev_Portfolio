// Figures share the house's paper, tiny Python edges and 2D drawing tools.
// Each project builds its own cached scenery when measured. Coordinates are
// centered on the canvas, with 424 x 263 units guaranteed to fit.
function illustrate(index, tools) {
  const {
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
    impact,
  } = tools;
  const shadow = "#86adb8",
    pale = "#d3f4f9",
    gray = "#486f7b";
  const { sin, cos, PI } = Math;
  function pose(c, x, y, draw, zoom = 1, rotation = 0, opacity = 1) {
    if (zoom <= 0 || opacity <= 0) return;
    c.save();
    c.translate(x, y);
    c.scale(zoom, zoom);
    c.rotate(rotation);
    c.globalAlpha *= opacity;
    draw(c);
    c.restore();
  }
  function text(c, word, x, y, size = 14, color = ink) {
    c.fillStyle = color;
    c.textAlign = "center";
    c.font = "500 " + size + "px Plex, monospace";
    c.fillText(word, x, y);
    c.textAlign = "start";
  }
  function oval(c, x, y, w, h, fill, stroke = ink, weight = 2) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke();
    }
  }
  function panel(c, x, y, w, h, bg = paper, edge = 4.2) {
    box(c, x, y, w, h, bg);
    casing(c, x, y, w, h, edge);
  }
  function code(c, x, y, w, h, offset = 0, dark = false, size = 6) {
    box(c, x, y, w, h, dark ? ink : paper);
    type(c, x, y, w, h, offset, dark ? "#bceaf2" : "#3c636d", size);
  }
  function ground(c, y) {
    line(
      c,
      [
        [-204, y],
        [204, y],
      ],
      gray,
      1.6,
    );
    for (let j = 0; j < 4; j++)
      box(c, -171 + j * 92, y + 6, 60 - j * 4, 1.5, shadow);
  }
  function pulse(c, x, y, f, size = 42) {
    if (f <= 0 || f >= 1) return;
    c.save();
    c.globalAlpha *= 1 - f;
    disk(c, x, y, 5 + f * size, null, deep, 2);
    for (let k = 0; k < 10; k++) {
      const a = (k * PI) / 5,
        r = 9 + f * size;
      line(
        c,
        [
          [x + r * cos(a), y + r * sin(a)],
          [x + (r + 9) * cos(a), y + (r + 9) * sin(a)],
        ],
        deep,
        2.5,
      );
    }
    c.restore();
  }
  function check(c, x, y, r = 13) {
    disk(c, x, y, r, turquoise, ink, 2.5);
    line(
      c,
      [
        [x - 0.53 * r, y],
        [x - 0.12 * r, y + 0.39 * r],
        [x + 0.52 * r, y - 0.38 * r],
      ],
      ink,
      r * 0.21,
    );
  }
  function wire(c, points, width = 6, on = false) {
    line(c, points, ink, width + 3);
    line(c, points, on ? turquoise : paper, width);
    if (!on)
      for (let j = 1; j < points.length; j++)
        trim(c, ...points[j - 1], ...points[j], width - 0.7, paper, ink);
  }
  // Hold the resolved pose, then reset the movable pieces as the caption fades.
  const reset = (t, fade) => (fade < 0.5 ? 0 : t);
  return [null, stock, clipboard, shop, terminal, diagnosis, studio][index]();

  function studio() {
    // The spark arrives at the west edge of the tilted orbit. The last
    // control point directly above the join gives both paths a vertical tangent.
    const targetX = 13,
      target = 24,
      center = 103;
    const orbit = (a) => [center + 90 * cos(a), 33 * sin(a) - 24 * cos(a)];
    const sky = sprite(424, 260, (c) => {
      for (let j = 0; j < 46; j++) {
        const x = 199 * sin(j * 17.2),
          y = 103 * cos(j * 8.67);
        if (j % 7) disk(c, x, y, 0.6 + (j % 3) * 0.38, shadow);
        else {
          line(
            c,
            [
              [x - 3, y],
              [x + 3, y],
            ],
            deep,
            1.4,
          );
          line(
            c,
            [
              [x, y - 4],
              [x, y + 4],
            ],
            deep,
            1.4,
          );
        }
      }
      oval(c, -143, 84, 64, 10, stone, null);
      // Layered silhouettes and two crossed logs, all edged in source code.
      for (const [x, y, size] of [
        [-86, 70, 0.8],
        [-183, 67, 1.1],
        [-59, 75, 0.48],
      ]) {
        pose(
          c,
          x,
          y,
          (c) => {
            trim(c, 0, -18, 0, 5, 6);
            for (let i = 0; i < 3; i++) {
              const r = 18 - i * 3,
                h = -9 - i * 15;
              line(
                c,
                [
                  [-r, h],
                  [0, h - 31],
                  [r, h],
                ],
                ink,
                1.6,
                i === 2 ? pale : stone,
              );
              trim(c, 0, h - 30, r, h, 3.5);
            }
          },
          size,
        );
      }
      for (const dir of [1, -1]) {
        trim(c, -145 - dir * 30, 69, -145 + dir * 30, 86, 11);
        disk(c, -145 + dir * 30, 86, 5.5, paper, ink, 1.8);
        disk(c, -145 + dir * 30, 86, 2, deep);
      }
    });
    const world = sprite(180, 180, (c) => {
      disk(c, 0, 0, 65, pale, ink, 3.5);
      c.save();
      c.clip();
      type(c, -68, -66, 136, 134, 2, "#85cedc", 4);
      for (const land of [
        [
          [-71, -32],
          [-31, -62],
          [-18, -46],
          [-21, -32],
          [1, -25],
          [-12, -5],
          [-30, -9],
          [-36, 6],
          [-58, -3],
        ],
        [
          [-40, 8],
          [-18, 2],
          [4, 14],
          [-6, 32],
          [-23, 53],
          [-33, 31],
        ],
        [
          [19, -68],
          [39, -27],
          [24, -18],
          [12, -3],
          [26, 16],
          [44, 17],
          [51, 40],
          [72, 2],
          [60, -54],
        ],
      ]) {
        c.save();
        line(c, land, ink, 2, ink);
        c.clip();
        type(c, -68, -66, 136, 134, 0, turquoise, 5);
        c.restore();
      }
      c.restore();
      // Buildings and firs follow the curvature of the miniature world.
      for (const angle of [
        -0.6, -0.27, 0.04, 0.34, 0.63, 2.65, 2.96, 3.24, 3.5,
      ]) {
        pose(
          c,
          0,
          0,
          (c) => {
            if (angle < 0.2) {
              const h = angle < -0.4 ? 12 : angle < 0 ? 21 : 16;
              panel(c, -8, -64 - h, 16, h, paper, 3);
              for (let y = 5; y < h - 2; y += 5)
                box(c, -4, -64 - y, 8, 2.6, deep);
            } else {
              line(
                c,
                [
                  [-8, -64],
                  [0, -83],
                  [8, -64],
                ],
                ink,
                2,
                turquoise,
              );
              trim(c, 0, -82, 0, -61, 3);
            }
          },
          1,
          angle,
        );
      }
    });
    function star(c) {
      const points = [];
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 4 : i === 12 ? 21 : i % 4 ? 9 : 14;
        points.push([r * cos((i * PI) / 8), r * sin((i * PI) / 8)]);
      }
      c.shadowBlur = 12;
      c.shadowColor = turquoise;
      line(c, points, deep, 2, paper);
      disk(c, 0, 0, 3, turquoise);
    }
    return {
      targetX,
      target,
      duration: 8200,
      hold: 1600,
      paint(c, t, fade, seconds) {
        t = reset(t, fade);
        sky(c);
        const join = ramp(t, 0.54, 0.72);
        const end = [targetX - 38 * (1 - join), target - 23 * (1 - join)];
        const path = (u) => {
          const v = 1 - u;
          return [
            -145 * v ** 3 -
              3 * 112 * v * v * u +
              3 * end[0] * v * u * u +
              end[0] * u ** 3,
            40 * v ** 3 -
              3 * 54 * v * v * u -
              3 * 68 * v * u * u +
              end[1] * u ** 3,
          ];
        };
        const drawPath = (fn, a, b, n, color, size) =>
          line(
            c,
            Array.from({ length: n + 1 }, (_, i) => fn(a + ((b - a) * i) / n)),
            color,
            size,
          );
        const fly = ramp(t, 0.025, 0.43);
        const around = ramp(t, impact, 1);
        const angle = PI - 2.55 * PI * around;
        c.setLineDash([4, 5]);
        drawPath(orbit, PI, 2 * PI, 56, gray, 2);
        drawPath(path, 0, 1, 45, gray, 2);
        c.setLineDash([]);
        drawPath(path, 0, fly, 45, deep, 3);
        if (angle < 0) drawPath(orbit, 0, Math.max(-PI, angle), 56, deep, 3);
        // Draw the far side spark before the globe for natural occlusion.
        const [sx, sy] = orbit(angle);
        if (around && sin(angle) < 0) pose(c, sx, sy, star);
        pose(c, center, 0, world);
        // Orbit in front of the globe on the lower half, behind it on the upper.
        drawPath(orbit, PI, 0, 56, paper, 7);
        drawPath(orbit, PI, 0, 56, ink, 3);
        if (around) drawPath(orbit, PI, Math.max(0, angle), 56, turquoise, 3);
        const bob = 3 * sin(6 * seconds);
        pose(c, -145, 69, (c) => {
          c.beginPath();
          c.moveTo(-5, 0);
          c.bezierCurveTo(-30, -3, -15, -34, -15, -34);
          c.quadraticCurveTo(-15, -24, -9, -24);
          c.quadraticCurveTo(2, -34, -3 + bob, -54);
          c.bezierCurveTo(18, -42, 9, -21, 18, -30);
          c.quadraticCurveTo(28, -6, 6, 0);
          c.fillStyle = turquoise;
          c.fill();
          c.strokeStyle = ink;
          c.lineWidth = 2.8;
          c.stroke();
          line(
            c,
            [
              [-8, -2],
              [2, -25 + bob],
              [9, -2],
            ],
            null,
            0,
            paper,
          );
        });
        const edit = ramp(t, 0.42, 0.5) - ramp(t, 0.71, impact);
        if (edit) {
          pose(
            c,
            0,
            0,
            (c) => {
              line(c, [[end[0], -68], end], gray, 1.5);
              disk(c, end[0], -68, 4, paper, ink, 2);
              disk(c, targetX, target, 7, paper, deep, 2);
              box(c, end[0] - 5, end[1] - 5, 10, 10, turquoise, ink, 2);
              pose(c, end[0] - 2, end[1] + 3, (c) =>
                line(
                  c,
                  [
                    [0, 0],
                    [-3, 26],
                    [5, 20],
                    [10, 29],
                    [15, 26],
                    [10, 17],
                    [19, 16],
                  ],
                  paper,
                  2,
                  ink,
                ),
              );
            },
            1,
            0,
            edit,
          );
        }
        pulse(c, targetX, target, ramp(t, impact, 0.815), 32);
        if (t < impact) {
          pose(c, ...path(fly), star, 1 - 0.8 * edit);
        } else if (sin(angle) >= 0) pose(c, sx, sy, star);
      },
    };
  }

  function stock() {
    const wing = sprite(67, 83, (c) => {
      const path = [
        [-30, 31],
        [-31, 2],
        [-16, -22],
        [24, -39],
        [30, -35],
        [26, -3],
        [7, 12],
        [23, 19],
        [12, 35],
        [-8, 38],
      ];
      line(c, path, ink, 3, ink);
      c.save();
      c.clip();
      type(c, -32, -38, 65, 78, 4, turquoise, 5.7);
      c.restore();
      disk(c, 8, -12, 11, turquoise, ink, 3);
      disk(c, 8, -12, 5, ink);
      line(
        c,
        [
          [-26, 19],
          [0, -5],
        ],
        turquoise,
        3,
      );
    });
    const face = sprite(76, 100, (c) => {
      for (const s of [-1, 1]) {
        line(
          c,
          [
            [s * 8, -17],
            [s * 17, -38],
            [s * 29, -43],
          ],
          ink,
          3.4,
        );
        disk(c, s * 29, -43, 4.5, turquoise, ink);
      }
      oval(c, 0, 24, 15, 23, ink);
      for (let j = 0; j < 3; j++) box(c, -11, 19 + 7 * j, 22, 3, turquoise);
      oval(c, 0, -3, 29, 25, turquoise, ink, 3);
      for (const s of [-1, 1]) {
        oval(c, s * 13, -6, 6, 9, ink);
        disk(c, s * 13 - 1, -9, 2, paper);
      }
      line(
        c,
        [
          [-5, 4],
          [0, 7],
          [5, 4],
        ],
        ink,
        2,
      );
    });
    const core = [false, true].map((lit) =>
      sprite(112, 101, (c) => {
        panel(c, -50, -44, 100, 88, lit ? pale : stone);
        for (const sign of [-1, 1]) {
          pose(
            c,
            0,
            -3,
            (c) => {
              const points = Array.from({ length: 20 }, (_, j) => {
                const a = -0.13 - j * 0.128;
                return [28 * cos(a), 28 * sin(a)];
              });
              line(c, points, lit ? deep : gray, 7);
              line(
                c,
                [
                  [-34, -25],
                  [-27, -4],
                  [-11, -19],
                ],
                null,
                0,
                lit ? deep : gray,
              );
            },
            1,
            sign === 1 ? 0 : PI,
          );
        }
      }),
    );
    function moth(c, t) {
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        pose(c, 44, -3, wing, 1, 0.15 + 0.22 * sin(t * 93));
        c.restore();
      }
      face(c);
    }
    // Scan, recruit, battle and claim an outpost. Keep the surrounding
    // systems recognizable as the exploration mode moves into the center.
    const icons = [
      (c) => {
        let x = -27;
        for (let j = 0; x < 26; j++) {
          const w = [2, 1, 4, 1, 3, 2, 1][j % 7];
          box(c, x, -19, w, 38, ink);
          x += w + 2;
        }
        trim(c, -31, -2, 31, -2, 5, deep, turquoise);
      },
      (c) => pose(c, 0, 0, (d) => moth(d, 0), 0.41),
      (c) => {
        for (const s of [-1, 1]) {
          pose(
            c,
            0,
            0,
            (c) => {
              line(
                c,
                [
                  [-5, 10],
                  [-5, -24],
                  [0, -33],
                  [5, -24],
                  [5, 10],
                ],
                ink,
                2.6,
                paper,
              );
              trim(c, 0, -23, 0, 9, 3, deep, turquoise);
              trim(c, -13, 11, 13, 11, 6);
              trim(c, 0, 13, 0, 30, 7);
              disk(c, 0, 30, 4, deep, ink, 2);
            },
            1,
            s * 0.76,
          );
        }
      },
      (c) => {
        trim(c, -16, -29, -16, 26, 5);
        line(
          c,
          [
            [-14, -26],
            [25, -26],
            [13, -13],
            [25, 0],
            [-14, 0],
          ],
          ink,
          3,
          turquoise,
        );
        type(c, -12, -24, 24, 21, 3, deep, 5);
        trim(c, -28, 26, 0, 26, 6);
      },
    ];
    // Cache the desaturated tiles too. No per-frame filters on the phone.
    const tiles = icons.map((draw) => {
      const tile = sprite(92, 92, (c) => {
        panel(c, -42, -42, 84, 84, pale);
        trim(c, -40, -36, 40, -36, 6, turquoise, deep);
        draw(c);
      });
      const muted = sprite(92, 92, (c) => {
        c.filter = "grayscale(1)";
        tile(c);
      });
      return [tile, muted];
    });
    const nodes = [
      [-61, 25],
      [-30, -7],
      [-50, -48],
      [0, -56],
      [36, -30],
      [60, 1],
      [34, 46],
      [-14, 50],
      [8, 12],
    ];
    const routes = [
      [0, 1, 2, 3, 4, 5, 6, 7, 0],
      [1, 8, 4, 3, 2, 1, 0, 7, 8, 6, 5, 4, 8, 1],
    ];
    // Keep navigation and travellers on the same live canvas. Losing a
    // cached bitmap on a memory-constrained device can only hide lettering.
    const texture = sprite(188, 188, (c) => {
      casing(c, -90, -90, 180, 180, 6);
      type(c, -79, -79, 158, 158, 3, "#23505b", 6);
    });
    const paths = routes.map((path) => path.map((i) => nodes[i]));
    function explore(c, time) {
      box(c, -90, -90, 180, 180, ink);
      texture(c);
      box(c, -84, -84, 168, 168, null, turquoise, 3);
      for (const path of paths) line(c, path, "#61b9c8", 3.2);
      nodes.forEach(([x, y], i) => {
        disk(c, x, y, i === 8 ? 11 : 8, ink, turquoise, 3);
        disk(c, x, y, i === 8 ? 5 : 3, paper);
      });

      for (let j = 0; j < 3; j++) {
        const path = routes[j % 2],
          step = (time * 2.35 + j * 3.3) % (path.length - 1);
        const seg = Math.floor(step),
          p = step - seg;
        const [x, y] = nodes[path[seg]].map(
          (v, i) => v + (nodes[path[seg + 1]][i] - v) * p,
        );
        disk(c, x, y, 11, "#57d9ee44");
        disk(c, x, y, 5.8, paper, deep, 1.5);
      }
    }
    return {
      target: 0,
      targetX: 158,
      animateHold: true,
      paint(c, t, fade, seconds) {
        t = reset(t, fade);
        const dull = ramp(t, 0.16, 0.49),
          lift = ramp(t, 0.76, 0.84),
          move = ramp(t, 0.806, 0.908),
          bloom = ramp(t, 0.89, 0.996);
        for (let j = 0; j < 4; j++) {
          const sign = j < 2 ? -1 : 1,
            dir = j % 2 === 0 ? -1 : 1;
          const x = 158 * sign,
            y = dir * (sign === 1 ? 83 - 22 * move : 61);
          const light =
            1 - dull + ramp(bloom, 0.12 + j * 0.08, 0.74 + j * 0.08);
          const link = [
            [sign * 82, dir * 37],
            [sign * 103, dir * 37],
            [sign * 120, y],
            [x, y],
          ];
          line(c, link, gray, 7);
          line(c, link, paper, 3);
          if (light) pose(c, 0, 0, (c) => line(c, link, deep, 4), 1, 0, light);
          const size =
            (j < 2 ? 1 : 0.84 + 0.16 * move) *
            (0.72 + 0.28 * ramp(t, 0.025 * j, 0.1 + 0.025 * j));
          pose(c, x, y, tiles[j][1], size, 0, 0.55);
          pose(c, x, y, tiles[j][0], size, 0, light);
        }
        if (move < 1)
          line(
            c,
            [
              [80, 0],
              [157, 0],
            ],
            deep,
            5,
          );
        panel(c, -89, -89, 178, 178, stone);
        type(c, -84, -84, 168, 168, 1, shadow, 6);
        const old = (c) => {
          core[0](c);
          pose(c, 0, 0, core[1], 1, 0, 1 - dull);
        };
        pose(
          c,
          -50 * lift,
          -126 * lift,
          old,
          1.67 - 1.05 * lift,
          -0.24 * lift,
          1 - lift,
        );
        const x = 158 * (1 - move),
          y = -34 * sin(PI * move);
        pose(
          c,
          x,
          y,
          (c) => explore(c, seconds),
          0.408 + 0.592 * move,
          -0.09 * sin(PI * move),
        );
        pulse(c, 158, 0, ramp(t, 0.76, 0.82), 46);
        pulse(c, 0, 0, ramp(t, 0.905, 0.995), 118);
      },
    };
  }

  function clipboard() {
    const image = sprite(118, 87, (c) => {
      panel(c, -56, -40, 112, 80, pale, 3.7);
      disk(c, 27, -20, 10, turquoise, deep);
      line(
        c,
        [
          [-52, 18],
          [-15, -27],
          [21, 19],
          [34, 6],
          [52, 26],
          [52, 36],
          [-52, 36],
        ],
        ink,
        2,
        ink,
      );
      c.save();
      c.clip();
      type(c, -54, -27, 108, 62, 4, turquoise, 6);
      c.restore();
      line(
        c,
        [
          [-30, -9],
          [-15, -27],
          [-1, -9],
          [-11, -13],
          [-17, -8],
          [-21, -13],
        ],
        paper,
        1,
        paper,
      );
    });
    const map = sprite(424, 260, (c) => {
      panel(c, -207, -64, 110, 85, ink);
      box(c, -202, -59, 100, 68, paper);
      trim(c, -152, 21, -152, 36, 10);
      trim(c, -181, 36, -123, 36, 6);
      pose(c, -152, -25, image, 0.76);
      code(c, 119, -95, 84, 155, 3, true);
      casing(c, 119, -95, 84, 155, 4);
      box(c, 124, -84, 74, 132, paper);
      box(c, 148, -91, 26, 3, paper);
      box(c, 150, 52, 23, 3, paper);
      for (let i = 0; i < 4; i++) box(c, 131, 15 + 7 * i, 59 - i * 7, 3, stone);
      // A straight road has a very visible end, even before the clip moves.
      line(
        c,
        [
          [-96, -24],
          [28, -24],
        ],
        ink,
        21,
      );
      c.setLineDash([6, 6]);
      line(
        c,
        [
          [-94, -24],
          [28, -24],
        ],
        paper,
        2,
      );
      c.setLineDash([]);
      text(c, "APP", -54, -49, 16, deep);
      for (let j = 0; j < 7; j++) {
        const y = -99 + 19 * j;
        panel(c, 24, y, 46, 18, stone, 3);
        if (j % 2 === 0) trim(c, 47, y, 47, y + 18, 2.5);
        type(c, 27, y + 3, 39, 13, j, gray, 5.2);
      }
      disk(c, 47, -24, 24, paper, ink, 3);
      box(c, 32, -28, 30, 8, ink);
      text(c, "ANDROID", 47, -110, 15, deep);
    });
    const keys = sprite(106, 77, (c) => {
      box(c, -52, -37, 104, 74, shadow);
      box(c, -52, -36, 104, 23, ink);
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 10; k++) {
          if (j === 3 && k > 1 && k < 8) continue;
          box(c, -49 + k * 10, -10 + 11 * j, 8, 9, paper);
          disk(c, -45 + k * 10, -6 + 11 * j, 1, gray);
        }
      box(c, -29, 23, 58, 9, paper);
    });
    // Sample the bypass once so the clip stays on its road, including each bump.
    const route = [
      [-41, -24],
      [-52, -10],
      [-70, 1],
      [-72, 17],
      [-95, 35],
      [-84, 49],
      [-104, 65],
      [-94, 79],
      [-74, 71],
      [-52, 76],
      [-27, 76],
      [0, 76],
      [28, 76],
      [57, 76],
      [78, 65],
      [91, 73],
      [102, 51],
      [94, 39],
      [108, 21],
      [99, 5],
      [121, -24],
      [161, -24],
    ];
    return {
      target: -24,
      targetX: -41,
      paint(c, t, fade) {
        t = reset(t, fade);
        const approach = ramp(t, 0.04, 0.45),
          turn = ramp(t, 0.76, 0.986),
          keyboard = ramp(t, 0.765, 0.848),
          finish = ramp(t, 0.944, 1);
        map(c);
        const start = -151 + 110 * approach;
        if (start > -97)
          line(
            c,
            [
              [-97, -24],
              [start, -24],
            ],
            turquoise,
            5,
          );
        const n = turn * (route.length - 1),
          i = Math.min(Math.floor(n), route.length - 2);
        const [x, y] = route[i].map(
          (v, k) => v + (route[i + 1][k] - v) * (n - i),
        );
        if (turn) {
          const road = route.slice(0, i + 1).concat([[x, y]]);
          line(c, road, ink, 16);
          line(c, road, turquoise, 10);
          c.setLineDash([4, 6]);
          line(c, road, deep, 1.8);
          c.setLineDash([]);
          pose(
            c,
            0,
            76,
            (c) => {
              keys(c);
              casing(c, -52, -37, 104, 74, 3);
              text(c, "KEYBOARD", 0, -19, 15, turquoise);
            },
            keyboard,
          );
        }
        const zoom = 0.76 - 0.44 * ramp(t, 0.04, 0.17) + 0.23 * finish;
        pose(
          c,
          turn ? x : start,
          turn ? y : -24,
          image,
          zoom,
          turn ? 0.11 * sin(n * 2) * (1 - finish) : 0,
        );
        pulse(c, -41, -24, ramp(t, 0.76, 0.84));
        if (finish) pose(c, 187, -2, (c) => check(c, 0, 0), finish);
      },
    };
  }

  function shop() {
    const storefront = sprite(424, 259, (c) => {
      ground(c, 103);
      for (const side of [-1, 1]) {
        const x = side * 177;
        for (let j = 0; j < 3; j++)
          disk(c, x + sin(j * 4) * 10, 22 + 17 * j, 17, shadow, gray);
        line(
          c,
          [
            [x, 78],
            [x, 23],
          ],
          ink,
          2,
        );
        line(
          c,
          [
            [x, 54],
            [x + 10, 43],
          ],
          ink,
          2,
        );
        code(c, x - 14, 74, 28, 28, 1);
        casing(c, x - 14, 74, 28, 28, 3);
      }
      code(c, -143, -62, 286, 163, 1);
      casing(c, -143, -62, 286, 163);
      panel(c, -150, -98, 300, 44, ink);
      text(c, "THE WRINKLE WITCH", 0, -68, 21, paper);
      for (const side of [-1, 1]) {
        disk(c, side * 125, -76, 10, paper);
        disk(c, side * 125 + 5, -79, 9, ink, null);
      }
      for (let j = 0; j < 11; j++) {
        const x = -154 + j * 28;
        const dark = j % 2 === 0;
        line(
          c,
          [
            [x, -56],
            [x + 28, -56],
            [x + 28, -20],
            [x, -20],
          ],
          ink,
          1,
          dark ? ink : paper,
        );
        disk(c, x + 14, -20, 14, dark ? ink : paper, ink, 1);
        type(c, x + 2, -52, 24, 35, j, dark ? paper : gray, 5.2);
      }
      trim(c, -155, -56, 155, -56);
      for (const s of [-1, 1]) {
        panel(c, 89 * s - 41, 4, 82, 78, stone);
        trim(c, 89 * s - 45, 82, 89 * s + 45, 82, 7);
      }
      panel(c, -34, 3, 68, 98, ink);
      box(c, -27, 10, 54, 65, paper);
      disk(c, 23, 84, 3, paper);
      trim(c, -153, 104, 153, 104, 6);
    });
    const cards = [-1, 0, 1].map((s, i) =>
      sprite(68, 62, (c) => {
        panel(c, -29, -26, 58, 52, paper, 3);
        if (i === 0) {
          box(c, -26, -24, 52, 11, ink);
          for (const x of [-16, 16]) box(c, x, -30, 4, 12, deep);
          for (let j = 0; j < 3; j++)
            for (let k = 0; k < 4; k++)
              box(
                c,
                -21 + 12 * k,
                -8 + 10 * j,
                6,
                6,
                j === 1 && k === 2 ? deep : ink,
              );
        } else if (i === 1) {
          for (const x of [-10, 10]) {
            disk(c, x, -6, 6, ink);
            oval(c, x, 9, 9, 7, ink);
          }
          line(
            c,
            [
              [-3, -9],
              [2, -9],
              [2, -14],
              [9, -6],
              [2, 1],
              [2, -4],
              [-3, -4],
            ],
            deep,
            1,
            deep,
          );
        } else {
          line(
            c,
            [
              [-22, -13],
              [7, -13],
              [22, 1],
              [7, 15],
              [-22, 15],
            ],
            ink,
            2,
            ink,
          );
          text(c, "%", -5, 10, 24, paper);
          disk(c, 14, 1, 2, paper);
        }
      }),
    );
    const leaf = sprite(52, 36, (c) => {
      const edge = [
        [0, 0],
        [-5, -10],
        [-23, -13],
        [-17, 5],
        [-5, 8],
        [0, 0],
      ];
      line(c, edge, ink, 2, turquoise);
      trim(c, 0, 0, -18, -9, 3, deep, paper);
    });
    // Each strand keeps its identity through the tangle and the braid.
    const colors = [paper, turquoise, "#388592"];
    const weave = Array.from({ length: 3 }, (_, k) =>
      Array.from({ length: 61 }, (_, j) => {
        const u = j / 60,
          a = 5 * PI * u + (k * 2 * PI) / 3;
        return { u, phase: a, y: sin(a) * 12, over: cos(a) };
      }),
    );
    return {
      target: 0,
      targetX: -46,
      paint(c, t, fade) {
        t = reset(t, fade);
        const reach = ramp(t, 0.01, 0.32),
          knot = ramp(t, 0.14, 0.48),
          join = ramp(t, 0.76, 0.91),
          grow = ramp(t, 0.889, 0.967);
        const strands = weave.map((path, k) =>
          path.map(({ u, y, phase }) => {
            const root = (k - 1) * 83;
            const loose = root + sin(phase * 0.58) * 12 * u;
            const tangled =
              loose * (1 - knot * u) +
              knot * sin(u * PI * 0.83) * sin(phase * 0.82 + 1) * 82;
            const braid = root * (1 - ramp(u, 0, 0.3)) + y * ramp(u, 0, 0.3);
            return [
              -144 +
                u * (87 + 140 * reach) +
                knot * (1 - join) * 24 * sin(phase * 1.25) * sin(PI * u),
              tangled * (1 - join) + braid * join,
            ];
          }),
        );
        // Draw uninterrupted stems first, then weave the forward arcs over
        // their neighbors. The back halves disappear behind the next strand.
        const width = 5 + join * 4;
        function ribbon(path, k) {
          line(c, path, ink, width + 3);
          line(c, path, colors[k], width);
        }
        strands.forEach(ribbon);
        for (let k = 0; k < 3; k++) {
          for (let j = 0; j < 60; j++) {
            if (weave[k][j].over < 0) continue;
            const first = j;
            while (j < 60 && weave[k][j].over >= 0) j++;
            ribbon(strands[k].slice(first, j + 1), k);
          }
        }
        for (const [k, path] of strands.entries()) {
          const root = (k - 1) * 83;
          pose(c, -173, root, cards[k], 0.88);
          const [x, y] = path[60];
          disk(c, x, y, 6, colors[k], ink, 2);
          for (let j = 4; j < 60; j += 4) {
            const [x, y] = path[j],
              [px, py] = path[j + 1];
            pose(
              c,
              x,
              y,
              (c) =>
                text(
                  c,
                  ["def", "git", "()"][k],
                  0,
                  1.6,
                  5,
                  k === 0 ? ink : paper,
                ),
              1,
              Math.atan2(py - y, px - x),
            );
          }
        }
        pulse(c, -46, 0, ramp(t, 0.76, 0.88), 71);
        for (const side of [-1, 1]) {
          const shoot = ramp(
            t,
            side === 1 ? 0.898 : 0.865,
            side === 1 ? 0.998 : 0.97,
          );
          if (!shoot) continue;
          pose(
            c,
            side === 1 ? -54 : -19,
            0,
            (c) => {
              c.scale(1, side);
              const points = Array.from({ length: 26 }, (_, j) => {
                const f = j / 25;
                return [75 * f + 19 * sin(f * PI * 2), -101 * f];
              });
              line(c, points, ink, 7);
              line(c, points, turquoise, 3);
              for (const j of [8, 13, 18, 24]) {
                const [x, y] = points[j];
                pose(c, x, y, leaf, 1, j % 2 ? 1.7 : 0.15);
              }
              disk(c, 75, -101, 6, turquoise, ink, 2);
            },
            shoot,
          );
        }
        if (grow)
          pose(
            c,
            122,
            0,
            (c) => {
              storefront(c);
              cards.forEach((draw, k) => pose(c, (k - 1) * 89, 42, draw, 0.8));
              trim(c, -148, -98, 148, -98, 6, turquoise, deep);
              for (let j = -5; j <= 5; j++)
                disk(c, j * 28, -16, 4, turquoise, deep, 1.5);
            },
            0.416 * grow,
          );
      },
    };
  }
  function terminal() {
    const screen = sprite(420, 256, (c) => {
      ground(c, 96);
      c.save();
      c.translate(-18, -45);
      c.scale(0.94, 0.94);
      code(c, -190, -63, 136, 99, 4);
      casing(c, -190, -63, 136, 99);
      line(
        c,
        [
          [-145, 35],
          [-150, 54],
          [-123, 35],
        ],
        ink,
        3,
        paper,
      );
      box(c, -183, -44, 122, 62, paper, ink, 1.5);
      c.restore();
      code(c, 16, -86, 178, 139, 6, true);
      casing(c, 16, -86, 178, 139);
      box(c, 22, -80, 166, 19, stone);
      for (let j = 0; j < 3; j++) disk(c, 32 + 10 * j, -71, 3, ink);
      text(c, "ZAP", 109, -65, 15);
      box(c, 24, -55, 162, 98, ink);
      trim(c, 35, 35, 174, 35, 5, ink, gray);
    });
    const plug = sprite(56, 36, (c) => {
      code(c, -22, -13, 38, 26, 3);
      casing(c, -22, -13, 38, 26, 3);
      trim(c, -14, -13, -14, 13, 3);
    });
    return {
      target: 3,
      targetX: -35,
      paint(c, t, fade) {
        t = reset(t, fade);
        const working = ramp(t, 0.83, 0.971);
        // Thin incoming branches thicken as the three sockets reconnect.
        const approach = ramp(t, 0.53, 0.82);
        for (const sign of [-1, 1]) {
          const path = Array.from({ length: 25 }, (_, i) => {
            const u = (i / 24) * approach;
            return [
              199 - u * 132,
              sign * (28 + u * 60 + 30 * sin(PI * u) + 9 * sin(u * 10)),
            ];
          });
          if (!approach) continue;
          line(c, path, gray, 2 + 7 * working);
          if (working) {
            line(c, path, turquoise, 4 * working);
            disk(c, ...path[18], 7 * working, turquoise, deep, 2);
          }
        }
        screen(c);
        const talk = ["search", "edit", "run"];
        const msg = talk[Math.min(2, Math.floor(t * 6))];
        text(c, working === 1 ? "tools" : '{ "tool":', -135, -64, 16);
        text(c, working === 1 ? "ready" : '"' + msg + '" }', -134, -42, 17);
        if (t > 0.5 && working < 1)
          box(c, -186, -83, 104, 52, "#59d8ee4f", deep, 2);
        for (let j = 0; j < 3; j++) {
          disk(
            c,
            -48 + 20 * j,
            -59,
            4,
            working || sin(t * 52 - 2 * j) > 0 ? deep : shadow,
          );
          const y = 3 + j * 38;
          const fail = sin(PI * clamp((t - j * 0.144 - 0.012) / 0.14)) ** 4;
          const reshape = ramp(t, 0.76 + j * 0.059, 0.81 + j * 0.059);
          const insert = ramp(t, 0.81 + j * 0.059, 0.86 + j * 0.059);
          const x = -48 + fail * 36 + insert * 52;
          const socket = 17;
          const cable = [
            [-105 - 39 * j, -10],
            [-105 - 39 * j, y - 6],
            [-99 - 39 * j, y],
            [x - 17, y],
          ];
          wire(c, cable, 5, insert === 1);
          if (j === 2)
            wire(
              c,
              [
                [50, 79],
                [135, 79],
                [148, 66],
                [148, 53],
              ],
              5,
              insert === 1,
            );
          pose(c, x, y, plug, 0.84);
          // One wide blade cannot enter two slots. Split it before insertion.
          for (const s of [-1, 1]) {
            box(
              c,
              x + 13,
              y + s * reshape * 6 - 2.6,
              14,
              5.2,
              reshape === 1 ? deep : ink,
            );
          }
          panel(c, socket, y - 14, 33, 28, insert === 1 ? turquoise : paper, 3);
          for (const s of [-1, 1]) box(c, socket, y + 6 * s - 2.6, 8, 5.2, ink);
          if (fail > 0.64)
            for (let k = -1; k <= 1; k++) {
              const ax = 10 + 12 * k;
              line(
                c,
                [
                  [ax, y - 13],
                  [ax + 5 * k + 3, y - 20],
                  [ax + 4 * k - 2, y - 22],
                  [ax + 9 * k + 2, y - 30],
                ],
                deep,
                2.8,
              );
            }
          pulse(c, 17, y, insert, 28);
          const row = -33 + j * 26;
          text(c, talk[j], 100, row, 17, insert === 1 ? turquoise : paper);
          if (insert === 1) check(c, 161, row - 6, 9);
          else text(c, fail > 0.65 ? "×" : "–", 161, row, 18, paper);
        }
        if (working) pose(c, -75, -89, (c) => check(c, 0, 0), working);
      },
    };
  }
  function diagnosis() {
    const wordmark = document.getElementById("sentry-wordmark");
    const targetX = 128,
      target = -52;
    const machines = sprite(424, 258, (c) => {
      for (let i = 0; i < 3; i++) {
        const x = 128 * (i - 1);
        oval(c, x, 47, 53, 5, "#86adb888", null);
        text(c, ["WEB", "API", "DB"][i], x, 79, 18);
      }
      panel(c, -178, -49, 100, 89);
      box(c, -175, -47, 94, 16, ink);
      for (let i = 0; i < 3; i++) disk(c, -166 + 10 * i, -39, 2.7, paper);
      disk(c, -128, 3, 28, stone, ink, 2);
      oval(c, -128, 3, 13, 28, null, ink, 2);
      for (let j = -1; j <= 1; j++) box(c, -152, 3 + 12 * j, 48, 1.7, ink);
      for (let j = -1; j <= 1; j++) {
        const y = -22 + 33 * j;
        code(c, -43, y, 86, 29, j + 2, true);
        casing(c, -43, y, 86, 29, 3.6);
        box(c, -39, y + 5, 29, 19, ink);
        disk(c, -31, y + 14, 4, turquoise);
        disk(c, -19, y + 14, 3, paper);
      }
      for (let j = 2; j >= 0; j--) {
        const y = -48 + 34 * j;
        oval(c, 128, y + 19, 42, 12, ink);
        code(c, 86, y, 84, 19, j + 1, true);
        oval(c, 128, y, 42, 12, stone, ink, 2.4);
        oval(c, 128, y, 30, 6, paper, gray, 1.2);
        disk(c, 98, y + 15, 3, turquoise);
      }
    });
    const shelf = sprite(422, 260, (c) => {
      // A built project keeps its place alongside the books on the shelf.
      for (const s of [-1, 1]) {
        const x = 152 * s;
        line(
          c,
          [
            [x - 15 * s, 57],
            [x + 13 * s, 93],
            [x + 13 * s, 57],
          ],
          ink,
          4,
          stone,
        );
        trim(c, x + 12 * s, 64, x + 12 * s, 96, 6);
        disk(c, x + 12 * s, 84, 1.5, paper);
      }
      for (let j = 0; j < 3; j++) {
        const h = [101, 83, 95][j],
          x = -187 + j * 21;
        pose(
          c,
          x,
          44,
          (c) => {
            panel(c, -10, -h, 20, h, j === 1 ? ink : pale, 3);
            type(c, -7, 17 - h, 14, h - 34, j, j === 1 ? paper : deep, 5);
            for (const y of [-h + 10, -10]) trim(c, -10, y, 10, y, 4);
          },
          1,
          j === 2 ? 0.19 : 0,
        );
      }
      // Small cutting from the same vine.
      trim(c, 153, 24, 153, -48, 4);
      for (let j = 0; j < 5; j++) {
        const s = j % 2 ? 1 : -1,
          y = 9 - j * 14;
        pose(
          c,
          153,
          y,
          (c) => {
            c.scale(s, 1);
            line(
              c,
              [
                [0, 0],
                [8, -14],
                [32, -18],
                [24, -3],
                [11, 2],
              ],
              ink,
              2.5,
              turquoise,
            );
            trim(c, 0, 0, 26, -14, 3, deep, paper);
          },
          1 - j * 0.055,
        );
      }
      code(c, 131, 14, 44, 30, 2);
      casing(c, 131, 14, 44, 30, 3);
      panel(c, 126, 7, 54, 9, stone, 3);
      panel(c, -204, 46, 408, 14, stone);
      trim(c, -201, 51, 201, 51, 6, turquoise, deep);
      panel(c, -100, 61, 200, 42, ink, 3);
      text(c, "EXPERIENCE", 0, 91, 26, turquoise);
    });
    return {
      target,
      targetX,
      duration: 6200,
      hold: 2000,
      prune: true,
      paint(c, t, fade) {
        t = reset(t, fade);
        const makeRoom = ramp(t, 0.51, impact),
          reveal = ramp(t, impact, 0.81),
          store = ramp(t, 0.815, 0.93),
          rack = ramp(t, 0.855, 0.945),
          land = ramp(t, 0.93, 0.99);
        const app = (c) => {
          panel(c, -188, -102, 376, 193, paper);
          box(c, -186, -100, 372, 36, ink);
          text(c, "Likely Cause", 0, -74, 30, paper);
          for (let i = 0; i < 3; i++) {
            const x = 128 * (i - 1),
              build = ramp(t, 0.014 + i * 0.152, 0.145 + i * 0.152);
            if (!build) continue;
            // Reveal one check from the bottom up. Keep its text attached.
            pose(
              c,
              x * 0.84,
              10 + 12 * (1 - build),
              (c) => {
                c.save();
                c.beginPath();
                c.rect(-64, 84 - 170 * build, 128, 170 * build);
                c.clip();
                machines(c, x, 0, 128, 170);
                c.restore();
              },
              0.84,
            );
            const done = ramp(t, 0.11 + i * 0.152, 0.15 + i * 0.152);
            pose(c, x * 0.84 + 37, -25, (c) => check(c, 0, 0, 10), done);
          }
        };
        // Keep the finished dashboard visible while the drop crosses the gap.
        // Only after impact does it lift, shrink and settle onto the shelf.
        const left = -81;
        pose(c, left, 10 + 28 * (1 - rack), shelf, 0.61, 0, rack);
        const scale = 0.96 - 0.33 * makeRoom - 0.23 * store;
        const y = -4 * makeRoom - 16 * store + 21 * land + 3 * sin(PI * land);
        pose(c, left * makeRoom, y, app, scale, -0.045 * sin(store * PI));

        if (t < impact) return;
        // The top edge of the new block is the drop's exact landing point.
        pose(
          c,
          targetX,
          target,
          (c) => {
            panel(c, -76, 0, 152, 104, pale);
            if (wordmark.naturalWidth) {
              c.drawImage(
                wordmark,
                -71,
                10,
                142,
                (142 * wordmark.naturalHeight) / wordmark.naturalWidth,
              );
            } else {
              text(c, "Sentry", 0, 40, 28);
            }
            trim(c, -74, 60, 74, 60, 3);
            text(c, "Free plan", 0, 89, 21, deep);
          },
          reveal,
        );
        const ripple = ramp(t, impact, 0.835);
        pulse(c, targetX, target, ripple, 39);
        if (ripple < 1) disk(c, targetX, target, 10 * (1 - ripple), turquoise);
      },
    };
  }
}
