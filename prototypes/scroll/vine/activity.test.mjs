import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const snapshot = JSON.parse(readFileSync("vine/activity.json", "utf8"));
const home = pathToFileURL("dist/vine/index.html").href;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  for (const [width, height] of [
    [390, 775],
    [1366, 800],
    [320, 640],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 720,
      hasTouch: width < 720,
    });
    page.setDefaultTimeout(5200);
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.context().setOffline(true);
    const shot = (key) =>
      page.screenshot({ path: "dist/" + key + "-" + width + ".png" });
    await page.goto(home);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    await page.evaluate(() => scrollTo(0, view.activityTop - view.head));
    await page.waitForTimeout(320);
    await shot("calendar");
    const btns = page.locator("#weeks button");
    assert.equal(await btns.count(), 365);
    assert.equal(
      await page.locator("#total").innerText(),
      snapshot.days
        .flat()
        .reduce((n, d) => n + d, 0)
        .toLocaleString("en-US"),
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const pick = 330;
    await btns.nth(pick).click();
    assert(
      (await page.locator("#day-detail").textContent()).includes(
        "GitLab " + snapshot.days[pick][1],
      ),
    );
    await btns.nth(pick).press("ArrowLeft");
    assert.equal(await btns.nth(pick - 7).getAttribute("aria-pressed"), "true");
    await page.locator("#day-next").click();
    assert.equal(await btns.nth(pick - 6).getAttribute("aria-pressed"), "true");
    await page.evaluate(() => {
      scrollTo(0, view.activityTop + tracker.offset - view.inset);
      paint();
    });
    await page.evaluate(() => {
      const edge = lowerEdge(0);
      const start = Math.max(view.inset, edge - tracker.height - tracker.row);
      scrollTo(
        0,
        view.activityTop + tracker.offset - start - tracker.row * 1.5,
      );
      paint();
    });
    const geometry = await page.evaluate(() => ({
      reverse: tracker.reverse,
      gap: lowerEdge(0) - tracker.button.getBoundingClientRect().bottom,
      iconCount: view.studyRows.flatMap((row) => row.centers).length,
      pressure: tracker.pressure,
    }));
    assert(
      geometry.reverse && Math.abs(geometry.gap) < 2 && geometry.pressure < 0,
    );
    assert.equal(
      geometry.iconCount,
      await page.locator(".study-links a").count(),
    );
    await page.locator(".calendar-panel > h2:first-child button").click();
    assert(await page.locator("#calendar").isHidden());
    await page.locator(".calendar-panel > h2:first-child button").click();
    await page.waitForFunction(() => !moving && tracker.expanded);
    assert.equal(await btns.nth(pick - 6).getAttribute("aria-pressed"), "true");
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator("#skip").click();
    await page.waitForFunction(() => !moving && finale.position.amount === 1);
    const check = async () => {
      await page.waitForTimeout(250);
      const a = await page.evaluate(() => {
        const r = $("#contact").getBoundingClientRect(),
          v = $("#vine").getBoundingClientRect();
        return [
          Math.abs(
            r.top +
              r.height / 2 -
              v.top -
              (finale.position.y * v.height) / view.fluidH,
          ),
          getComputedStyle($("#vine")).position,
          Math.abs(scrollY - view.contact),
        ];
      });
      assert(a[0] < 1.5 && a[1] === "absolute", JSON.stringify(a));
      if (width === 390) assert(a[2] <= 2, JSON.stringify(a));
    };
    await check();
    await shot("skip");
    if (width === 390) {
      for (const resized of [690, height, 705, 800, height]) {
        await page.setViewportSize({ width, height: resized });
        await check();
      }
    }
    await page.goto(new URL("projects/portfolio/index.html", home).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);
    await page.evaluate(() =>
      go(items.find((i) => i.section.id === "the-original-constellation")),
    );
    await page.evaluate(() =>
      scrollTo(
        0,
        document.querySelector("#old-sky").getBoundingClientRect().top +
          scrollY -
          view.dock -
          65,
      ),
    );
    await page.waitForTimeout(350);
    const map = page.locator("#old-sky canvas");
    const appearance = new Set();
    const pageInk = await page.evaluate(
      () => getComputedStyle(document.body).color,
    );
    assert.equal(pageInk, "rgb(16, 47, 52)");
    for (const theme of ["nebula", "matrix", "ember", "paper"]) {
      await page.locator("#old-sky button[value=" + theme + "]").click();
      await page.waitForTimeout(150);
      const info = await page.evaluate(() => [
        getComputedStyle($("#old-sky")).color,
        document.documentElement.hasAttribute("data-theme"),
        getComputedStyle(document.body).color,
      ]);
      assert(!info[1] && info[2] === pageInk);
      appearance.add(info[0]);
      if (width === 390 || theme === "nebula") await shot("sky-" + theme);
    }
    assert.equal(appearance.size, 4);
    await map.press("ArrowRight");
    await map.press("ArrowRight");
    await map.press("Enter");
    await page.waitForURL((url) => !url.href.includes("portfolio/index.html"));
    assert.deepEqual(errors, []);
    console.log(width, "calendar, shortcut, themes & navigation passed");
    await page.close();
  }
} finally {
  await browser.close();
}
