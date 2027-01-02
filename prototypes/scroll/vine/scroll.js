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
  // The two visible faces share one real, focusable heading. Only mount
  // the decorative face during the handoff between edges.
  const face = document.createElement("div");
  face.className = "fold-face";
  face.inert = true;
  face.setAttribute("aria-hidden", "true");
  const label = document.createElement("div");
  label.className = "row";
  label.innerHTML = button.innerHTML;
  face.append(label);
  const item = {
    face,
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
const tracker = {
  y: 0,
  p: 0,
  el: $(".calendar-panel"),
  title: $(".activity-title"),
  button: $(".activity-title button"),
  copy: $("#calendar"),
  index: $("#case-studies"),
};
function measureActivity() {
  const { el, title, button, copy, index } = tracker;
  const label = button.firstElementChild;
  tracker.row = parseFloat(getComputedStyle(title).height);
  tracker.left = view.left;
  tracker.width = view.width;
  tracker.slide = Math.max(
    0,
    (button.clientWidth - label.offsetWidth) / 2 - label.offsetLeft,
  );
  tracker.height = copy.getBoundingClientRect().height;
  tracker.offset = el.offsetTop;
  tracker.indexOffset = index.offsetTop;
  tracker.pose = null;
  const origin = index.getBoundingClientRect().top;
  view.studyRows = [];
  for (const icon of index.querySelectorAll("svg")) {
    const rect = icon.getBoundingClientRect();
    const y = rect.top + rect.height / 2 - origin;
    if (Math.abs(y - (view.studyRows.at(-1)?.y ?? -100)) > 2)
      view.studyRows.push({ y, centers: [] });
    view.studyRows.at(-1).centers.push(rect.left + rect.width / 2);
  }
}
function paintActivity(top, edge, reversing) {
  tracker.offstage = !view.activityVisible;
  if (tracker.offstage) {
    tracker.caught = tracker.returning = false;
    if (tracker.pose !== 0) {
      tracker.el.style.setProperty("--shift", "0px");
      tracker.pose = 0;
    }
    tracker.y = tracker.p = 0;
    return;
  }
  const dock = view.inset;
  const heading = top + tracker.offset;
  const enabled = !calm.checked && !persistent;
  const entry = tracker.copy.hidden
    ? 0
    : !enabled
      ? 1
      : ease(
          (edge - tracker.row - heading) /
            Math.max(1, (edge - dock - tracker.row) * 0.65),
        );
  const cut = foldGlass(
    tracker,
    heading,
    dock,
    edge,
    entry,
    enabled && !tracker.copy.hidden,
    reversing,
  );
  if (tracker.lastCut !== cut) {
    tracker.index.style.translate = cut ? "0 " + -cut + "px" : "";
    tracker.lastCut = cut;
  }
  view.indexTop = top + tracker.indexOffset - cut;
}
tracker.button.onclick = () => {
  stop();
  const target = view.activityTop + tracker.offset - view.inset;
  tracker.copy.hidden = tracker.expanded;
  route();
  if (tracker.copy.hidden) {
    scrollTo(0, Math.min(scrollY, target));
    paint();
  } else travel(target);
};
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
      view.nodes.push({
        x,
        y,
        el,
        icon: el.querySelector("svg"),
        dx: 0,
        dy: 0,
      });
    }
  }
  if (phone) {
    const row = items[0].button.offsetHeight;
    const available = pageH - inset - row - rail - 8;
    const css = $("#blocks").style;
    css.setProperty("--panel", available + "px");
    const heights = items.map(
      (it) =>
        it.pane.querySelector(".story").offsetHeight +
        it.pane.querySelector(".facts").offsetHeight,
    );
    items.forEach((it, i) =>
      it.pane.style.setProperty("--copy", heights[i] + "px"),
    );
  }
  for (const it of items) {
    it.lift = null;
    // Leave the navigation strip outside the glass, including at landings.
    it.paneH = it.pane.getBoundingClientRect().height;
    it.size = it.paneH + 14 + rail;
    // Keep fractional svh heights. Rounding each row separately shifts
    // the calendar and its vine by several pixels on a short screen.
    it.row = parseFloat(getComputedStyle(it.button).height);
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
  measureActivity();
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
  // A phone resize changes the height of all six project slots. Keep an
  // already landed contact card in view without snapping a partial bloom.
  // The browser may already have clamped scrollY to the new bottom.
  const page = document.documentElement;
  const atContact =
    view.landAtBottom &&
    Math.abs(
      y - Math.min(view.contact, page.scrollHeight - page.clientHeight),
    ) <= 2;
  const current = items.findLast((it) => it.land <= y);
  const fraction = current
    ? (y - current.land) / (current.row + (current.manual ? 0 : current.size))
    : y / (items[0].land || 1);
  measure();
  route();
  if (atContact) scrollTo(0, view.contact);
  else if (preserve && y > 0)
    scrollTo(
      0,
      current
        ? current.land +
            fraction * (current.row + (current.manual ? 0 : current.size))
        : fraction * items[0].land,
    );
  paint();
}
// Size the cards with svh, but follow the actual fixed rail as the
// toolbar moves. Read its position only once, before writing any heights.
const rail = $("nav");
function lowerEdge(row, viewport = window.visualViewport) {
  if (view.w > 720) return view.h - 20;
  const visibleBottom = viewport
    ? viewport.offsetTop + viewport.height
    : view.h;
  return (
    Math.min(rail.getBoundingClientRect().top, visibleBottom - view.rail) -
    6 -
    row
  );
}
let lastPaintY = 0;
function paint() {
  const y = Math.max(0, scrollY);
  // Read the viewport before changing any panel heights. Reading it between
  // rows forces mobile browsers to lay out the page again during the fold.
  const phone = view.w <= 720;
  const edge = lowerEdge(0);
  const priorY = lastPaintY;
  const reversing = y < priorY;
  lastPaintY = y;
  const visibleHeight = Math.max(view.h, window.visualViewport?.height ?? 0);
  let top = view.top - y,
    current = -1;
  for (const [i, it] of items.entries()) {
    const linear = clamp((y - it.start) / Math.max(1, it.land - it.start));
    const progress = phone ? ease(linear) : linear;
    const auto = !persistent && !calm.checked && !it.manual;
    const previous = items[i - 1];
    // The vine can already be wrapped before the exact landing. A
    // reversal here must keep its lower edge, even after a short swipe.
    const caught = auto && reversing && it.wrap >= 0.95 && it.override == null;
    if (caught && !it.done) it.caughtAt = priorY;
    if (y >= it.land - 0.55 || y <= (previous?.land ?? 0)) it.caughtAt = null;
    if (!it.manual && (y >= it.land - 0.55 || caught)) it.done = true;
    // The lower contact line sits just above the fixed navigation.
    const band = Math.min(12, it.row * 0.18);
    const bottom = edge - it.row;
    const returning =
      auto &&
      it.done &&
      !it.manual &&
      it.override == null &&
      y < it.land - 0.55 &&
      y > (previous?.land ?? 0);

    const span = Math.max(1, Math.min(it.paneH, bottom - view.inset - 5));
    if (auto && y <= (previous?.land ?? 0)) it.done = false;

    // Use the same edge travel for both directions. At the first project
    // the intro is shorter, so its fold finishes at the top of the page.
    const ceiling = view.head + 14;
    const slack = view.inset - ceiling;
    const run = returning
      ? Math.max(1, Math.min(it.size, it.land - (previous?.land ?? 0) - slack))
      : it.size;
    const distance = auto
      ? contact(returning ? it.land - y - slack : ceiling - top, band)
      : 0;
    const exit = ease((distance / run - 0.79) / 0.21);
    // Fold the heading into the lower rim over one row of travel. A
    // reversal just short of the landing starts at the actual turn point.
    const travel =
      it.caughtAt == null ? distance : Math.min(distance, it.caughtAt - y);
    // The intro has no preceding project to replace this one. Gather
    // its glass back into the list and leave the first button operable.
    const intro = returning && !previous;
    const gather = intro ? ease((distance / run - 0.63) / 0.37) : 0;
    const transfer = returning ? ease(travel / it.row) * (1 - gather) : 0;
    const reverse = transfer >= 0.5;
    const release = ease((exit - 0.68) / 0.32);
    // Hold the same visible depth of glass on either edge. Keep the next
    // row below the rail while clipping only the returning pane.
    // A short landscape viewport can only show part of a tall pane.
    // Compress its stroke proportionally so it never runs out halfway.
    const depth = span * clamp(1 - distance / it.paneH);
    const push =
      returning && previous
        ? Math.max(0, top + depth + 5 - bottom) * transfer
        : 0;
    const room = Math.max(0, bottom - top + push - 5);
    const entry =
      it.override ??
      (it.manual
        ? 0
        : returning
          ? clamp(room / span) * (1 - gather)
          : it.done && (persistent || y >= it.land - 0.55)
            ? 1
            : progress);
    const p = calm.checked
      ? Number(entry >= 1)
      : (returning ? 1 : ease(entry * 1.08)) * (1 - exit);
    const open = (entry === 1 || returning) && exit < 1;
    const slide = (view.width / 2 - it.center) * p;
    const slot = intro
      ? Math.min(it.size, room + 12 + view.rail) * (1 - gather)
      : returning
        ? it.size
        : entry * it.size;
    const lift = returning ? 0 : Math.min(slot, distance);

    const folding =
      returning || (auto && phone && y < it.land && it.override == null);
    const rise = (it.row - 5) * transfer;
    const cut = folding ? Math.max(0, slot - room - 12) : 0;
    const height = Math.max(0, Math.min(it.paneH, slot - cut - 12));
    it.y = top + lift - push;
    // When the address bar hides, the fixed rail can sit below the
    // measured glass. Follow the actual rim until it reaches the rail.
    const rim = top - push + it.row + height + 5;
    it.wrapY =
      returning && previous
        ? Math.min(rim, edge + Math.max(0, distance - run))
        : rim;
    it.wrap = auto
      ? ease((p - 0.62) / 0.38) * ease((it.wrapY - it.y - it.row) / 64)
      : 0;
    it.pressure = (returning ? -1 : 1) * ease(distance / 56) * p;
    it.hook = view.left + it.center + slide;
    it.reverse = reverse;
    it.paneTop = top + it.row - rise - push;
    const lower = it.wrapY - it.row - top;
    const upper = lift - push;
    const heading = reverse ? lower : upper;
    if (
      it.heading !== heading ||
      it.transfer !== transfer ||
      it.cut !== cut ||
      it.pushUp !== push
    ) {
      const style = it.el.style;
      turnHeading(it, upper, lower, transfer);
      style.setProperty("--rise", rise + push + "px");
      style.setProperty("--cut", cut + "px");
      Object.assign(it, { cut, pushUp: push });
    }
    // Release the previous pane behind the fading title. Its border
    // must move with its clip, including when the artwork exceeds 100vh.
    const clip = push * (1 - ease((distance / run - 0.8) / 0.2));
    if (previous && clip > 0 && previous.wrapY > top - clip - 5) {
      previous.wrapY = top - clip - 5;
      previous.wrap *= ease((previous.wrapY - previous.y - previous.row) / 64);
    }
    if (previous && previous.push !== clip) {
      previous.push = clip;
      previous.el.style.setProperty("--push", clip + "px");
    }
    it.drop =
      it.row / 2 -
      (view.w <= 720 ? 10 * (1 - p) : 0) -
      (view.w <= 720 ? 12 : 15);
    it.grip = calm.checked
      ? 0
      : (1 - ease((p - 0.78) / 0.22)) * (0.62 + 0.38 * ease(p * 4));
    it.activity = calm.checked ? 0 : Math.sin(p * Math.PI);
    if (slot !== it.slotHeight || it.lift === null)
      it.slot.style.height = slot + "px";
    if (it.open !== open) {
      it.button.setAttribute("aria-expanded", String(open));
      it.pane.inert = !open;
      it.el.toggleAttribute("data-open", open);
    }
    if (
      it.p !== p ||
      it.lift !== lift ||
      it.entry !== entry ||
      it.distance !== distance
    ) {
      const style = it.el.style;
      style.setProperty("--p", p);
      style.setProperty("--slide", slide + "px");
      style.setProperty("--lift", lift + "px");
      style.setProperty("--fade", 1 - ease(p * 4));
      style.setProperty("--pool", Math.abs(it.pressure));
      style.setProperty("--join", ease((p - 0.8) / 0.2));
      it.pane.style.opacity = 1 - exit;
      it.button.style.opacity = intro ? 1 : 1 - release;
      it.button.style.pointerEvents = exit === 1 ? "none" : "";
    }
    Object.assign(it, { entry, p, lift, open, distance, slotHeight: slot });
    if (!it.manual && y > it.start + 0.5 && p > 0.28) current = i;
    top += it.row + slot;
  }
  if (y > view.activityTop - view.h * 0.4) current = -1;
  items.forEach((it, i) => {
    const state = String(i === current);
    if (it.link.getAttribute("aria-current") !== state)
      it.link.setAttribute("aria-current", state);
  });
  document.body.classList.toggle("scrolled", y > 40);
  $("#bar").style.visibility = y >= items[0].land - 10 ? "hidden" : "visible";
  fold.disabled = $("#mobileFold").disabled =
    y < 1 && !items.some((it) => it.entry > 0 || it.manual);
  view.activityVisible = y > items.at(-1).land - 2;
  $("#end").style.visibility = $("#activity").style.visibility =
    view.activityVisible ? "visible" : "hidden";
  paintActivity(top, edge, reversing);
  finale.update(top + view.activityH, y, visibleHeight);
  // A single visible section owns the animation budget, even in Keep open.
  let active = -1,
    most = 0;
  if (!document.hidden && !calm.checked)
    items.forEach((it, i) => {
      // Use the visible slice of the scene even during continuous travel.
      // A small dead band prevents repeated restarts near the threshold.
      if (it.entry < (scenes[i].playing ? 0.58 : 0.65) || it.manual || !it.p)
        return;
      const top = it.paneTop,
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
      tracker.copy.hidden = false;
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
    // travel() and collapse() paint their own animation frames. Their
    // scrollTo events still count for velocity, but need no second paint.
    if (!moving) paint();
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
  items: [...items, tracker],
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
