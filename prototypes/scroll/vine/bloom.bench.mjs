import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await page.context().setOffline(true);
  page.on("pageerror", (e) => console.log(e.message));
  // Measure submitted work as well as browser callbacks on fast desktops.
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const submit = proto.drawArraysInstanced;
    window.bloomFrames = [];
    proto.drawArraysInstanced = function (...args) {
      if (this.canvas.id === "vine")
        bloomFrames.push([
          args[3],
          this.drawingBufferWidth * this.drawingBufferHeight,
        ]);
      return submit.apply(this, args);
    };
  });
  await page.goto(
    pathToFileURL(process.argv[2] || "dist/vine/index.html").href,
  );
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#skip").click();
  await page.waitForFunction(() => !moving && finale.position.amount === 1);
  await page.waitForTimeout(900);
  await page.evaluate(() => (bloomFrames.length = 0));
  await page.waitForTimeout(3000);
  console.log(
    "Idle bloom over three seconds",
    await page.evaluate(() => ({
      draws: bloomFrames.length,
      compositedOrbs:
        document.querySelector("#orbits")?.getAnimations({ subtree: true })
          .length ?? 0,
      pixels: bloomFrames.reduce((sum, f) => sum + f[1], 0),
    })),
  );
  // Count delivered animation callbacks while a pointer circles the bloom.
  console.log(
    await page.evaluate(async () => {
      const { x, y, r } = finale.position,
        intervals = [];
      let prev = performance.now();
      bloomFrames.length = 0;
      for (let n = 0; n < 300; n++) {
        const t = await new Promise(requestAnimationFrame);
        if (n >= 20) intervals.push(t - prev);
        prev = t;
        window.dispatchEvent(
          new PointerEvent("pointermove", {
            pointerType: "mouse",
            clientX: x + 0.7 * r * Math.cos(n * 0.05),
            clientY: y + 0.9 * r * Math.sin(n * 0.05),
          }),
        );
      }
      const result = {
        webgl: document.body.classList.contains("live"),
        density: devStats.get("Vine"),
        frames: intervals.length,
        draws: bloomFrames.length,
        segmentsPerDraw: Math.round(
          bloomFrames.reduce((sum, f) => sum + f[0], 0) / bloomFrames.length,
        ),
        pixelsPerDraw: Math.round(
          bloomFrames.reduce((sum, f) => sum + f[1], 0) / bloomFrames.length,
        ),
        meanMs: intervals.reduce((s, v) => s + v, 0) / intervals.length,
        p95Ms: intervals.sort((a, b) => a - b)[
          Math.floor(0.95 * intervals.length)
        ],
        over33ms: intervals.filter((t) => t > 33).length,
      };
      return result;
    }),
  );
} finally {
  await browser.close();
}
