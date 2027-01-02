import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
const url = pathToFileURL("dist/vine/index.html").href;
try {
  for (const [width, height] of [
    [1366, 800],
    [390, 844],
    [320, 640],
    [844, 390],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 720,
      hasTouch: width < 720,
    });
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.stack || e.message));
    page.on("console", (m) => {
      if (m.type() === "warning") console.log(m.text().slice(0, 110));
    });
    await page.context().setOffline(true);
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const wait = () =>
      page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          ),
      );
    const settled = async () => {
      await page.waitForFunction(() => !moving);
      await wait();
    };
    const move = async (y) => {
      await page.evaluate((y) => scrollTo(0, y), y);
      await wait();
    };
    const status = () =>
      page.evaluate(() => ({
        y: scrollY,
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        rows: items.map((it) => ({
          open: it.open,
          p: it.p,
          entry: it.entry,
          land: it.land,
          size: it.size,
          row: it.row,
          held: it.lift,
          manual: it.manual,
        })),
        played: scene.progress,
        playing: scene.playing,
        live: document.body.classList.contains("live"),
      }));
    await wait();
    const initial = await status();
    console.log(width, initial.live ? "WebGL" : "fallback");
    assert.equal(initial.width, width);
    assert.equal(initial.rows.length, 7);
    const stories = await page.evaluate(() =>
      items.map(({ pane }) => ({
        command: pane.querySelector("code").textContent,
        fits:
          pane.querySelector("code").offsetWidth <
          pane.querySelector(".scene").clientWidth,
      })),
    );
    assert(
      stories.every((s) => s.fits),
      "A command is clipped at " + width,
    );
    assert.equal(
      stories[2].command,
      'project(clipspan, "avoid the wall early")',
    );
    assert.equal(
      stories[4].command,
      'project(zap, "investigate the unfamiliar")',
    );
    const headline = await page.evaluate(() => {
      const keyword = $("h1 span");
      const code = document.createRange();
      code.setStart(keyword.nextSibling, 1);
      code.setEnd(keyword.nextSibling, 2);
      const gap =
        code.getBoundingClientRect().left -
        keyword.getBoundingClientRect().right;
      const thought = $("h1 em").getBoundingClientRect();
      const x = view.rootX,
        y = view.originY;
      const stem = [x, y, x - 40, y + 12, 2, 4, 0, 0];
      attractSurface(stem, { x: x - 12, y: y + 52, touch: true }, 1, { x, y });
      return {
        spaced: gap > parseFloat(getComputedStyle(keyword).fontSize) * 0.3,
        attached:
          x > thought.left &&
          x < thought.right &&
          y > thought.top &&
          y <= thought.bottom,
        pinned: stem[0] === x && stem[1] === y && stem[3] > y + 12,
      };
    });
    assert.deepEqual(headline, { spaced: true, attached: true, pinned: true });
    assert(initial.rows.every((row) => row.entry === 0));
    const first = initial.rows[0],
      second = initial.rows[1];
    if (width === 390) {
      // A wrapped panel may reverse before the guide or soft snap has
      // reached its landing. Compare actual clipped glass against the nav.
      for (const gap of [42, 75]) {
        await move(0);
        await move(second.land - gap);
        for (const retreat of [0, 55, 150, 245]) {
          await move(second.land - gap - retreat);
          const error = await page.evaluate(() => {
            const it = items[1];
            const rail = document
              .querySelector("nav")
              .getBoundingClientRect().top;
            const cut = parseFloat(
              getComputedStyle(it.slot).clipPath.split(" ")[2],
            );
            const glass = Math.min(
              it.pane.getBoundingClientRect().bottom,
              it.slot.getBoundingClientRect().bottom - cut,
            );
            return [
              it.wrap,
              it.wrapY - (rail - 6),
              glass + (it.row - 5) * it.transfer - (rail - 11),
            ];
          });
          assert(
            error[0] > 0.95 &&
              Math.abs(error[1]) < 1 &&
              Math.abs(error[2]) < 1.5,
            "Early reversal at " + gap + "px: " + JSON.stringify(error),
          );
        }
      }
      await move(0);
    }
    if (width === 390) {
      const check = await page.evaluate(() => {
        const distant = [0, 0, 0, 24, 6, 6, 0, 0];
        const close = [190, 0, 210, 0, 3, 3, 0, 0];
        const lines = distant.concat(close);
        const near = attractSurface(lines, { x: 200, y: 28, touch: true }, 1);
        const copy = lines.slice();
        const far = attractSurface(lines, { x: 200, y: 174, touch: true }, 1);
        return (
          near.x === 200 &&
          near.y > 0 &&
          near.y < 28 &&
          near.amount > 0.6 &&
          distant.every((value, i) => lines[i] === value) &&
          !far &&
          lines.every((n, i) => n === copy[i])
        );
      });
      assert(check, "Magnet should deform only nearby fluid");
      console.log("Local attraction passed");
      await page.locator("#settings").tap();
      await page.locator("#stats").check();
      await page.getByText(/fps +refresh/).waitFor();
      await page.locator("#stats").uncheck();
      await page.getByText(/fps +refresh/).waitFor({ state: "hidden" });
      await page.locator("#settings").tap();
    }
    await move(first.land * 0.5);
    assert(Math.abs((await status()).rows[0].entry - 0.5) < 0.02);
    assert(!(await status()).playing);
    await move(first.land * 0.67);
    const early = await status();
    assert(early.playing && !early.rows[0].open, "Play before fully open");
    await move(0);
    assert.equal((await status()).rows[0].entry, 0);
    await page.locator("#start").click();
    await settled();
    assert((await status()).rows[0].open);
    if (width <= 720) {
      const fit = await page.evaluate(() => {
        const rail = $("nav").getBoundingClientRect().top;
        const glass = items[0].pane.getBoundingClientRect();
        const link = $(".story a").getBoundingClientRect();
        return {
          gap: rail - glass.bottom,
          linkVisible: link.bottom <= glass.bottom,
          heights: items.map(
            (it) => it.pane.offsetHeight + it.row + view.inset,
          ),
        };
      });
      assert(fit.gap >= 6 && fit.gap <= 10 && fit.linkVisible);
      assert(fit.heights.every((y) => y <= height - 46));
    }
    assert(
      await page.evaluate(
        () =>
          $("#thought code").getBoundingClientRect().width <
          $("#scene").clientWidth,
      ),
    );
    if (width === 1366 || width === 390) {
      await page.waitForFunction(() => scene.playing);
      await page
        .locator("#spark-drop")
        .waitFor({ state: "visible", timeout: 8500 });
      await page.waitForFunction(() => scene.progress === 1, null, {
        timeout: 11500,
      });
      assert(await page.locator("#spark-drop").isHidden());
      assert.equal(
        await page.locator("#phase").textContent(),
        "03 / One shared fix",
      );
      await page.waitForFunction(() => scene.playing && scene.progress < 0.1);
      assert.equal(await page.locator(".replay").count(), 0);
    }
    if (width === 390) {
      for (let i = 1; i < initial.rows.length; i++) {
        await page.locator("nav button").nth(i).tap();
        await settled();
        await page.waitForFunction(
          (i) => scenes[i].playing && scenes[i].progress > 0.04,
          i,
        );
        const ok = await page.evaluate((i) => {
          const panel = items[i].pane;
          return (
            scenes.filter((s) => s.playing).length === 1 &&
            panel.querySelector(".phase").textContent.startsWith("01") &&
            panel.querySelector("code").offsetWidth <
              panel.querySelector(".scene").clientWidth &&
            panel.querySelector("a").getBoundingClientRect().bottom <
              $("nav").getBoundingClientRect().top
          );
        }, i);
        assert(ok, "Active scene layout " + i);
        if (i === 5) {
          // The drop must be gone before the wordmark is drawn, and the
          // wordmark must still be on the right after the app is shelved.
          const frames = await page.evaluate(() => {
            const canvas = items[5].pane.querySelector("canvas");
            const ctx = canvas.getContext("2d");
            const mark = document.getElementById("sentry-wordmark");
            const drop = document.querySelectorAll(".spark-drop")[5];
            let right;
            const draw = ctx.drawImage;
            ctx.drawImage = function (image, ...args) {
              if (image === mark)
                right = this.getTransform().e > canvas.width / 2;
              return draw.call(this, image, ...args);
            };
            try {
              return [0.755, 0.775, 1].map((t) => {
                right = false;
                scenes[5].stop(t);
                return [drop.hidden, right];
              });
            } finally {
              delete ctx.drawImage;
            }
          });
          assert.deepEqual(frames, [
            [false, false],
            [true, true],
            [true, true],
          ]);
        }
        // Check each story at the pause and the payoff, then resume from
        // that state. Only Likely Cause should withdraw its branch.
        const phases = await page.evaluate((i) => {
          const player = scenes[i],
            panel = items[i].pane;
          const frame = (t) => {
            player.stop(t);
            return panel.querySelector(".phase").textContent;
          };
          return [
            frame(0.68),
            frame(1),
            player.pruning,
            items[i].el.hasAttribute("data-pruned"),
          ];
        }, i);
        assert.equal(
          phases[0],
          "02 / " +
            [
              "",
              "One mode stands out",
              "See the wall",
              "Tangled changes",
              "Wrong format",
              "Check the alternatives",
              "Find the gap",
            ][i],
        );
        assert.equal(
          phases[1],
          "03 / " +
            [
              "",
              "A new core",
              "Take the detour",
              "One growing vine",
              "Tools connected",
              "Project shelved",
              "One continuous path",
            ][i],
        );
        assert.equal(phases[2], i === 5 ? 1 : 0);
        assert.equal(phases[3], i === 5);
        await page.locator("nav button").nth(i).tap();
        await settled();
        assert(
          await page.evaluate(
            (i) => scenes[i].playing && scenes[i].progress < 0.25,
            i,
          ),
        );
        assert.equal(
          await page.locator("article[data-pruned][data-open]").count(),
          0,
        );
      }
      await move(first.land + 1);
      console.log("Project jumps and automatic playback passed");
    }
    await move(first.land + first.size * 0.52);
    const held = await status();
    assert(held.rows[0].held > 70 && held.rows[0].p === 1);
    assert(
      await page
        .locator(".row")
        .first()
        .evaluate((el) =>
          getComputedStyle(el, "::before").backdropFilter.includes("blur"),
        ),
    );
    assert(await page.evaluate(() => items[0].pressure > 0));
    // The edge holds its pool even if we reverse before releasing it.
    await move(first.land + first.size * 0.45);
    assert.equal(await page.evaluate(() => items[0].pressure), 1);
    await move(first.land + 47);
    assert(
      await page.evaluate(() => items[0].pressure > 0 && items[0].pressure < 1),
    );
    await move(first.land + 3);
    assert(await page.evaluate(() => items[0].pressure === 0));
    await move(first.land + first.size * 0.89 + 10);
    const retract = await status();
    assert(retract.rows[0].p < 1 && retract.rows[0].p > 0);
    await move(second.land + 4);
    assert(!(await status()).rows[0].open);
    assert.equal((await status()).height, initial.height);
    const phone = width <= 720;
    const railTop = await page
      .locator("nav")
      .evaluate((el) => el.getBoundingClientRect().top);
    const bottom = (phone ? railTop - 6 : height - 20) - second.row;
    if (phone) {
      const shifted = await page.evaluate(() =>
        lowerEdge(items[1].row, { height: view.h - 103, offsetTop: 17 }),
      );
      assert(Math.abs(shifted - (bottom - 86)) < 1);
    }
    // Compare the same gesture in both directions, including the final
    // retraction. Measure the real heading as well as the simulated vine.
    const { slack, ceiling } = await page.evaluate(() => ({
      slack: view.inset - view.head - 14,
      ceiling: view.head + 14,
    }));
    const sample = async (delta) => {
      await move(second.land + delta);
      return page.evaluate(() => {
        const it = items[1];
        const button = it.button.getBoundingClientRect();
        return {
          y: it.y,
          wrapY: it.wrapY,
          p: it.p,
          pressure: it.pressure,
          top: button.top,
          bottom: button.bottom,
          reverse: it.reverse,
          depth: it.wrapY - it.y - it.row,
        };
      });
    };
    for (const fraction of [0.25, 0.52, 0.75, 0.84, 0.9, 0.94, 0.99]) {
      const delta = slack + fraction * second.size;
      const down = await sample(delta);
      const up = await sample(-delta);
      const detail = JSON.stringify({ width, fraction, down, up });
      assert(Math.abs(down.p - up.p) < 0.035, detail);
      assert(Math.abs(down.pressure + up.pressure) < 0.035, detail);
      assert(down.pressure > 0 && !down.reverse && up.reverse, detail);
      assert(Math.abs(down.top - ceiling) < 1.5, detail);
      if (fraction <= 0.9) {
        assert(Math.abs(up.bottom - bottom - second.row) < 1.5, detail);
        assert(Math.abs(up.wrapY - up.bottom) < 1.5, detail);
        if (phone && fraction <= 0.84)
          assert(Math.abs(down.depth - up.depth) < 6, detail);
      }
      await sample(-delta + 8);
      assert.deepEqual(
        await sample(-delta),
        up,
        "Reversing retraces the lower fold",
      );
    }
    // A partially open glass slot must leave a clear strip above the next branch.
    await move(first.land * 0.5);
    assert(
      await page.evaluate(() => {
        const it = items[0];
        const inset = getComputedStyle(it.slot).clipPath.split(" ")[2];
        const bottom = parseFloat(inset);
        return (
          bottom >= 12 &&
          Math.abs(bottom - 12 - Math.max(it.cut, it.push || 0)) < 0.01
        );
      }),
    );

    await move(first.land + 5);
    assert((await status()).rows[0].open);
    assert((await status()).playing, "Reopening starts a new loop");
    await move(0);
    assert((await status()).rows.every((it) => it.entry === 0));
    await page.locator("#settings").click();
    await page.locator("#keep").click();
    await page.locator("#settings").click();
    await move(second.land + 6);
    await move(0);
    assert((await status()).rows[1].open);
    await page.locator(".row").first().click();
    await settled();
    const manual = await status();
    assert(
      manual.rows[0].manual && !manual.rows[0].open && manual.rows[1].open,
    );
    await page.locator(".row").first().click();
    await settled();
    assert((await status()).rows[0].open);
    await page.locator("nav button").last().click();
    await settled();
    assert((await status()).rows.every((it) => it.open));
    await move(100000);
    await page.locator("#return").click();
    await settled();
    assert.equal((await status()).y, 0);
    assert((await status()).rows.every((it) => it.entry === 0));
    await page.locator("#settings").click();
    await page.locator("#auto").click();
    await page.locator("#settings").click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".row").nth(2).click();
    await settled();
    assert((await status()).rows[2].open);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await move(0);
    if (width === 390) {
      const client = await page.context().newCDPSession(page);
      const amounts = await page.evaluate(() => {
        const sample = (r, layers) => {
          const segments = Array.from({ length: layers }, (_, i) => [
            -36,
            i,
            36,
            i,
            r,
            r,
            0,
            0,
          ]);
          return attractSurface(
            new Float32Array(segments.flat()),
            { x: 0, y: 0, touch: true },
            1,
          ).density;
        };
        return [sample(1, 1), sample(8, 1), sample(8, 6)];
      });
      assert(amounts[0] < amounts[1] && amounts[1] < amounts[2]);
      const gesture = (type, y, x = 170) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: y ? [{ x, y }] : [],
        });
      // Holding an actual project row should pull the fluid without
      // triggering a navigation click, even with small finger movements.
      const row = page.locator(".row").first();
      const box = await row.boundingBox();
      const line = box.y + box.height / 2;
      await gesture("touchStart", line);
      await gesture("touchMove", line + 3);
      await page.locator("body.magnetic").waitFor();
      await page.waitForTimeout(220);
      assert(
        await page
          .locator("#magnet")
          .evaluate((el) => getComputedStyle(el).opacity === "1"),
      );
      for (let j = 1; j <= 10; j++) await gesture("touchMove", line - j * 20);
      assert(await page.locator("body.magnetic").count());
      assert.equal(
        (await status()).y,
        0,
        "A captured vertical drag must not pan",
      );
      const tracking = await page.locator("#magnet").boundingBox();
      assert(Math.abs(tracking.y + tracking.height / 2 - line + 200) < 2);
      await gesture("touchEnd");
      await page.locator("body.magnetic").waitFor({ state: "detached" });
      await settled();
      assert.equal((await status()).y, 0);
      assert(!(await status()).rows[0].open);
      await row.tap();
      await settled();
      assert((await status()).rows[0].open);
      await gesture("touchStart", 330, 24);
      await page.locator("body.magnetic").waitFor();
      await gesture("touchCancel");
      await page.locator("body.magnetic").waitFor({ state: "detached" });
      await move(0);
      console.log("Hold, release, tap and cancel passed");
      await gesture("touchStart", 675);
      for (let j = 0; j < 10; j++) await gesture("touchMove", 650 - 40 * j);
      await gesture("touchEnd");
      await page.waitForFunction(() => scrollY > 250);
      console.log("Touch swipe passed");
      // A kinetic swipe can outlive a programmatic scrollTo on mobile.
      // Wait for it to finish so this gesture starts on the closed list.
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            let last = scrollY,
              stable = 0;
            function settle() {
              stable = last === scrollY && !moving ? stable + 1 : 0;
              last = scrollY;
              if (stable >= 8) resolve();
              else requestAnimationFrame(settle);
            }
            settle();
          }),
      );
      await move(0);
      assert.equal((await status()).y, 0);
      await gesture("touchStart", 535, 345);
      await page.waitForTimeout(400);
      assert.equal(await page.locator("body.magnetic").count(), 0);
      for (let j = 1; j <= 8; j++)
        await gesture("touchMove", 535 - 28 * j, 345);
      await gesture("touchEnd");
      await page.waitForFunction(() => scrollY > 125);
      console.log("Held empty space still scrolls");
    }
    if (width === 390 || width === 1366) {
      await move(0);
      const metrics = await page.evaluate(async () => {
        const frames = [];
        let last;
        for (let i = 0; i < 124; i++) {
          const t = await new Promise((r) => requestAnimationFrame(r));
          if (i > 3) frames.push(t - last);
          last = t;
          scrollTo(0, (items[2].land * i) / 123);
        }
        const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
        return {
          fps: Math.round(1000 / avg),
          p95: Math.round(frames.sort((a, b) => a - b)[113]),
          over50ms: frames.filter((t) => t > 50).length,
          scale: devStats.get("Vine"),
        };
      });
      console.log(width, metrics);
    }
    await page.setViewportSize({ width: height, height: width });
    await wait();
    assert.equal((await status()).width, height);
    assert.deepEqual(errors, []);
    await page.close();
  }
  for (const js of [false, true]) {
    const page = await browser.newPage({
      javaScriptEnabled: js,
      viewport: { width: 390, height: 844 },
    });
    if (js)
      await page.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          return type === "webgl2" ? null : orig.call(this, type, ...args);
        };
      });
    await page.goto(url);
    assert.equal(await page.locator("article").count(), 7);
    if (js) {
      await page.locator("#start").click();
      await page.waitForFunction(() => !moving);
    } else await page.locator("article").last().scrollIntoViewIfNeeded();
    assert(await page.locator(".story a").first().isVisible());
    assert(await page.evaluate(() => scrollY > 0));
    assert(await page.locator("#fallback").isVisible());
    await page.close();
  }
  console.log(
    "Passed both modes, manual reopen, reset, layout, automatic playback, reduced motion and fallbacks",
  );
} finally {
  await browser.close();
}
