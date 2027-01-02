import { chromium } from "playwright-core";
import { pathToFileURL, fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";

const manifest = JSON.parse(
  readFileSync("../../site/public/projects.json", "utf8"),
);
const home = pathToFileURL("dist/vine/index.html").href;
const palette = () => {
  const root = getComputedStyle(document.documentElement);
  return ["--ink", "--foam", "--glass", "--turquoise", "--accent"].map((key) =>
    root.getPropertyValue(key).trim().replace(/\s+/g, " "),
  );
};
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
    page.setDefaultTimeout(5000);
    await page.context().setOffline(true);
    await page.goto(home);
    const resume = await page.locator("a.resume").getAttribute("href");
    assert.match(resume, /^docs\/JeremyB_Resume\.pdf\?v=[a-f0-9]{12}$/);
    const expectedPalette = await page.evaluate(palette);
    assert(expectedPalette.every(Boolean));
    const index = page.locator("#case-studies a");
    assert.deepEqual(
      (await index.evaluateAll((links) => links.map((a) => a.href))).sort(),
      manifest
        .map(
          ({ slug }) => new URL("projects/" + slug + "/index.html", home).href,
        )
        .sort(),
    );
    assert.equal(await page.locator("#note [name=project]").inputValue(), "");
    assert.equal(await page.locator(".facts").count(), 7);
    await page.evaluate(() =>
      scrollTo(0, view.activityTop + view.activityH - innerHeight),
    );
    await index.first().waitFor({ state: "visible" });
    assert(
      await index.evaluateAll((links) =>
        links.every(
          (a) =>
            a.textContent.trim() &&
            a.offsetWidth >= 44 &&
            a.offsetHeight >= 44 &&
            a.getBoundingClientRect().right <= innerWidth,
        ),
      ),
    );
    await index.first().click();
    await page.waitForURL("**/projects/trellan/index.html");
    for (const { slug } of manifest) {
      await page.goto(new URL("projects/" + slug + "/index.html", home).href);
      assert.deepEqual(await page.evaluate(palette), expectedPalette, slug);
      await page.evaluate(() => document.fonts.ready);
      const compose = page.locator(".study-contact .compose");
      const project = await page.locator(".title h1 span").innerText();
      assert.equal(
        await page.locator("#note [name=project]").inputValue(),
        project.slice(1, -1),
      );
      if (slug === "trellan") {
        await compose.scrollIntoViewIfNeeded();
        const top = await page.evaluate(() => scrollY);
        await compose.click();
        if (width === 390) {
          await page.waitForTimeout(820);
          const client = await page.context().newCDPSession(page);
          const box = await page.locator("#note").boundingBox();
          const x = box.x - 3,
            y = box.y + 100;
          await client.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x, y }],
          });
          await page.locator("body.magnetic").waitFor();
          await client.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + 12, y: y + 70 }],
          });
          await client.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
          });
          await page.locator("body.magnetic").waitFor({ state: "detached" });
          assert(await page.locator("#note").isVisible());
          await client.detach();
        }
        await page
          .locator("#note select")
          .selectOption({ label: "Collaboration" });
        await page.locator("#note [name=project]").fill("A & B");
        await page.locator("#note [name=message]").fill("One\nTwo");
        await page.evaluate(() =>
          Object.defineProperty(navigator, "clipboard", {
            value: {
              writeText: async (text) => {
                window.copied = text;
              },
            },
            configurable: true,
          }),
        );
        await page.locator(".copy-note").click();
        assert.equal(
          await page.evaluate(() => window.copied),
          "Collaboration — A & B\n\nOne\nTwo",
        );
        await page.evaluate(() =>
          Object.defineProperty(navigator, "clipboard", { value: undefined }),
        );
        await page.locator(".copy-note").click();
        assert.equal(
          await page.locator(".manual-copy").inputValue(),
          "Collaboration — A & B\n\nOne\nTwo",
        );
        await page.keyboard.press("Escape");
        assert(await compose.evaluate((el) => el === document.activeElement));
        assert(Math.abs(top - (await page.evaluate(() => scrollY))) < 2);
        await page.evaluate(() => scrollTo(0, 0));
      }
      const info = await page.evaluate(async () => {
        const refs = Array.from(
          document.querySelectorAll(
            "[href],[src],[srcset],[data-src],[poster],[data-poster]",
          ),
        )
          .flatMap((el) =>
            ["src", "srcset", "href", "data-src", "poster", "data-poster"].map(
              (a) => el.getAttribute(a),
            ),
          )
          .filter(Boolean);
        const broken = refs.filter(
          (v) => v.startsWith("#") && !document.getElementById(v.slice(1)),
        );
        for (const name of ["case.css", "case.js", "docs/JeremyB_Resume.pdf"]) {
          if (!refs.some((v) => v.startsWith("../../" + name + "?v=")))
            broken.push("Unversioned " + name);
        }
        for (const v of refs) {
          if (/^\.\.\/\.\.\/(?:sky\.(?:js|css)|media\/.+\.png)$/.test(v))
            broken.push("Unversioned " + v);
        }
        const files = refs
          .map((v) => new URL(v, location.href))
          .filter((u) => u.protocol === "file:")
          .map((u) => u.href);
        const starts = items.map((i) => i.section.offsetTop);
        for (const img of document.images) img.loading = "eager";
        await Promise.all(
          Array.from(document.images, (img) =>
            img.decode().catch(() => broken.push(img.src)),
          ),
        );
        if (items.some((i, k) => Math.abs(i.section.offsetTop - starts[k]) > 1))
          broken.push("Image reflow");
        return {
          files,
          broken,
          width: document.documentElement.scrollWidth,
          webgl: document.body.classList.contains("live"),
        };
      });
      for (const file of info.files)
        if (!existsSync(fileURLToPath(file))) errors.push("missing " + file);
      if (info.broken.length || info.width > width || !info.webgl)
        errors.push({ slug, ...info, files: undefined });
      const galleries = { trellan: 4, "wrinkle-website": 9, cinderspark: 2 };
      if (slug in galleries) {
        const screenshots = page.locator("figure picture img");
        assert.equal(await screenshots.count(), galleries[slug]);
        for (const w of [width, 720, 721, width]) {
          if (w !== page.viewportSize().width)
            await page.setViewportSize({ width: w, height });
          await page.waitForFunction(
            (desktop) =>
              [...document.querySelectorAll("figure picture img")].every(
                (img) =>
                  img.naturalWidth > 0 &&
                  img.naturalWidth > img.naturalHeight === desktop &&
                  img.closest("a").href === img.currentSrc,
              ),
            w > 720,
          );
        }
      }
      if (["darkstock", "trellan", "ossg", "wrinkle-website"].includes(slug)) {
        await page.waitForTimeout(980);
        await page.screenshot({
          path: "dist/case-" + slug + "-" + width + ".png",
        });
      }
      if (slug === "ossg") {
        await page
          .locator('[data-edition="archival"].game-player__edition')
          .click();
        assert.match(
          await page.locator(".game-player__play").getAttribute("href"),
          /archival/,
        );
      }
      if (width < 930) await page.locator("aside summary").click();
      await page.locator("aside a").first().click();
      await page.waitForTimeout(65);
      if (!(await page.locator("section .copy").first().isVisible()))
        errors.push("closed anchor " + slug);
      const overlap = await page.evaluate(() => {
        for (const i of items) {
          scrollTo(0, i.start - view.dock);
          place();
          const label = i.button.firstElementChild.getBoundingClientRect();
          const sign = i.button.lastElementChild.getBoundingClientRect();
          if (!i.expanded || label.right > sign.left - 4) return i.section.id;
        }
      });
      if (overlap) errors.push("fold layout " + slug + " " + overlap);
      await page.evaluate(() => go(items[0]));
      if (
        Math.abs(
          await page
            .locator("section")
            .first()
            .evaluate(
              (el) =>
                el.getBoundingClientRect().top -
                document.querySelector("header").offsetHeight -
                28,
            ),
        ) > 4
      )
        errors.push("anchor " + slug);
    }
    console.log(width, errors.length ? errors : "all project pages passed");
    if (errors.length) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
