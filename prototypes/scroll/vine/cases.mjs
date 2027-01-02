import { escape, metadata } from "./metadata.mjs";
import { createHash } from "node:crypto";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { mkdir, writeFile, cp } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";

// Read the same sources with the same Markdown parser as the published site.
const requireSite = createRequire(
  new URL("../../../site/package.json", import.meta.url),
);
const { marked } = requireSite("marked");
const { build } = requireSite("esbuild");
const out = "dist/vine";
const pageLink = (slug) => "../" + slug + "/index.html";

// Keep the canonical files available, but refresh links when their bytes change.
export function versioned(name, contents) {
  return name + "?v=" + createHash("sha256").update(contents).digest("hex").slice(0, 12);
}

async function caseAsset(name, contents) {
  await writeFile(out + "/" + name, contents);
  return "../../" + versioned(name, contents);
}

// Use the original renderer and theme variables only on the portfolio page.
async function buildSky(load) {
  await build({
    entryPoints: ["vine/sky.js"],
    bundle: true,
    format: "iife",
    target: "es2020",
    minify: true,
    define: { "import.meta.env.DEV": "false" },
    outfile: out + "/sky.js",
  });
  const css = await load("../../site/src/styles/themes.css");
  const end = css.indexOf("\nbody {");
  if (end < 0) throw Error("Missing theme variables");
  const rules = css
    .slice(0, end)
    .replaceAll(":root", "#old-sky")
    .replaceAll("[data-theme=", "#old-sky[data-theme=")
    .replaceAll("/fonts/", "fonts/");
  await cp("../../site/public/fonts", out + "/fonts", { recursive: true });
  await writeFile(out + "/sky.css", rules + (await load("vine/sky.css")));
  const { themes } = JSON.parse(await load("../../site/src/themes.json"));
  return `<div id="old-sky" data-theme="nebula">
  <div class="sky-modes" role="group" aria-label="Map theme">
    ${themes.map((t) => '<button type="button" value="' + t.id + '" aria-pressed="' + (t.id === "nebula") + '">' + t.label + "</button>").join("")}
  </div>
  <div><canvas tabindex="0" role="group" aria-label="Project map. Use arrow keys to select a star and Enter to open it."></canvas></div>
  <span id="constellation-status" aria-live="polite">Select a star to explore.</span>
  </div>`;
}

export async function buildCases({
  home,
  resume,
  projects,
  manifest,
  note,
  noteScript,
  css,
  load,
  fluid,
  licenses,
}) {
  const sky = await buildSky(load);
  const skyScript = versioned("sky.js", readFileSync(out + "/sky.js"));
  const skyStyle = versioned("sky.css", readFileSync(out + "/sky.css"));
  const identity = home.match(/<div class="identity">([\s\S]*?)<\/div>/)[1];
  const names = new Map(manifest.map((p) => [p.slug, p.name]));
  const sources = new Map(
    manifest.map((p) => [p.sourceMarkdown.split("/").pop(), p.slug]),
  );
  // Keep previously published image URLs reachable even when a write-up omits them.
  const files = new Set([
    "agricultural_forecasting/decisiontree_tree.png",
    "clipspan/Screenshot_20260802_092341_ClipSpan.png",
    "clipspan/Screenshot_20260802_094245_ColorNote.png",
    "clipspan/android-history-screenshot-full1.png",
    "clipspan/ubuntu-history-screenshot-left.png",
    "wrinkle_witch_website/FAQ.png",
    "wrinkle_witch_website/booking_flow_card.png",
  ]);
  const game = stripTypeScriptTypes(
    await load("../../site/src/game-player.ts"),
  ).replace("export function", "function");
  const stylesheet = await caseAsset(
    "case.css",
    css +
      (await load("vine/case.css")) +
      "\n/*\n" +
      licenses.join("\n") +
      "\n*/",
  );
  const script = await caseAsset(
    "case.js",
    '"use strict";\n' +
      noteScript +
      "\n" +
      fluid +
      "\n" +
      (await load("vine/case.js")),
  );
  await writeFile(out + "/player.js", game + "\ninitGamePlayers();\n");

  for (const {
    slug,
    sourceMarkdown,
    tech,
    title,
    summary,
    name,
    role,
    result,
    stack,
    status,
  } of manifest) {
    const portfolio = slug === "portfolio";
    const md = await load(
      portfolio ? "vine/portfolio.md" : "../../" + sourceMarkdown,
    );
    const heading = md.match(/^# (.+)/m)[1].trim();
    const subtitle =
      heading.toLowerCase().startsWith(name.toLowerCase()) &&
      !heading.endsWith(")")
        ? heading.slice(name.length).replace(/^\s*:?\s*/, "")
        : heading;
    const source = marked
      .parse(md.replace(/^# .+$/m, ""))
      .replace(
        /(src|srcset|href|poster|data-src|data-poster)="\.\.\/media\/([^"]+)"/g,
        (_, attr, file) => {
          if (file.includes("..") || file.includes("\\"))
            throw Error("Bad media path");
          files.add(file);
          const url = file.endsWith(".png")
            ? versioned(file, readFileSync("../../media/" + file))
            : file;
          return attr + '="../../media/' + url + '"';
        },
      )
      .replaceAll('"../games/ossg/', '"../../games/ossg/')
      .replace(
        /href="(?:https:\/\/jeremyb\.dev\/projects\/([^/]+)\/|\.\/([^"]+\.md))"/g,
        (_, id, md) => {
          const dest = id || sources.get(md);
          if (!manifest.some((p) => p.slug === dest))
            throw Error("Unknown project " + dest);
          return 'href="' + pageLink(dest) + '"';
        },
      )
      .replace("<!--SKY-->", () => sky)
      .replace(/<hr\s*\/?>/g, "")
      .replace(/<table>/g, '<div class="scroll-table" tabindex="0"><table>')
      .replaceAll("</table>", "</table></div>")
      .replaceAll("<img src=", '<img loading="lazy" src=')
      // Reserve the layout before lazy screenshots enter the viewport.
      .replace(
        /<img [^>]*src="\.\.\/\.\.\/media\/([^"]+\.png)(?:\?v=[a-f0-9]+)?"[^>]*>/gi,
        (tag, file) => {
          if (/\bwidth=/.test(tag)) return tag;
          const image = readFileSync("../../media/" + file);
          return tag.replace(
            "<img ",
            '<img width="' +
              image.readUInt32BE(16) +
              '" height="' +
              image.readUInt32BE(20) +
              '" ',
          );
        },
      );
    const [lead, ...sections] = source.split(/(?=<h2>)/);
    const toc = [],
      ids = new Set();
    const body = sections
      .map((section) => {
        const label = section
          .match(/<h2>(.*?)<\/h2>/)[1]
          .replace(/<[^>]*>/g, "");
        let id = label
          .toLowerCase()
          .replaceAll("&#39;", "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/-$/, "");
        while (ids.has(id)) id += "-more";
        ids.add(id);
        toc.push('<a href="#' + id + '">' + label + "</a>");
        const [, title, copy] = section.match(/^<h2>(.*?)<\/h2>([\s\S]*)$/);
        return `<section id="${id}">
          <h2><button aria-controls="copy-${id}" aria-expanded="true"><span>${title}</span><i aria-hidden="true"></i></button></h2>
          <div class="copy" id="copy-${id}">${copy}</div>
        </section>`;
      })
      .join("\n");
    const dest = projects.some((p) => p.slug === slug) ? slug : "archive";
    const back = "../../index.html#" + dest;
    const related = [...names].filter(
      ([id]) =>
        id !== slug &&
        (dest === "archive" ||
          !["agricultural", "blockchain", "claip", "portfolio"].includes(id)),
    );
    const directory = out + "/projects/" + slug;
    await mkdir(directory, { recursive: true });
    await writeFile(
      directory + "/index.html",
      `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#ffffff">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metadata(slug, title, summary)}
<link rel="stylesheet" href="${stylesheet}">
<script defer src="${script}"></script>
${portfolio ? `<link rel="stylesheet" href="../../${skyStyle}"><script defer src="../../${skyScript}"></script>` : ""}
${slug === "ossg" ? '<script defer src="../../player.js"></script>' : ""}
</head>
<body>
<div id="fallback" aria-hidden="true"></div><canvas id="vine" aria-hidden="true"></canvas><div id="magnet" aria-hidden="true"></div>
<header><a class="identity" href="../../index.html">${identity}</a>
<a class="back" href="${back}">return <em>portfolio</em></a></header>
<main>
<div class="title"><h1 style="--length:${name.length + 11}">project(<span>"${escape(name)}"</span>)</h1>
${subtitle ? "<p>" + escape(subtitle) + "</p>" : ""}</div>
<div class="reading">
<aside><details open><summary>On this page</summary><div>${toc.join("")}</div></details></aside>
<article>
<div class="lead">
<div class="study-summary">
  <span>${escape(role)} · ${escape(stack)}</span>
  <span>${escape(status)}</span>
  <strong>${escape(result)}</strong>
</div>
${lead}
<div class="tech"><span>stack =</span> [${(portfolio ? ["WebGL 2", "Canvas 2D", "JavaScript", "TypeScript", "Node.js"] : tech).map((t) => '<span>"' + escape(t) + '"</span>').join(", ")}]</div>
</div>
${body}
<div class="study-contact">
  <a class="compose" href="mailto:contact@jeremyb.dev?subject=${encodeURIComponent(name)}">Ask about ${escape(name)} ↗</a>
  <a href="mailto:contact@jeremyb.dev">contact@jeremyb.dev</a>
  <a href="../../${resume}">Résumé (PDF)</a>
</div>
<footer>
<a class="back" href="${back}">return <em>portfolio</em></a>
<details><summary>More projects</summary><div>${related.map(([id, n]) => '<a href="' + pageLink(id) + '">' + escape(n) + "</a>").join("")}</div></details>
</footer>
</article></div>
</main>
${note.replace("{{project}}", escape(name))}
</body></html>`,
    );
  }
  for (const file of files) {
    const to = out + "/media/" + file;
    await mkdir(dirname(to), { recursive: true });
    await cp("../../media/" + file, to);
  }
  await cp("../../site/public/games/ossg", out + "/games/ossg", {
    recursive: true,
  });
  console.log(
    "Built",
    manifest.length,
    "case studies,",
    files.size,
    "media files and both OSSG players.",
  );
}
