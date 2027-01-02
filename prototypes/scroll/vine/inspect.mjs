import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320, 844]) {
    const page = await browser.newPage({
      viewport: {
        width,
        height: { 1366: 800, 390: 844, 320: 640, 844: 390 }[width],
      },
      isMobile: width < 700,
      hasTouch: width < 700,
    });
    page.on("pageerror", (e) => console.log(e.message));
    page.on("console", (m) => console.log(m.text().slice(0, 350)));
    await page.goto(pathToFileURL("dist/vine/index.html").href);
    await page.evaluate(() => document.fonts.ready);
    if (process.argv.includes("--stories")) {
      if (width === 1366) {
        const sheet = await page.evaluate(() => {
          const canvas = document.createElement("canvas");
          canvas.width = 424 * 3;
          canvas.height = 263 * (items.length - 1);
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = getComputedStyle(
            items[0].pane.querySelector(".scene"),
          ).backgroundColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          for (let i = 1; i < items.length; i++) {
            const img = items[i].pane.querySelector("canvas");
            const w = Math.min(img.width, (img.height * 424) / 263);
            [i === 3 ? 0.12 : 0.21, 0.66, 1].forEach((t, j) => {
              scenes[i].stop(t);
              ctx.drawImage(
                img,
                (img.width - w) / 2,
                0,
                w,
                img.height,
                j * 424,
                (i - 1) * 263,
                424,
                263,
              );
            });
          }
          return canvas.toDataURL();
        });
        await writeFile(
          "dist/decisions.png",
          Buffer.from(sheet.split(",")[1], "base64"),
        );
      } else if (width <= 390) {
        const count = await page.locator("#blocks article").count();
        for (let i = 0; i < count; i++) {
          await page.evaluate((i) => scrollTo(0, Math.ceil(items[i].land)), i);
          await page.waitForFunction((i) => scenes[i].playing, i);
          await page.evaluate((i) => scenes[i].stop(1), i);
          await page.waitForTimeout(140);
          await page.screenshot({
            path: "dist/story" + width + "-" + i + ".png",
          });
        }
      }
      await page.close();
      continue;
    }
    const shot = async (label) => {
      await page.waitForTimeout(260);
      await page.screenshot({
        path: "dist/v" + width + label + ".jpg",
        quality: 92,
      });
    };
    await page.waitForTimeout(1250);
    await shot("start");
    const land = await page.evaluate(() => items[0].land);
    console.log(
      width,
      land,
      await page.evaluate(() => [document.body.className, items[0].size]),
    );
    if (width === 1366 || width === 390) {
      for (let [name, y] of [
        ["half", land * 0.52],
        ["open", land + 1],
        ["exit", land + (await page.evaluate(() => items[0].size * 0.9))],
        ["next", await page.evaluate(() => items[1].land + 1)],
        [
          "reverse",
          await page.evaluate(
            () =>
              items[1].land +
              view.top -
              items[0].land -
              lowerEdge(items[1].row) -
              23,
          ),
        ],
      ]) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        if (name === "open") await page.waitForTimeout(9900);
        await shot(name);
      }
      const count = await page.locator("#blocks article").count();
      for (let i = 1; i < count; i++) {
        await page.evaluate((i) => scrollTo(0, Math.ceil(items[i].land)), i);
        await page.waitForFunction((i) => scenes[i].playing, i);
        for (const fraction of [0.32, 0.68, 1]) {
          await page.evaluate(([i, t]) => scenes[i].stop(t), [i, fraction]);
          await shot("project" + i + "-" + fraction);
        }
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
