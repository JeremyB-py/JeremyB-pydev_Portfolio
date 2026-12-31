// Render the actual flower shader and brand mark at a fixed point in its cycle.
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
const css = await readFile("dist/vine/case.css", "utf8");
const mark = await readFile("../../site/public/favicon.svg", "utf8");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.context().setOffline(true);
  await page.setContent(`<!doctype html><style>
  ${css.slice(0, css.indexOf("* {"))}
  body { margin:0; color:#102f34; background:radial-gradient(ellipse at 65% 8%,#fff 6%,transparent 62%),radial-gradient(ellipse at 17% 74%,#c9f0f5,transparent 52%),linear-gradient(122deg,#f5fbfc,#fff); height:630px; font:700 32px Manrope; }
  canvas { position:absolute; inset:0; width:100%; height:100%; }
  main {position:absolute; left:75px; top:116px}
  small {display:flex;align-items:center;gap:14px; color:#005e70; font:500 29px Plex; letter-spacing:-1px}
  h1 {font:800 86px/1.1 Manrope; letter-spacing:-5px; margin:57px 0 8px}
  p {font:500 45px/1.1 Manrope; margin:0;letter-spacing:-2px; color:#365960}
  div {margin-top:49px;font:700 35px Manrope;letter-spacing:-1.7px}
  span {margin-inline-end:0.34em;font:500 31px Plex; color:#466267}
  em {font:italic 42px Georgia; color:#005e70}
  aside {position:absolute;left:862px;top:265px;color:#005e70;filter:drop-shadow(0 0 22px #19c5ed99)}
  aside svg {width:100px;height:100px}
  </style><canvas></canvas><main><small>${mark}jeremyb.dev</small>
  <h1>Jeremy Brown</h1><p>Full-stack engineer</p>
  <div><span>def</span> real_work(<em>real_thought</em>):</div></main><aside>${mark}</aside>`);
  for (const file of ["fluid", "liquidFlower"])
    await page.addScriptTag({ path: "vine/" + file + ".js" });
  await page.addScriptTag({
    content:
      "const ease = t => {t = Math.min(1, Math.max(0,t)); return t*t*(3-2*t)}",
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const lines = [];
    const seg = (x, y, u, v, a, b = a, g = 0, h = 0) =>
      lines.push(x, y, u, v, a, b, g, h);
    const bead = (x, y, r, g, h) => seg(x, y, x + 0.01, y, r, r, g, h);
    const x = 912,
      y = 315,
      r = 227;
    // Grow the same two-lobed leaves from a stem rooted in the underscore.
    const root = thoughtOrigin(document.querySelector("em"));
    const chain = segmentChain(seg);
    const stem = (t) => {
      const u = 1 - t;
      return [
        u ** 3 * root.x +
          3 * u * u * t * (root.x + 6) +
          3 * u * t * t * 639 +
          t ** 3 * 805,
        u ** 3 * root.y +
          3 * u * u * t * 576 +
          3 * u * t * t * 520 +
          t ** 3 * 367,
        2.2 + t * 10 + 1.25 * Math.sin(t * 12),
      ];
    };
    chain(86, stem);
    bead(root.x, root.y, 3.1, 1);
    for (const [t, angle, length, seed] of [
      [0.22, 2.96, 55, 13],
      [0.22, 2.18, 36, 6],
      [0.47, 0.55, 70, 3],
      [0.47, -0.88, 51, 12],
      [0.66, -1.45, 76, 8],
      [0.66, 0.21, 48, 21],
    ]) {
      const [sx, sy] = stem(t);
      foldedLeaf(chain, 5, sx, sy, angle, length, seed);
    }
    liquidFlower({ x, y, r, progress: 1 }, 5, seg, bead, 1);
    for (let i = 0; i < 80; i++) {
      const a = (Math.PI * i) / 40;
      const radial = (angle, d) => [
        x + Math.cos(angle) * d,
        y + Math.sin(angle) * d,
      ];
      const [u, v] = radial(a, 87);
      seg(u, v, ...radial(a + 0.16, 125), 7, 11, 0, 4);
      bead(u, v, 5, i % 2 ? 0.7 : 1, 14);
    }
    renderer(document.querySelector("canvas"))(
      new Float32Array(lines),
      1200,
      630,
      2,
      5,
    );
  });
  await page.screenshot({ path: "../../site/public/og-image.png" });
} finally {
  await browser.close();
}
