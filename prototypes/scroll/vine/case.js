const $ = (s) => document.querySelector(s);
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const calm = { checked: reduced.matches };
const surface = $("#vine");
const contents = $("aside details");
const phone = matchMedia("(max-width: 930px)");
const view = { nodes: [] };
const links = contents.querySelectorAll("a");
// Keep full-size links in sync with the browser's choice after rotation.
for (const image of document.querySelectorAll("figure a picture img")) {
  const link = image.closest("a");
  const syncLink = () => {
    if (image.currentSrc) link.href = image.currentSrc;
  };
  image.addEventListener("load", syncLink);
  syncLink();
}
const items = Array.from(
  document.querySelectorAll("article section"),
  (section, i) => ({
    section,
    link: links[i],
    title: section.querySelector("h2"),
    button: section.querySelector("h2 button"),
    copy: section.querySelector(".copy"),
    p: 0,
    grip: 0,
    activity: 0,
    pressure: 0,
    lift: 0,
  }),
);
let wake = () => {},
  current;

// Keep the full article in normal flow. Fold only its visible surface and
// bring later titles up by the amount still concealed. No scroll correction,
// layout reads or full-panel background blur during a swipe.
function place() {
  const y = scrollY;
  let folded = 0,
    selected;
  for (const item of items) {
    const { section, title, button, copy, row, height, start } = item;
    const top = start - y;
    const lift = Math.min(height, Math.max(0, view.dock - top));
    const visibleTop = top + lift - folded;
    const entry = copy.hidden
      ? 0
      : calm.checked || !item.run
        ? 1
        : ease((y - item.begin) / item.run);
    const exit = calm.checked
      ? 0
      : ease(1 - (height - lift) / Math.min(110, height || 1));
    const p = entry * (1 - exit);
    // Use a viewport's worth of content for the first part of a long
    // reveal, then feed the rest in continuously below the visible edge.
    // Avoid teleporting the following stack by thousands of pixels at 100%.
    const excess = Math.max(0, height - view.h);
    const reveal = entry * (height - excess) + excess * entry ** 5;
    const expanded = entry > 0 && exit < 1;
    if (top <= view.dock + view.h * 0.18) selected = item;
    item.y = visibleTop - 8;
    item.lift = lift;
    item.p = p;
    item.activity = calm.checked ? 0 : Math.sin(Math.PI * p);
    item.hook = view.left + view.width * (0.22 + p * 0.29);
    item.pressure = calm.checked
      ? 0
      : p * (ease(lift / 58) - ease((visibleTop + row - view.h + 90) / 90));
    if (item.expanded !== expanded) {
      item.expanded = expanded;
      button.setAttribute("aria-expanded", String(expanded));
      copy.inert = !expanded;
    }
    if (item.pose !== p) {
      item.pose = p;
      title.style.setProperty("--p", p);
      title.style.setProperty("--shift", item.slide * p + "px");
    }
    if (item.offset !== folded) {
      section.style.translate = folded ? "0 " + -folded + "px" : "";
      item.offset = folded;
    }
    // Fully open content scrolls natively under its sticky heading. Only
    // clip a moving edge while it is actually visible on screen.
    const cut = entry > 0 && entry < 1 ? Math.max(0, height - reveal) : 0;
    const trim = expanded ? lift : 0;
    if (item.cut !== cut || item.trim !== trim) {
      copy.style.clipPath =
        cut || trim
          ? "inset(" + trim + "px 0 " + cut + "px 0 round 0 0 16px 16px)"
          : "";
      item.trim = trim;
      item.cut = cut;
    }
    folded += height - reveal;
  }
  if (current !== selected) {
    current?.link.removeAttribute("aria-current");
    selected?.link.setAttribute("aria-current", "location");
    current = selected;
  }
  wake();
}

function measure() {
  const title = $("h1").getBoundingClientRect();
  const column = $("article").getBoundingClientRect();
  const viewport = window.visualViewport;
  const h =
    viewport && viewport.scale === 1
      ? viewport.height + viewport.offsetTop
      : document.documentElement.clientHeight;
  const bottom = Math.max(
    0,
    document.documentElement.scrollHeight -
      document.documentElement.clientHeight,
  );
  Object.assign(view, {
    w: document.documentElement.clientWidth,
    h,
    dock: $("header").offsetHeight + 28,
    fluidH: surface.getBoundingClientRect().height,
    left: column.left * 0.86,
    width: column.width,
    rootX: title.left + title.width * 0.89,
    rootY: title.bottom + scrollY + 8,
    end: column.bottom + scrollY,
  });
  for (const item of items) {
    const { section, button, title, copy } = item;
    // Undo the folded stack's translation and retain fractional document coordinates.
    item.start =
      section.getBoundingClientRect().top + scrollY + (item.offset || 0);
    item.row = title.offsetHeight;
    item.height = copy.getBoundingClientRect().height;
    const label = button.firstElementChild;
    item.slide = Math.max(
      0,
      Math.min(
        (button.clientWidth - label.offsetWidth) / 2,
        button.lastElementChild.offsetLeft - label.offsetWidth - 8,
      ) - label.offsetLeft,
    );
    item.pose = null;
    // Taller sections start when the heading clears the bottom edge.
    // Short ones can wait a little longer. Use actual header height, not a
    // fraction of the content height, for wrapped headings on phones.
    const long = clamp(item.height / Math.max(1, h - view.dock - item.row));
    const line = h - item.row - 12 - (1 - long) * h * 0.12;
    const finish =
      bottom > 12
        ? Math.max(
            1,
            Math.min(
              bottom - 12,
              item.start - Math.max(view.dock, h * (0.5 + 0.1 * long)),
            ),
          )
        : 0;
    item.begin = Math.max(
      0,
      Math.min(finish - 1, item.start - line, finish - 95),
    );
    item.run = finish - item.begin;
  }
  place();
}

function go(item, focus = true, glide = false) {
  if (phone.matches) contents.open = false;
  item.copy.hidden = false;
  measure();
  window.scrollTo({
    top: item.start - view.dock,
    behavior: glide && !calm.checked ? "smooth" : "instant",
  });
  place();
  if (focus) item.button.focus({ preventScroll: true });
}
for (const item of items) {
  item.link.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    if (location.hash !== item.link.hash)
      history.pushState(null, "", item.link.hash);
    go(item);
  });
  item.button.onclick = () => {
    if (!item.expanded) return go(item, true, true);
    // An explicit fold removes the space as well. Keep a pinned title
    // under the finger even when closing a chapter several screens deep.
    const y = scrollY - item.lift;
    item.copy.hidden = true;
    measure();
    if (Math.abs(y - scrollY) > 1) scrollTo(0, y);
    place();
  };
}
function followHash() {
  const item = items.find((it) => it.link.hash === location.hash);
  if (item) go(item, false);
}
function adapt() {
  contents.open = !phone.matches;
  measure();
}
phone.addEventListener("change", adapt);
reduced.addEventListener("change", () => {
  calm.checked = reduced.matches;
  place();
});
addEventListener("scroll", place, { passive: true });
addEventListener("resize", measure);
window.visualViewport?.addEventListener("resize", measure);
addEventListener("hashchange", followHash);
const observer = new ResizeObserver(measure);
for (const el of document.querySelectorAll(
  "main, article, article section, .lead, aside",
))
  observer.observe(el);
document.body.classList.add("folding");
adapt();
wake = startFluid(surface, { items, calm, getView: () => view });
document.fonts.ready.then(() => {
  measure();
  followHash();
});
