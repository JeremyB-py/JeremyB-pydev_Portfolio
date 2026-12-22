const $ = (s) => document.querySelector(s),
  clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const snap = $("#snap"),
  fold = $("#fold"),
  calm = $("#calm"),
  options = $("#options"),
  settings = $("#settings");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
calm.checked = reduced.matches;
let persistent = false,
  view = {},
  moving = null,
  quiet = 0,
  lastY = 0,
  lastTime = 0,
  speed = 0,
  layoutFrame = 0;
const items = [...document.querySelectorAll("article")].map((el, i) => {
  const button = el.querySelector(".row"),
    link = document.createElement("button");
  link.innerHTML =
    String(i + 1).padStart(2, "0") + "<span>" + el.dataset.name + "</span>";
  link.setAttribute("aria-label", el.dataset.name);
  $("nav").append(link);
  const item = {
    el,
    button,
    link,
    pane: el.querySelector(".pane"),
    slot: el.querySelector(".slot"),
    call: el.querySelector(".call"),
    done: false,
    manual: false,
    p: 0,
    entry: 0,
  };
  link.onclick = () => go(i);
  button.onclick = () => (item.open ? collapse(i) : go(i));
  return item;
});
calendar(/*COUNTS*/);
const finale = createFinale();
const scenes = items.map(createScene);
const scene = scenes[0];
// The small viewport stays stable when Firefox slides its toolbar in or out.
const screenGuide = document.createElement("div");
screenGuide.style.cssText =
  "position:fixed;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
document.body.append(screenGuide);
let wake = () => {};
function measure() {
  const main = $("main").getBoundingClientRect(),
    root = $("h1 em").getBoundingClientRect(),
    origin = thoughtOrigin($("h1 em"));
  const w = document.documentElement.clientWidth,
    h = document.documentElement.clientHeight;
  const phone = w <= 720;
  const pageH = phone ? screenGuide.offsetHeight || h : h;
  const nav = $("nav");
  const rail = phone
    ? nav.offsetHeight + parseFloat(getComputedStyle(nav).bottom)
    : 0;
  const head = $("header").offsetHeight;
  const inset = head + (phone ? 30 : Math.max(30, Math.min(36, pageH * 0.042)));
  view = {
    w,
    h,
    pageH,
    fluidH: $("#vine").getBoundingClientRect().height || h,
    inset,
    rail,
    head,
    left: main.left,
    width: main.width,
    top: $("#blocks").getBoundingClientRect().top + scrollY,
    titleLeft: $("h1").getBoundingClientRect().left,
    rootX: origin.x,
    originY: origin.y + scrollY,
    rootY: root.bottom + scrollY + 3,
  };
  view.nodes = [];
  if (!$("#roots").hidden) {
    const intro = $(".intro").getBoundingClientRect();
    const first = Math.max(25, view.left * 0.55);
    const spacing = Math.max(46, Math.min(76, (view.rootX - first - 32) / 4));
    for (const [i, el] of [...$("#roots").children].entries()) {
      const x = first + i * spacing,
        y = view.rootY + 16 + [2, -3, 4, -2][i];
      el.style.left = x - intro.left + "px";
      el.style.top = y - intro.top - scrollY + "px";
      view.nodes.push({ x, y, el, icon: el.querySelector("svg"), dx: 0, dy: 0 });
    }
  }
  if (phone) {
    const row = items[0].button.getBoundingClientRect().height;
    const available = pageH - inset - row - rail - 8;
    const css = $("#blocks").style;
    css.setProperty("--panel", available + "px");
    const heights = items.map(
      (it) => it.pane.querySelector(".story").offsetHeight,
    );
    items.forEach((it, i) =>
      it.pane.style.setProperty("--copy", heights[i] + "px"),
    );
  }
  for (const it of items) {
    it.lift = null;
    // Leave the navigation strip outside the glass, including at landings.
    it.size = it.pane.getBoundingClientRect().height + 14 + rail;
    it.row = it.button.getBoundingClientRect().height;
    it.offset = it.call.offsetLeft;
    it.center = it.offset + it.call.offsetWidth / 2;
  }
  scenes.forEach((player) => player.measure());
}
function fitFinale() {
  // Leave room for the bottom rail and return button on portrait phones.
  view.landAtBottom = view.w <= 720 && view.h >= 560;
  view.contact = view.landAtBottom
    ? view.total - view.h
    : view.endTop - view.head;
}
function route() {
  let top = view.top;
  const { inset } = view;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    it.land = top - inset;
    it.start = i
      ? Math.max(
          items[i - 1].land + 1,
          it.land - Math.min(view.pageH * 0.61, items[i - 1].size * 0.77),
        )
      : 0;
    top += it.row + (it.manual ? 0 : it.size);
  }
  view.activityTop = top;
  view.activityH = $("#activity").getBoundingClientRect().height;
  top += view.activityH;
  $("#end").style.minHeight = "";
  const tail = finale.measure();
  view.total = Math.ceil(top + tail);
  view.endTop = Math.ceil(top);
  fitFinale();
  document.body.style.height = view.total + "px";
  $("#vine-track").style.height = view.total + "px";
  quiet = performance.now() + 180;
}
function layout(preserve = true) {
  const y = scrollY;
  const current = items.findLast((it) => it.land <= y);
  const fraction = current
    ? (y - current.land) / (current.row + (current.manual ? 0 : current.size))
    : y / (items[0].land || 1);
  measure();
  route();
  if (preserve && y > 0)
    scrollTo(
      0,
      current
        ? current.land +
            fraction * (current.row + (current.manual ? 0 : current.size))
        : fraction * items[0].land,
    );
  paint();
}
// Round off the transition between free travel and an edge constraint.
function contact(gap, band) {
  return gap >= band ? gap : Math.max(0, gap + band) ** 2 / (4 * band);
}
// Browser controls can cover part of the layout viewport. Use the
// exposed bottom and keep the full heading clear of the mobile rail.
function lowerEdge(row, viewport = window.visualViewport) {
  if (view.w > 720) return view.h - 20;
  const bottom = viewport
    ? Math.min(view.pageH, viewport.offsetTop + viewport.height)
    : view.pageH;
  return bottom - view.rail - 6 - row;
}
function paint() {
  const y = Math.max(0, scrollY);
  let top = view.top - y,
    current = -1;
  for (const [i, it] of items.entries()) {
    const linear = clamp((y - it.start) / Math.max(1, it.land - it.start));
    const progress = view.w <= 720 ? ease(linear) : linear;
    const auto = !persistent && !calm.checked && !it.manual;
    const previous = items[i - 1];
    if (y >= it.land - 0.55 && !it.manual) it.done = true;
    // An opened section stays extended on its way back to the lower edge.
    // Reserve a short run beyond the edge to pool and then fold the branch.
    const band = Math.min(12, it.row * 0.18);
    const bottom = lowerEdge(it.row);
    const returning =
      auto &&
      it.done &&
      previous &&
      !previous.manual &&
      it.override == null &&
      y < it.land &&
      y > previous.land;
    const lower = returning ? contact(top - bottom, band) : 0;
    const phone = view.w <= 720;
    const returnOpen = returning
      ? 1 - (phone ? ease((top - bottom) / 46) : ease((lower - 24) / 46))
      : 0;
    if (auto && previous && y <= previous.land) it.done = false;
    const entry =
      it.override ??
      (it.manual
        ? 0
        : returning
          ? returnOpen
          : it.done && (persistent || y >= it.land - 0.55)
            ? 1
            : progress);
    const slot = entry * it.size;
    const distance = contact(view.head + 14 - top, band);
    const lift = auto ? Math.min(slot, distance) : 0;
    const exit = auto ? ease((distance / it.size - 0.79) / 0.21) : 0;
    const p = calm.checked
      ? entry >= 1
        ? 1
        : 0
      : (returning ? entry : ease(entry * 1.08)) * (1 - exit);
    const open = entry === 1 && exit < 1;
    const slide = (view.width / 2 - it.center) * p;
    // Release the folded bud over the remaining travel beyond the viewport.
    const release = Math.max(1, it.row + view.rail - 46);
    const push =
      lower *
      (1 - (phone ? ease((lower - 46) / release) : ease((lower - 60) / 28)));
    if (it.pushUp !== push) {
      it.pushUp = push;
      it.el.style.setProperty("--rise", (phone ? push : 0) + "px");
    }
    it.y = top + lift - push;
    if (previous && previous.push !== push) {
      previous.push = push;
      previous.el.style.setProperty("--push", push + "px");
    }
    it.hook = view.left + it.center + slide;
    // Only the part that meets the glass edge is displaced. A reversal
    // follows the same pressure curve, including when scroll events coalesce.
    it.pressure = auto
      ? (ease(lift / 56) - ease(lower / (phone ? 16 : 28))) * p
      : 0;
    it.drop =
      it.row / 2 -
      (view.w <= 720 ? 10 * (1 - p) : 0) -
      (view.w <= 720 ? 12 : 15);
    it.grip = calm.checked
      ? 0
      : (1 - ease((p - 0.78) / 0.22)) * (0.62 + 0.38 * ease(p * 4));
    it.activity = calm.checked ? 0 : Math.sin(p * Math.PI);
    if (entry !== it.entry || it.open !== open) {
      it.slot.style.height = slot + "px";
      it.button.setAttribute("aria-expanded", String(open));
      it.pane.inert = !open;
      it.el.toggleAttribute("data-open", open);
    }
    if (it.p !== p || it.lift !== lift || it.entry !== entry) {
      const style = it.el.style;
      style.setProperty("--p", p);
      style.setProperty("--slide", slide + "px");
      style.setProperty("--lift", lift + "px");
      style.setProperty("--fade", 1 - ease(p * 4));
      style.setProperty("--pool", ease(lift / 56) * p);
      style.setProperty("--join", ease((p - 0.8) / 0.2));
      it.pane.style.opacity = 1 - exit;
      it.button.style.opacity = 1 - ease((exit - 0.68) / 0.32);
      it.button.style.pointerEvents = exit === 1 ? "none" : "";
    }
    Object.assign(it, { entry, p, lift, open });
    if (!it.manual && y > it.start + 0.5 && p > 0.28) current = i;
    top += it.row + slot;
  }
  if (y > view.activityTop - view.h * 0.4) current = -1;
  items.forEach((it, i) =>
    it.link.setAttribute("aria-current", String(i === current)),
  );
  document.body.classList.toggle("scrolled", y > 40);
  $("#bar").style.visibility = y >= items[0].land - 10 ? "hidden" : "visible";
  fold.disabled = $("#mobileFold").disabled =
    y < 1 && !items.some((it) => it.entry > 0 || it.manual);
  $("#end").style.visibility = y > items.at(-1).land - 2 ? "visible" : "hidden";
  $("#activity").style.visibility =
    y > items.at(-1).land - 2 ? "visible" : "hidden";
  finale.update(top + view.activityH);
  // A single visible section owns the animation budget, even in Keep open.
  let active = -1,
    most = 0;
  if (!document.hidden && !calm.checked)
    items.forEach((it, i) => {
      // Use the visible slice of the scene even during continuous travel.
      // A small dead band prevents repeated restarts near the threshold.
      if (it.entry < (scenes[i].playing ? 0.58 : 0.65) || it.manual || !it.p)
        return;
      const top = it.y - it.lift + it.row,
        player = scenes[i];
      const visible =
        Math.min(
          view.h - view.rail,
          top + player.bottom,
          top + it.entry * it.size,
        ) - Math.max(view.head + 14 + it.row, top + player.top);
      if (visible > most) {
        most = visible;
        active = i;
      }
    });
  scenes.forEach((player, i) => {
    if (i !== active && (items[i].done || player.playing || calm.checked))
      player.stop(1);
  });
  if (active >= 0 && !scenes[active].playing) scenes[active].play();
  wake();
}
function stop() {
  if (!moving) return;
  cancelAnimationFrame(moving.frame);
  moving = null;
  for (const it of items) delete it.override;
  quiet = performance.now() + 200;
  paint();
}
function travel(target, callback, reset = false) {
  stop();
  const from = scrollY,
    begin = performance.now(),
    duration = calm.checked
      ? 0
      : Math.min(reset ? 1500 : 680, 200 + Math.abs(target - from) * 0.25);
  const old = items.map((it) => it.done);
  moving = {};
  function step(now) {
    const t = duration ? clamp((now - begin) / duration) : 1;
    const y = from + (target - from) * ease(t);
    if (reset)
      items.forEach((it, i) => {
        if (persistent) it.done = old[i] && y >= it.land;
        if (persistent && old[i] && from < it.land) it.override = 1 - ease(t);
      });
    scrollTo(0, y);
    paint();
    if (t < 1) moving.frame = requestAnimationFrame(step);
    else {
      moving = null;
      quiet = performance.now() + 180;
      callback?.();
      paint();
    }
  }
  step(begin);
}
function go(i) {
  stop();
  const it = items[i];
  if (it.manual) {
    it.manual = false;
    route();
  }
  travel(Math.ceil(it.land), () => it.button.focus({ preventScroll: true }));
}
function collapse(i) {
  stop();
  const it = items[i];
  // Anchor a manually closed row at its own landing. Persist the fold
  // across subsequent scrolls until the reader chooses that section again.
  const base = scrollY;
  const start = performance.now(),
    p = it.entry;
  const y = Math.min(base, it.land);
  it.done = false;
  moving = {};
  function step(now) {
    const f = calm.checked ? 1 : clamp((now - start) / 370);
    it.override = p * (1 - ease(f));
    scrollTo(0, base + (y - base) * ease(f));
    paint();
    if (f < 1) moving.frame = requestAnimationFrame(step);
    else {
      delete it.override;
      it.manual = true;
      it.done = false;
      moving = null;
      route();
      paint();
    }
  }
  step(start);
}
function reset(reveal = false) {
  stop();
  closeOptions();
  // Restore the outline even when some rows have been folded independently.
  travel(
    0,
    () => {
      for (const it of items) {
        it.manual = it.done = false;
        delete it.override;
      }
      scenes.forEach((player) => player.stop(calm.checked ? 1 : 0));
      route();
      if (reveal) revealRoots();
      $(".intro").focus({ preventScroll: true });
    },
    true,
  );
}

function mode(keep) {
  if (keep && !persistent) for (const it of items) it.done = it.entry === 1;
  persistent = keep;
  $("#keep").setAttribute("aria-pressed", String(keep));
  $("#auto").setAttribute("aria-pressed", String(!keep));
  paint();
}
$("#keep").onclick = () => mode(true);
$("#auto").onclick = () => mode(false);
fold.onclick = $("#mobileFold").onclick = () => reset();
$("#return").onclick = () => reset(true);
$("#skip").onclick = (event) => {
  event.preventDefault();
  travel(view.contact, () => {
    $("#contact").focus({ preventScroll: true });
    // Recheck once the project slots and focus have settled. Keep the
    // next gesture in charge if the visitor has already started scrolling.
    const landed = scrollY;
    requestAnimationFrame(() => {
      if (moving || Math.abs(scrollY - landed) > 1) return;
      const delta = view.landAtBottom
        ? $("#end").getBoundingClientRect().bottom - view.h
        : $("#end").getBoundingClientRect().top - view.head;
      if (Math.abs(delta) > 1) scrollBy(0, delta);
      paint();
    });
  });
};
vineMirror();
$("#start").onclick = () => go(0);
function closeOptions() {
  options.hidden = true;
  settings.setAttribute("aria-expanded", "false");
}
settings.onclick = () => {
  options.hidden = !options.hidden;
  settings.setAttribute("aria-expanded", String(!options.hidden));
};
addEventListener("click", (e) => {
  if (!e.target.closest("#options,#settings")) closeOptions();
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !options.hidden) {
    closeOptions();
    settings.focus();
  }
});
function motion() {
  snap.disabled = calm.checked;
  items.forEach((it, i) => {
    if (!calm.checked && !it.done) scenes[i].stop(0);
  });
  paint();
}
reduced.onchange = () => {
  calm.checked = reduced.matches;
  motion();
};
calm.onchange = motion;
let meter = false;
$("#stats").onchange = () => {
  if (!meter) {
    try {
      localStorage.setItem("dev-fps-meter", "visible");
    } catch {}
    startFpsMeter();
    meter = true;
  } else
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "F", shiftKey: true, bubbles: true }),
    );
};
addEventListener("keydown", (e) => {
  if (
    meter &&
    e.isTrusted &&
    e.key === "F" &&
    e.shiftKey &&
    !e.target.closest?.("input,textarea")
  )
    $("#stats").checked = !$("#stats").checked;
});
for (const event of ["pointerdown", "wheel", "touchstart", "keydown"])
  addEventListener(event, stop, { passive: true });
addEventListener(
  "scroll",
  () => {
    const t = performance.now(),
      dy = scrollY - lastY;
    speed = dy / Math.max(8, t - lastTime);
    if (Math.abs(speed) > 1.45 || Math.abs(dy) > view.h * 0.14) quiet = t + 210;
    lastTime = t;
    lastY = scrollY;
    paint();
  },
  { passive: true },
);
addEventListener("scrollend", () => {
  if (
    moving ||
    !snap.checked ||
    calm.checked ||
    performance.now() < quiet ||
    speed <= 0
  )
    return;
  const near = items.find(
    (it) =>
      !it.manual && Math.abs(it.land - scrollY) < Math.min(view.h * 0.04, 34),
  );
  if (near && Math.abs(near.land - scrollY) > 1) travel(Math.ceil(near.land));
});
addEventListener("resize", () => {
  cancelAnimationFrame(layoutFrame);
  layoutFrame = requestAnimationFrame(() => {
    const widthUnchanged = view.w === document.documentElement.clientWidth;
    if (
      widthUnchanged &&
      view.w <= 720 &&
      screenGuide.offsetHeight === view.pageH
    ) {
      // Browser chrome moved. Keep the scroll position and the current gesture.
      view.h = document.documentElement.clientHeight;
      fitFinale();
      paint();
      return;
    }
    stop();
    layout(!widthUnchanged || view.w > 720);
  });
});
window.visualViewport?.addEventListener("resize", paint, { passive: true });
window.visualViewport?.addEventListener("scroll", paint, { passive: true });
document.addEventListener("visibilitychange", paint);
try {
  history.scrollRestoration = "manual";
} catch {}
document.body.classList.add("interactive");
layout();
motion();
wake = startFluid($("#vine"), {
  items,
  calm,
  getView: () => view,
  scenes,
  finale,
  stats: devStats,
});
document.fonts.ready.then(() => {
  layout();
  const target = location.hash.slice(1);
  const i = items.findIndex((it) => it.el.dataset.slug === target);
  if (i >= 0) go(i);
  else if (target === "archive" || target === "mirror") {
    revealRoots();
    if (target === "mirror") $("#mirror").click();
  } else if (target === "contact") $("#skip").click();
  else assemble();
});
