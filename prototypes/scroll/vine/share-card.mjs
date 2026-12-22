// Render the actual flower shader and brand mark at a fixed point in its cycle.
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
const css = await readFile("dist/vine/case.css", "utf8");
const mark = (await readFile("vine/index.html", "utf8")).match(
  /<svg .*?<\/svg>/,
)[0];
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
  body { margin:0; color:#f1f5ef; background:radial-gradient(ellipse at 76% 51%,#264e44,transparent 46%),linear-gradient(125deg,#192520,#1c2829 56%,#35454d); height:630px; font:700 32px Manrope; }
  canvas { position:absolute; inset:0; width:100%; height:100%; }
  main {position:absolute; left:75px; top:116px}
  small {display:flex;align-items:center;gap:14px; color:#74ffda; font:500 29px Plex; letter-spacing:-1px}
  h1 {font:800 86px/1.1 Manrope; letter-spacing:-5px; margin:57px 0 8px}
  p {font:500 45px/1.1 Manrope; margin:0;letter-spacing:-2px; color:#c4d7d2}
  div {margin-top:78px;font:700 35px Manrope;letter-spacing:-1.7px}
  span {font:500 31px Plex; color:#adbfba}
  em {font:italic 42px Georgia; color:#74ffda}
  aside {position:absolute;left:880px;top:265px;color:#74ffda;filter:drop-shadow(0 0 22px #30ffc590)}
  aside svg {width:100px;height:100px} circle {fill:currentColor}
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
    const x = 930,
      y = 315,
      r = 245;
    const point = (t) => [
      75 + 762 * t,
      413 + 7 * Math.sin(6 * t) - 62 * t ** 6,
      0.25 + 6 * t * t + Math.sin(12 * t) ** 2 * 1.2,
    ];
    for (let i = 0; i < 100; i++) {
      const [a, b, c] = point(i / 100),
        [d, e, f] = point((i + 1) / 100);
      seg(a, b, d, e, c, f);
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
