// Static lighting study for the prototype margin. Render once at build time.
import { deflateSync } from "node:zlib";
export function artwork(turquoise = false) {
  const w = 1050,
    h = 1400,
    H = new Float32Array(w * h).fill(-32);
  let seed = 237;
  const rnd = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const { sin, cos, max, min, sqrt, pow } = Math;
  function ball(x, y, r, blend = 8) {
    const b = r + 2;
    for (let j = max(0, Math.floor(y - b)); j < min(h, y + b); j++)
      for (let i = max(0, Math.floor(x - b)); i < min(w, x + b); i++) {
        const d = r * r - (x - i) ** 2 - (y - j) ** 2;
        if (d <= 0) continue;
        const k = j * w + i,
          a = H[k],
          z = sqrt(d);
        H[k] = max(a, z) + max(0, blend - Math.abs(a - z)) ** 2 / (4 * blend);
      }
  }
  function curve(points, radius, steps = 500) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = points;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        u = 1 - t;
      const x =
        u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3;
      const y =
        u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3;
      ball(x, y, radius(t), 5);
    }
  }
  curve(
    [
      [985, -90],
      [1180, 116],
      [420, 228],
      [775, 554],
    ],
    (t) => 52 + 49 * sin(t * 3.4) ** 2 + 25 * sin(t * 8.3),
  );
  curve(
    [
      [763, 550],
      [1065, 788],
      [804, 910],
      [904, 1510],
    ],
    (t) => 55 + 63 * sin(t * 6.2 + 0.35) ** 2,
  );
  curve(
    [
      [990, 102],
      [1054, 475],
      [657, 460],
      [954, 740],
    ],
    (t) => 16 + 42 * cos(t * 6) ** 4,
  );
  curve(
    [
      [842, 281],
      [658, 158],
      [607, 248],
      [544, 292],
    ],
    (t) => 1 + 38 * (1 - t) ** 1.4,
  );
  curve(
    [
      [862, 643],
      [548, 421],
      [660, 325],
      [493, 325],
    ],
    (t) => 2 + 33 * (1 - t) ** 1.7,
  );
  curve(
    [
      [872, 808],
      [1103, 910],
      [995, 1237],
      [745, 1320],
    ],
    (t) => 15 + 40 * sin(t * 4.4) ** 2,
  );
  for (let i = 0; i < 21; i++) {
    const a = 2.2 + i * 0.106,
      sz = 35 + rnd() * 104;
    const bx = 717 + 57 * cos(a),
      by = 360 + 92 * sin(a),
      r = 14 + rnd() * 23;
    curve(
      [
        [bx, by],
        [bx + sz * 0.44 * cos(a), by + sz * 0.44 * sin(a)],
        [bx + sz * 0.52 * cos(a), by + sz * 0.72 * sin(a)],
        [bx + sz * cos(a) - 22, by + sz * sin(a)],
      ],
      (t) => r * (1 - t) ** 1.88 + 1,
      128,
    );
  }
  for (let j = 0; j < 19; j++) {
    let y = 560 + j * 40,
      x = 916 + 63 * cos(y * 0.006);
    const r = 25 + 61 * rnd();
    ball(x, y, r, 22);
    curve(
      [
        [x, y],
        [x + 10, y + 80],
        [x + 100, y + 176],
        [1090 + 66 * rnd(), y + 162],
      ],
      (t) => 2 + r * (1 - t) ** 2,
      180,
    );
  }
  for (let i = 0; i < 52; i++) {
    let x = 430 + rnd() * 610,
      y = 56 + rnd() * 1290;
    if (y > 530 && x < 715) continue;
    if (x < 610 && y > 200 && y < 400) continue;
    ball(x, y, 2 + rnd() ** 3 * 28);
  }
  for (const [x, y, r] of [
    [494, 197, 19],
    [580, 170, 11],
    [585, 484, 22],
    [574, 523, 6],
    [904, 356, 27],
    [706, 573, 12],
    [434, 430, 8],
  ])
    ball(x, y, r);
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        k = i * 4 + y + 1,
        z = H[i];
      if (z < 0) continue;
      const nx = H[i - 1] - H[i + 1],
        ny = H[i - w] - H[i + w];
      const inv = 1 / sqrt(nx * nx + ny * ny + 4);
      const u = 4 * nx * inv * inv,
        v = 4 * ny * inv * inv,
        q = 8 * inv * inv - 1;
      const strip = (t, width) => Math.exp((-t * t) / (width * width));
      const a = u + 0.48 * v + 0.42 * q,
        b = v - 0.25 * u;
      const lum =
        5 +
        7 * (q + 1) +
        14 * (v + 1) +
        172 * strip(a + 0.36, 0.106) * max(0, -b) +
        178 * strip(b + 0.67, 0.088) * max(0, 1 - u) +
        135 * strip(b - 0.48, 0.036) * max(0, u) +
        180 * strip(a - 0.77, 0.022) * max(0, -b) +
        87 * strip(a - 0.67, 0.085) * max(0, -b) +
        68 * strip(q + 0.66, 0.096) +
        rnd() * 2;
      if (turquoise) {
        // Match the reflective vine when WebGL is unavailable.
        raw[k] = min(178, max(0, lum - 105) * 1.2);
        raw[k + 1] = min(255, 46 + lum * 1.36);
        raw[k + 2] = min(255, 72 + lum * 1.5);
      } else {
        raw[k] = min(255, lum * 0.955);
        raw[k + 1] = min(255, lum * 0.976);
        raw[k + 2] = min(255, lum);
      }
      raw[k + 3] = 255;
    }
  const int = (v) => {
    let b = Buffer.alloc(4);
    b.writeUInt32BE(v >>> 0);
    return b;
  };
  function chunk(type, data) {
    const all = Buffer.concat([Buffer.from(type), data]);
    let crc = -1;
    for (let byte of all) {
      crc ^= byte;
      for (let j = 0; j < 8; j++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return Buffer.concat([int(data.length), all, int(crc ^ -1)]);
  }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([int(w), int(h), Buffer.from([8, 6, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
