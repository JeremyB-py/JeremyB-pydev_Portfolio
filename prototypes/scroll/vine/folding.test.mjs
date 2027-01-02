import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  for (const [width, height] of [
    [390, 844],
    [1366, 800],
    [320, 640],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 720,
      hasTouch: width < 720,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(
      pathToFileURL("dist/vine/projects/darkstock/index.html").href,
    );
    await page.evaluate(() => document.fonts.ready);
    const shot = async (name) =>
      page.screenshot({ path: "dist/fold-" + width + "-" + name + ".png" });
    const wait = async () =>
      page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
          ),
      );
    await page.waitForTimeout(1100);
    await shot("start");
    const info = await page.evaluate(() =>
      items.map((i) => ({
        start: i.start,
        height: i.height,
        open: i.expanded,
        begin: i.begin,
        run: i.run,
        row: i.row,
        actual: i.section.getBoundingClientRect().top,
      })),
    );
    assert(!info[0].open && !info[1].open);
    assert(Math.abs(info[1].actual - info[0].actual - info[0].row) < 22);
    const move = async (y) => {
      await page.evaluate((y) => scrollTo(0, y), y);
      await wait();
    };
    const middle = info[0].begin + info[0].run * 0.5;
    await move(middle);
    await shot("half");
    const state = () =>
      page.evaluate(() =>
        items.map((i) => ({ p: i.p, y: i.y, open: i.expanded })),
      );
    const partial = await state();
    assert(Math.abs(partial[0].p - 0.5) < 0.04);
    await move(info[0].start + 85);
    await shot("open");
    await move(info[0].start + info[0].height - 32);
    await shot("exit");
    // A long body must start revealing just after its title clears the
    // bottom, and stay open through the middle on both scroll directions.
    const long = info[1];
    assert(long.height > height);
    const edge = Math.ceil(long.start + long.row - height);
    await move(edge - 10);
    assert(!(await state())[1].open);
    await move(edge + 54);
    const started = (await state())[1];
    assert(started.open && started.p > 0 && started.p < 1);
    await move(long.start + long.height * 0.5);
    assert.equal((await state())[1].p, 1);
    // Catch a tall chapter on the way back. The live button and vine must
    // both follow the lower edge without moving the document underneath it.
    await move(long.start - height * 0.46);
    const reverse = await page.evaluate(() => {
      const it = items[1];
      return {
        reverse: it.reverse,
        wrap: it.wrap,
        bottom: it.button.getBoundingClientRect().bottom,
        target: view.h - 8,
        rim: it.wrapY,
        pressure: it.pressure,
      };
    });
    assert(reverse.reverse && reverse.wrap > 0.9 && reverse.pressure < 0);
    assert(Math.abs(reverse.bottom - reverse.target) < 2);
    assert(Math.abs(reverse.rim - reverse.bottom - 4) < 2);
    await move(edge + 54);
    assert(Math.abs((await state())[1].p - started.p) < 0.02);
    await move(middle);
    assert(Math.abs((await state())[0].p - partial[0].p) < 0.025);
    // Start on a visible, closed title, even on the shortest screen.
    await move(Math.floor(info[0].begin));
    const toggle = page.locator("section h2 button").first();
    await toggle.click();
    await page.waitForFunction(
      () => Math.abs(items[0].start - view.dock - scrollY) < 1,
    );
    await wait();
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    await wait();
    assert(await page.locator("section .copy").first().isHidden());
    await toggle.click();
    await wait();
    assert(await page.locator("section .copy").first().isVisible());
    if (width === 390) {
      const bench = await page.evaluate(async () => {
        const frames = [],
          maxY = items[2].start + 140;
        const initialHeight = document.documentElement.scrollHeight;
        let last,
          drift = 0;
        for (let n = 0; n <= 320; n++) {
          const y = Math.round(maxY * (1 - Math.abs(n - 160) / 160));
          scrollTo(0, y);
          const t = await new Promise(requestAnimationFrame);
          if (n > 10) frames.push(t - last);
          drift = Math.max(drift, Math.abs(scrollY - y));
          last = t;
        }
        return {
          drift,
          stable: initialHeight === document.documentElement.scrollHeight,
          p95: frames.sort((a, b) => a - b)[Math.floor(frames.length * 0.95)],
          over33: frames.filter((t) => t > 33).length,
        };
      });
      console.log("Scroll sample", bench);
      assert(bench.drift < 1 && bench.stable);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await move(0);
    await wait();
    assert((await state()).every((s) => s.open));
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
