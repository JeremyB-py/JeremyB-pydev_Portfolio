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
    [844, 390],
  ]) {
    const mobile = width < 720;
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(4600);
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    await page.context().setOffline(true);
    await page.goto(pathToFileURL("dist/vine/index.html").href);
    const shot = async (key) =>
      page.screenshot({ path: "dist/finale-" + width + "-" + key + ".png" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1300);
    await shot("intro");
    assert(await page.locator("#roots").isHidden());
    await page.locator("#skip").click();
    await page.waitForFunction(
      () => !moving && document.activeElement.id === "contact",
    );
    await page.waitForFunction(() => finale.position.amount === 1);
    await page.waitForTimeout(650);
    await shot("flower");
    if (width === 390) {
      // Released orbs should keep moving independently of the vine loop.
      await page.waitForFunction(
        () => $("#orbits").getAnimations({ subtree: true }).length === 19,
      );
      const movingOrb = () =>
        page.evaluate(() => {
          const rect = $("#orbits i").getBoundingClientRect();
          return [rect.x, rect.y];
        });
      const before = await movingOrb();
      await page.waitForTimeout(370);
      assert.notDeepEqual(await movingOrb(), before);
    }
    if (width === 320) assert(await page.locator("#orbits").isHidden());
    console.log(
      width,
      await page.evaluate(() => [
        scrollY,
        view.contact,
        finale.position,
        document.documentElement.scrollWidth,
      ]),
    );
    assert((await page.locator("#contact a").count()) === 4);
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth === innerWidth &&
          $("#contact").getBoundingClientRect().top >=
            $("header").offsetHeight &&
          $("#contact").getBoundingClientRect().bottom <= innerHeight,
      ),
    );
    if (width === 390 || width === 1366) {
      assert(
        await page.evaluate(() => document.body.classList.contains("live")),
      );
      // Recreate a toolbar or late layout shift without any scroll input.
      await page.evaluate(() => ($("#contact").style.translate = "0 47px"));
      await page.waitForFunction(() => {
        const card = $("#contact").getBoundingClientRect();
        return Math.abs(finale.position.y - card.top - card.height / 2) < 1;
      });
      await page.evaluate(() => ($("#contact").style.translate = ""));
      // Same distance on both sides of a reversal must give the same pose.
      const at = async (offset) =>
        page.evaluate(async (offset) => {
          scrollTo(0, view.contact - offset);
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          return finale.position.amount;
        }, offset);
      const partial = await at(120);
      assert(partial > 0 && partial < 1);
      await shot("partial");
      await page.waitForTimeout(280);
      assert.equal(await page.evaluate(() => finale.position.amount), partial);
      assert.equal(await at(580), 0);
      assert.equal(await at(120), partial);
      assert.equal(await at(0), 1);
      // A manual scroll and the shortcut must both release visible orbs.
      // Negative lift identifies the glowing free beads in the WebGL field.
      const visibleOrbs = () =>
        page.evaluate(() => {
          let count = 0;
          liquidFlower(
            finale.position,
            6,
            () => {},
            (x, y, r, glow, lift) => {
              if (
                lift < 0 &&
                r > 2 &&
                x > r &&
                x < view.w - r &&
                y > view.head + r &&
                y < view.h - r
              )
                count++;
            },
            1,
          );
          return count;
        });
      const fullCount = await visibleOrbs();
      assert(fullCount >= 3);
      if (mobile) {
        await at(90);
        assert(
          (await visibleOrbs()) >= 3,
          "Orbs should emerge before the scroll limit",
        );
        // Simulate a receding address bar without a layout resize.
        await page.evaluate(() => {
          Object.defineProperty(visualViewport, "height", {
            configurable: true,
            value: view.h + 90,
          });
          visualViewport.dispatchEvent(new Event("resize"));
        });
        assert.equal(await page.evaluate(() => finale.position.progress), 1);
        await page.evaluate(() => {
          delete visualViewport.height;
          visualViewport.dispatchEvent(new Event("resize"));
        });
      }
      await at(580);
      await page.mouse.wheel(0, 1200);
      await page.waitForFunction(() => finale.position.progress === 1);
      await page.waitForTimeout(150);
      assert.equal(await visibleOrbs(), fullCount);
      // Only liquid from the flower is close to this position above the card.
      const point = await page.evaluate(() => {
        const { x, y, r } = finale.position;
        return { x: Math.round(x), y: Math.round(y - r * 0.87) };
      });
      const touch = mobile ? await page.context().newCDPSession(page) : null;
      if (touch) {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [point],
        });
        await page.locator("body.magnetic").waitFor();
      } else await page.mouse.move(point.x, point.y);
      await page.waitForTimeout(375);
      await shot("magnet");
      assert(await page.locator("#orbits").isHidden());
      if (touch) {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await page.locator("body.magnetic").waitFor({ state: "detached" });
      } else await page.mouse.move(0, 0);
      const local = await page.evaluate((point) => {
        const data = [];
        const segment = (x, y, u, v, a, b, accent = 0, lift = 0) =>
          data.push(x, y, u, v, a, b, accent, lift);
        liquidFlower(
          finale.position,
          1,
          segment,
          (x, y, r, g, k) => segment(x, y, x + 0.01, y, r, r, g, k),
          1,
        );
        const original = data.slice();
        const hit = attractSurface(data, { ...point, touch: true }, 1);
        return (
          hit?.amount > 0.7 &&
          data.every(Number.isFinite) &&
          data.some((v, i) => Math.abs(v - original[i]) > 4) &&
          data.every(
            (v, i) =>
              i % 8 !== 1 ||
              original[i] < finale.position.y ||
              v === original[i],
          )
        );
      }, point);
      assert(
        local,
        "The field should pull the nearby petals and leave the far side alone",
      );
    }
    await page.locator("#return").click();
    await page.waitForFunction(
      () => !moving && scrollY === 0 && !$("#roots").hidden,
    );
    await page.waitForTimeout(900);
    await shot("roots");
    assert.equal(
      await page.evaluate(
        () => $("#orbits").getAnimations({ subtree: true }).length,
      ),
      0,
    );
    const archive = () =>
      page.evaluate(() =>
        view.nodes.map(({ el, icon }) => {
          const button = el.getBoundingClientRect(),
            glyph = icon.getBoundingClientRect();
          return {
            x: button.x,
            y: button.y,
            dx: glyph.x + glyph.width / 2 - button.x - 22,
            dy: glyph.y + glyph.height / 2 - button.y - 22,
          };
        }),
      );
    const first = await archive();
    await page.waitForTimeout(520);
    const second = await archive();
    if (width === 320) assert.deepEqual(first, second);
    else assert.notDeepEqual(first, second);
    if (width === 1366) {
      await page.mouse.move(first[1].x + 35, first[1].y + 15);
      await page.waitForTimeout(330);
      await shot("over");
      assert((await archive())[1].dy < -1);
    }
    for (const [i, node] of (await archive()).entries()) {
      assert.equal(first[i].x, node.x);
      assert.equal(first[i].y, node.y);
      assert(Math.abs(node.dx) < 10 && Math.abs(node.dy) < 12);
    }
    assert(
      await page.evaluate(
        () =>
          view.nodes.length === 4 &&
          view.nodes.every(({ x, y, el }) => {
            const r = el.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              el.contains(document.elementFromPoint(x, y)) &&
              el.textContent.trim()
            );
          }),
      ),
    );
    if (mobile) await page.locator("#mirror").tap();
    else await page.locator("#mirror").click();
    await page.waitForTimeout(800);
    await shot("mirror");
    assert(await page.locator("#reflection").isVisible());
    const toggle = page.locator("#pause-mirror");
    if (width === 320) assert.equal(await toggle.textContent(), "Play");
    else {
      await toggle.click();
      assert.equal(await toggle.textContent(), "Play");
      const image = () =>
        page.locator("#reflection canvas").evaluate((c) => c.toDataURL());
      const paused = await image();
      await page.waitForTimeout(140);
      assert.equal(paused === (await image()), true);
      await toggle.click();
      await page.mouse.move(25, 65);
      await page.waitForTimeout(150);
      assert.equal(paused === (await image()), false);
    }
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !$("#reflection").open && document.activeElement.id === "mirror",
    );
    if (width === 390) {
      await page.locator(".row").nth(1).tap();
      await page.waitForFunction(() => !moving && items[1].open);
      const routes = await page.evaluate(() => {
        // Suppress cached artwork completely. Count pixels in the live
        // paths inside the map, excluding the border and travelling dots.
        const c = items[1].pane.querySelector("canvas").getContext("2d");
        c.drawImage = () => {};
        try {
          scenes[1].stop(0.5);
          scenes[1].stop(1);
          const { width: w, height: h } = c.canvas;
          const r = Math.floor(Math.min(w / 424, h / 263) * 70);
          const data = c.getImageData(w / 2 - r, h / 2 - r, 2 * r, 2 * r).data;
          let n = 0;
          for (let i = 0; i < data.length; i += 4)
            if (
              data[i + 1] - data[i] > 60 &&
              data[i + 1] > 155 &&
              data[i + 3] > 128
            )
              n++;
          return n;
        } finally {
          delete c.drawImage;
        }
      });
      assert(routes > 250, "Darkstock routes missing after return");
      await page.locator(".story a").nth(1).click();
      await page.waitForURL("**/projects/darkstock/index.html");
      await page.locator("header .back").click();
      await page.waitForFunction(() => !moving && items[1].open);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
