import { artwork } from "./art.mjs";
import { readFile, mkdir, writeFile } from "node:fs/promises";
const load = (file) => readFile(file, "utf8");
async function font(path) {
  const bytes = await readFile("node_modules/" + path);
  return "data:font/woff2;base64," + bytes.toString("base64");
}
const sans = "@fontsource-variable/manrope";
const mono = "@fontsource/ibm-plex-mono";
const style = (await load("style.css"))
  .replace(
    "MANROPE",
    await font(sans + "/files/manrope-latin-wght-normal.woff2"),
  )
  .replace(
    "PLEX",
    await font(mono + "/files/ibm-plex-mono-latin-500-normal.woff2"),
  )
  .replace("ART", "data:image/png;base64," + artwork().toString("base64"));
const js = await load("scroll.js");
const projects = [
  ["Trellan", "Brokerage software", "Fix the root cause"],
  ["Darkstock", "Android game", "Follow the part that still feels fun"],
  ["ClipSpan", "Cross-device clipboard", "Plan for the platform limit"],
  ["Wrinkle Witch", "Booking platform", "Bring the pieces together"],
  ["Zap", "Open-source terminal", "Trace the tool call"],
  ["Likely Cause", "Service health dashboard", "Know when to stop"],
];

const articles = projects
  .map(([name, description, thought], index) => {
    const id = String(index + 1).padStart(2, "0");
    return `<article data-name="${name}">
    <h2><button class="row" aria-controls="panel-${id}" aria-label="Go to ${name}">
    <span class="number">${id}</span>
    <span class="call"><small>project(</small>"${name}"<small>)</small></span>
    <span class="comment">${description}</span>
    <span class="caret"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6"/></svg></span>
    </button></h2>
    <div class="reveal" id="panel-${id}"><div class="content">
    <div class="scene" aria-hidden="true"><span class="scene-label">Scene ${id} &nbsp; / &nbsp; ${name}</span></div>
    <div class="decision"># <span>${thought}</span></div>
    </div></div></article>`;
  })
  .join("\n");
const html = (await load("index.html"))
  .replace("<!-- PROJECTS -->", () => articles)
  .replace("/* STYLE */", () => style)
  .replace("/* SCRIPT */", () => js);
const licenses = await Promise.all(
  [sans, mono].map((name) => load("node_modules/" + name + "/LICENSE")),
);
await mkdir("dist", { recursive: true });
await writeFile(
  "dist/Portfolio-Scroll.html",
  html + "\n<!--\n" + licenses.join("\n") + "\n-->",
);
