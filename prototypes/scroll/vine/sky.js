import { initConstellation } from "../../../site/src/constellation.ts";
import projects from "../../../site/public/projects.json";

const sky = document.getElementById("old-sky");
const canvas = sky.querySelector("canvas");
const choices = sky.querySelectorAll("button");
for (const choice of choices)
  choice.onclick = () => {
    sky.dataset.theme = choice.value;
    for (const button of choices)
      button.setAttribute("aria-pressed", String(button === choice));
  };
const map = projects
  .filter((p) => !p.mirror)
  .sort((a, b) => a.sortOrder - b.sortOrder);
initConstellation(canvas, map, "../../", {
  themeRoot: sky,
  hubHint: "Back to the mirror",
  onProject: (slug) =>
    location.assign("../" + encodeURIComponent(slug) + "/index.html"),
});
canvas.addEventListener("constellation:hub", () =>
  location.assign("../../index.html#mirror"),
);
