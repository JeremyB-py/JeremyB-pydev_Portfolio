import { metadata } from "./metadata.mjs";
import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { buildCases, versioned } from "./cases.mjs";
import { studyIndex, studyList } from "./work.mjs";
import { artwork } from "../art.mjs";

const load = (path) => readFile(path, "utf8");
const projects = [
  {
    name: "Trellan",
    desc: "Brokerage software",
    slug: "trellan",
    key: "trellan",
    thought: "look at the root",
    title: "Fix the root cause.",
    text: "Several bug reports looked like separate fixes.",
    detail: "I traced them to the same code. One change fixed them all.",
    phases: ["Patch a symptom", "Trace the cause", "One shared fix"],
    alt: "A cursor keeps dragging pieces of a house made of code back down. A turquoise drop builds a roof that holds the whole house together.",
  },
  {
    name: "Darkstock",
    desc: "Android game",
    slug: "darkstock",
    key: "darkstock",
    thought: "follow the fun",
    title: "Follow the fun.",
    text: "My favorite part of Darkstock was a side mode. The rest felt too familiar.",
    detail: "I rebuilt the game around sending a crew out to explore the map.",
    phases: ["The loop fades", "One mode stands out", "A new core"],
    alt: "Game modes fade around the original loop. A map stays bright as dots move between its nodes. The map replaces the loop and the other modes light up.",
  },
  {
    name: "ClipSpan",
    desc: "Cross-device clipboard",
    slug: "clipspan",
    key: "clipspan",
    thought: "avoid the wall early",
    title: "Avoid the wall early.",
    text: "Android blocks background apps from reading the clipboard.",
    detail: "I built a keyboard so people could paste across devices.",
    phases: ["The easy route", "See the wall", "Take the detour"],
    alt: "A clip stops short of Android's clipboard restriction. A winding route through a custom keyboard delivers the clip to the phone.",
  },
  {
    name: "Wrinkle Witch",
    desc: "Booking platform",
    slug: "wrinkle-website",
    key: "witch",
    thought: "bring it together",
    title: "Bring the pieces together.",
    text: "The website and its admin tools shared more code with every release.",
    detail: "I brought them together in one repository.",
    phases: ["Separate repos", "Tangled changes", "One growing vine"],
    alt: "Three vines tangle as separate projects reach across each other. They braid into one trunk that sprouts new leaves around the shop.",
  },
  {
    name: "Zap",
    desc: "Open-source terminal",
    slug: "zap-contributions",
    key: "zap",
    thought: "investigate the unfamiliar",
    title: "Investigate the unfamiliar.",
    text: "New to Zap’s codebase, I traced a tool call it printed instead of running.",
    detail: "I taught the parser to recognize calls in plain text.",
    phases: ["All talk", "Wrong format", "Tools connected"],
    alt: "Mismatched plugs spark as Zap talks. One plug changes shape and clicks into its socket. Search, edit and run connect in sequence.",
  },
  {
    name: "Likely Cause",
    desc: "Service health dashboard",
    slug: "likely-cause",
    key: "cause",
    thought: "keep the lesson",
    title: "Know when to stop.",
    text: "I built a dashboard to trace outages. Then I found Sentry already covered what I needed for free.",
    detail: "I shelved the app, but the debugging experience stayed with me.",
    phases: ["Health checks", "Check the alternatives", "Project shelved"],
    alt: "Web, API and database checks assemble one at a time. A drop lands and reveals Sentry’s free plan on the right. Likely Cause settles on the Experience shelf on the left.",
  },
  {
    name: "CinderSpark",
    desc: "Interactive studio site",
    slug: "cinderspark",
    key: "spark",
    thought: "follow the spark",
    title: "Follow the spark.",
    text: "I mapped the whole flight, then lost sight of the spark at each planet.",
    detail: "I joined the paths so you can follow it even in reverse.",
    phases: ["Plot the flight", "Find the gap", "One continuous path"],
    alt: "A spark flies from a campfire to a gap in a planet’s orbit. A drop joins the paths and the spark sweeps around the planet.",
  },
];
const studies = studyList(
  projects,
  JSON.parse(await load("../../site/public/projects.json")),
);
const template = await load("vine/scene.html");
const list = projects
  .map((project, i) => {
    const { name, desc, phases } = project;
    const id = String(i + 1).padStart(2, "0");
    const study = studies.find((s) => s.slug === project.slug);
    const panel = template
      .replace(/\{\{(\w+)\}\}/g, (_, key) => project[key] ?? study[key])
      .replace(
        /id="(\w+)"/g,
        (_, key) =>
          'class="' + key + '"' + (i === 0 ? ' id="' + key + '"' : ""),
      );
    return `<article data-slug="${project.slug}" data-name="${name}" data-phases="${phases.join("|")}">
 <h2><button class="row" aria-controls="p${id}" aria-label="${name}">
 <span class="number">${id}</span>
 <span class="call"><span>project(</span>"${name}"<span>)</span></span>
 <span class="comment"># ${desc}</span><i class="plus" aria-hidden="true"></i></button></h2>
 <div class="slot"><div class="pane" id="p${id}">${panel}</div></div></article>`;
  })
  .join("\n");
const note = await load("vine/note.html");
const noteScript = await load("vine/note.js");
const edges = await load("vine/edges.js");
let css = (await load("vine/base.css")) + (await load("vine/note.css"));
const licenses = [];
for (const [key, dir, file] of [
  ["MANROPE", "@fontsource-variable/manrope", "manrope-latin-wght-normal"],
  ["PLEX", "@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-500-normal"],
]) {
  const path = "node_modules/" + dir + "/";
  const bytes = await readFile(path + "files/" + file + ".woff2");
  css = css.replace(key, "data:font/woff2;base64," + bytes.toString("base64"));
  licenses.push(await load(path + "LICENSE"));
}
css = css.replace(
  "ARTWORK",
  "data:image/png;base64," + artwork(true).toString("base64"),
);
// Reuse the portfolio's frame-time meter in the optional diagnostics view.
const meter = (
  await Promise.all(
    ["devStats", "devFpsMeter"].map(async (name) =>
      stripTypeScriptTypes(await load("../../site/src/" + name + ".ts"))
        .replace(/^import .*$/gm, "")
        .replace(/^export /gm, ""),
    ),
  )
).join("\n");
// Use the geometry, neon paths and resampling utilities from the live
// portfolio without bringing the constellation, sky or its UI into the study.
const mirror = await load("../../site/src/mirror.ts");
const shared = [
  "function scaleBox",
  "class MipChain",
  "function sampleOutline",
  "const STRANDS",
  "function neonPaths",
]
  .map((name) => {
    const start = mirror.indexOf(name);
    const end = mirror.indexOf(name === "const STRANDS" ? "\n]" : "\n}", start);
    if (start < 0 || end < 0) throw new Error("Missing mirror utility " + name);
    return stripTypeScriptTypes(mirror.slice(start, end + 2));
  })
  .join("\n");
const scripts = await Promise.all(
  [
    "fluid",
    "liquidFlower",
    "illustrations",
    "scene",
    "bloom",
    "journey",
    "mirror",
    "activity",
    "scroll",
  ].map((name) => load("vine/" + name + ".js")),
);
const homeCSS =
  (await load("vine/style.css")) + (await load("vine/activity.css"));
const activity = await load("vine/activity.html");
const { start, days } = JSON.parse(await load("vine/activity.json"));
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(start) ||
  days.length !== 365 ||
  !days.every(
    (d) => d.length === 2 && d.every((n) => Number.isSafeInteger(n) && n >= 0),
  )
)
  throw Error("Invalid contribution snapshot");

const publicDir = "../../site/public/";
const mark = (await load(publicDir + "favicon.svg")).trim();
const sentry = (await readFile("vine/sentry-wordmark.svg")).toString("base64");
const resumeFile = "docs/JeremyB_Resume.pdf";
const resumeBytes = await readFile("../../docs/JeremyB_Full-Stack_Engineer_Resume.pdf");
const resume = versioned(resumeFile, resumeBytes);
const home = (await load("vine/index.html"))
  .replace("<!--MARK-->", () => mark)
  .replace(resumeFile, resume);
const page =
  home
    .replace("<!--METADATA-->", () => metadata())
    .replace("/*STYLE*/", () => css + homeCSS)
    .replace("SENTRY_WORDMARK", () => "data:image/svg+xml;base64," + sentry)
    .replace("<!--LIST-->", () => list)
    .replace("<!--TOTAL-->", String(projects.length).padStart(2, "0"))
    .replace("<!--ACTIVITY-->", () => activity)
    .replace("<!--CASE-STUDIES-->", () => studyIndex(studies))
    .replace("<!--NOTE-->", () => note.replace("{{project}}", ""))
    .replace("/*SCRIPT*/", () =>
      [noteScript, edges, meter, shared, ...scripts].join("\n"),
    )
    .replace("/*COUNTS*/", () => JSON.stringify({ start, days })) +
  "\n<!--\n" +
  licenses.join("\n") +
  "\n-->";
await mkdir("dist/vine", { recursive: true });
await writeFile("dist/vine/index.html", page);

await buildCases({
  home,
  resume,
  projects,
  manifest: studies,
  note,
  noteScript,
  css,
  load,
  fluid: edges + "\n" + scripts[0],
  licenses,
});

for (const path of [
  "CNAME",
  ".nojekyll",
  "favicon.svg",
  "images",
  "projects.json",
  "og-image.png",
]) {
  await cp(publicDir + path, "dist/vine/" + path, { recursive: true });
}
// Give shared links a fresh image URL while preserving the original one.
await cp(publicDir + "og-image.png", "dist/vine/og-vine.png");
await mkdir("dist/vine/docs", { recursive: true });
await writeFile("dist/vine/" + resumeFile, resumeBytes);
