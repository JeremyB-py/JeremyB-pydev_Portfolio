import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const fallback = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await fallback.goto(pathToFileURL("dist/Portfolio-Scroll.html").href);
  assert.equal(await fallback.locator("article").count(), 6);
  await fallback.locator(".decision").last().scrollIntoViewIfNeeded();
  assert(await fallback.evaluate(() => scrollY > 1000));
  await fallback.close();
  console.log("Script-free phone preview scrolls");
  for (const [width, height] of [
    [1366, 800],
    [390, 844],
    [320, 640],
    [1024, 768],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 700,
      isMobile: width < 700,
    });
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().setOffline(true);
    await page.goto(pathToFileURL("dist/Portfolio-Scroll.html").href);
    await page.evaluate(() => document.fonts.ready);
    const wait = () =>
      page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
    const shot = async (name) => {
      await wait();
      await page.screenshot({
        path: "dist/" + width + name + ".jpg",
        quality: 90,
      });
    };
    const scroll = async (y) => {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await wait();
    };
    const status = () =>
      page.evaluate(() => ({
        y: scrollY,
        open: document.querySelectorAll("[data-open]").length,
        h: document.documentElement.scrollHeight,
        wide: document.documentElement.scrollWidth,
        ratio: items[0].progress,
        land: route.map((x) => x.land),
        moving: !!moving,
      }));
    const idle = async () => {
      await page.waitForFunction(() => !moving);
      await wait();
    };
    await shot("start");
    const initial = await status();
    console.log(
      width,
      height,
      "initial row count",
      await page.locator(".row").count(),
    );
    assert.equal(initial.wide, width);
    assert.equal(initial.open, 0);
    assert.equal(
      await page.locator("h1").textContent(),
      "def real_work(real_thought):",
    );
    assert(
      await page
        .locator(".call")
        .evaluateAll((els) =>
          els.every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
    );

    await scroll(initial.land[0] * 0.5);
    const half = await status();
    assert(Math.abs(half.ratio - 0.5) < 0.015);
    await shot("half");
    await scroll(initial.land[0] + 2);
    await shot("open");
    await scroll(initial.land[3] + 5);
    assert.equal((await status()).open, 4);
    await scroll(0);
    assert.equal((await status()).open, 4);
    assert.equal((await status()).h, initial.h);
    await page.locator("nav button").last().click();
    await idle();
    const end = await status();
    assert.equal(end.open, 6);
    assert(Math.abs(end.y - end.land[5]) < 2);
    await scroll(100000);
    await shot("end");
    await page.locator("#return").click();
    await idle();
    assert.equal((await status()).open, 0);
    assert.equal((await status()).y, 0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".row").nth(2).click();
    await idle();
    assert.equal((await status()).open, 3);
    await page.locator("#fold").click();
    await idle();
    assert.equal((await status()).open, 0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    if (width === 1366) {
      await page.mouse.move(640, 350);
      // A fling near a landing must never snap backwards.
      await page.mouse.wheel(0, Math.round(initial.land[3] + 21));
      await page.waitForTimeout(300);
      assert.equal((await status()).open, 4);
      assert.equal((await status()).y, Math.round(initial.land[3] + 21));
      // Gentle approach from below the threshold, with and without snapping.
      for (const assist of [true, false]) {
        if (!assist) await page.locator("#snap").click();
        const mark = Math.floor(initial.land[4]);
        await scroll(mark - 44);
        await page.waitForTimeout(260);
        await page.mouse.wheel(0, 24);
        await page.waitForTimeout(260);
        assert(
          Math.abs((await status()).y - (assist ? mark : mark - 20)) < 2,
          "Soft snap threshold",
        );
      }
      await scroll(100000);
      await page.locator("#return").click();
      await page.waitForFunction(() => scrollY < 2000);
      await page.mouse.wheel(0, 80);
      await idle();
      const interrupted = await status();
      assert(interrupted.y > 0);
      await page.waitForTimeout(110);
      assert.equal((await status()).y, interrupted.y);
      await page.setViewportSize({ width: 1100, height: 710 });
      await wait();
      assert.equal((await status()).open, interrupted.open);
      console.log("Wheel, snap, interrupt and resize passed");
    }
    if (width === 390) {
      const client = await page.context().newCDPSession(page);
      const gesture = (type, y) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: y ? [{ x: 220, y }] : [],
        });
      await gesture("touchStart", 685);
      for (let i = 0; i < 11; i++) await gesture("touchMove", 660 - 40 * i);
      await gesture("touchEnd");
      await page.waitForFunction(() => scrollY > 250);
      await wait();
      assert((await status()).open > 0);
      console.log("Touch swipe passed");
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
