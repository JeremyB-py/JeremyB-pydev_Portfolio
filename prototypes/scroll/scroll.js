const $ = (selector) => document.querySelector(selector);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const blocks = $("#blocks");
const items = Array.from(blocks.querySelectorAll("article"), (el, index) => {
  const name = el.dataset.name;
  const id = String(index + 1).padStart(2, "0");
  const link = document.createElement("button");
  link.innerHTML = id + "<span>" + name + "</span>";
  link.setAttribute("aria-label", name);
  $("nav").append(link);
  const button = el.querySelector("button");
  button.onclick = link.onclick = () => go(index);
  return {
    el,
    link,
    button,
    panel: el.querySelector(".reveal"),
    content: el.querySelector(".content"),
    progress: -1,
  };
});
let completed = 0,
  active = -1,
  route = [],
  bottom = 0;
let snapping = !reduced.matches;
let moving = null,
  lastY = 0,
  lastT = 0,
  freeUntil = 0,
  speed = 0;
const snap = $("#snap"),
  fold = $("#fold");
const clamp = (x) => Math.min(1, Math.max(0, x));
const topOf = (el) => el.getBoundingClientRect().top + scrollY;

// The scrollbar always describes the entire open file. Height changes
// happen inside this fixed range, so even End and fast flings have room.
function layout() {
  const old = route;
  const y = scrollY;
  const oldBottom = bottom;
  const held = old.findIndex(({ land }) => y < land);
  const head = $("header").offsetHeight;
  const h = document.documentElement.clientHeight;
  const inset = head + Math.min(40, h * 0.046);
  let top = topOf(blocks) + 1;
  route = items.map(({ button, content }, i) => {
    const size = content.getBoundingClientRect().height;
    const row = button.getBoundingClientRect().height;
    const land = top - inset;
    const start =
      i === 0
        ? 0
        : Math.max(
            0,
            land - Math.min(size, Math.max(h * 0.42, h - inset - row - 40)),
          );
    top += size + row + 1;
    return { start, land, size };
  });
  // Center the final return control while the last open project is still visible.
  const end = $("#end");
  end.style.minHeight = "";
  const space = Math.max(
    end.offsetHeight,
    h + route[route.length - 1].land - top + Math.min(h * 0.29, 240),
  );
  end.style.minHeight = space + "px";
  const total = Math.ceil(top + space);
  document.body.style.height = total + "px";
  bottom = total - h;
  if (old.length && y > 0) {
    const n = held < 0 ? old.length : held;
    const prev = n ? old[n - 1].land : 0;
    const next = n ? route[n - 1].land : 0;
    const ratio = clamp(
      (y - prev) / Math.max(1, (old[n]?.land ?? oldBottom) - prev),
    );
    scrollTo(0, next + ratio * ((route[n]?.land ?? bottom) - next));
  }
  items.forEach((it) => (it.progress = -1));
  freeUntil = performance.now() + 160;
  paint();
}

function paint() {
  const y = Math.max(0, scrollY);
  let current = -1;
  for (let i = 0; i < items.length; i++) {
    const { start, land, size } = route[i];
    const it = items[i];
    const t = clamp((y - start) / Math.max(1, land - start));
    if (y >= land - 0.55) completed = Math.max(completed, i + 1);
    const progress = i < completed ? 1 : Math.max(t, moving?.closing?.[i] ?? 0);
    if (progress !== it.progress) {
      it.progress = progress;
      it.panel.style.height = size * progress + "px";
      it.el.style.setProperty("--progress", progress);
      it.el.toggleAttribute("data-open", progress === 1);
      it.button.setAttribute("aria-expanded", progress === 1);
      it.panel.setAttribute("aria-hidden", progress < 1);
    }
    if (y > start + 0.5) current = i;
  }
  if (active !== current) {
    active = current;
    items.forEach((item, i) =>
      item.link.setAttribute("aria-current", i === active),
    );
  }
  document.body.classList.toggle("scrolled", y > 40 || completed > 0);
  const bar = $("#bar");
  bar.style.opacity = clamp((route[0].land - y - 10) / 48);
  bar.style.visibility = y >= route[0].land - 10 ? "hidden" : "visible";
  fold.disabled = completed === 0 && y < 1;
  $("#end").style.visibility =
    completed === items.length ? "visible" : "hidden";
}

// Only deliberate navigation animates. Wheel, touch, keyboard and scrollbar
// scrolling are native, with no handlers cancelling the user's movement.
function stop() {
  if (!moving) return;
  cancelAnimationFrame(moving.frame);
  moving = null;
  freeUntil = performance.now() + 200;
}
function travel(target, ms, reset = false, onDone) {
  stop();
  const from = scrollY,
    begin = performance.now();
  const job = (moving = {});
  // After rereading, open blocks may be below the current scroll position.
  // Ease them shut too, even when Fold all is pressed at the top.
  const extra = reset
    ? items.map((it, i) =>
        i < completed && route[i].land > from + 1 ? it.progress : 0,
      )
    : null;
  function step(now) {
    const t = ms === 0 || reduced.matches ? 1 : clamp((now - begin) / ms);
    const y = from + (target - from) * (t * t * (3 - 2 * t));
    if (reset) {
      completed = route.filter((item) => y >= item.land).length;
      job.closing = extra.map(
        (value) => value * (1 - clamp(t * 2) ** 2 * (3 - 2 * clamp(t * 2))),
      );
    }
    scrollTo(0, y);
    paint();
    if (t === 1) {
      moving = null;
      freeUntil = performance.now() + 220;
      onDone?.();
    } else job.frame = requestAnimationFrame(step);
  }
  step(begin);
}
function go(i) {
  travel(
    Math.ceil(route[i].land),
    Math.min(620, 200 + Math.abs(route[i].land - scrollY) * 0.17),
    false,
    () => items[i].button.focus({ preventScroll: true }),
  );
}
function reset() {
  travel(0, Math.min(1550, 420 + scrollY * 0.35), true, () =>
    $(".intro").focus({ preventScroll: true }),
  );
}
fold.onclick = $("#return").onclick = reset;
$("#start").onclick = () => go(0);
snap.setAttribute("aria-checked", snapping);
snap.onclick = () => {
  snapping = !snapping;
  snap.setAttribute("aria-checked", snapping);
};
for (const event of ["pointerdown", "wheel", "touchstart", "keydown"])
  addEventListener(event, stop, { passive: true });
addEventListener(
  "scroll",
  () => {
    const now = performance.now();
    const delta = scrollY - lastY;
    speed = delta / Math.max(8, now - lastT);
    if (Math.abs(speed) > 1.45 || Math.abs(delta) > innerHeight * 0.14)
      freeUntil = now + 210;
    lastT = now;
    lastY = scrollY;
    paint();
  },
  { passive: true },
);
// Native proximity snapping can move a partly revealed block. Limit the
// assist to the last few pixels of a slow approach instead.
addEventListener("scrollend", () => {
  if (
    !snapping ||
    reduced.matches ||
    moving ||
    performance.now() < freeUntil ||
    speed <= 0
  )
    return;
  const goal = route.find(
    ({ land }) => Math.abs(land - scrollY) <= Math.min(34, innerHeight * 0.04),
  );
  if (goal && Math.abs(goal.land - scrollY) > 1)
    travel(Math.ceil(goal.land), 115);
});
addEventListener("resize", () => {
  stop();
  layout();
});
// Embedded viewers can deny history access. Layout must also work without it.
try {
  history.scrollRestoration = "manual";
} catch {}
document.body.classList.add("interactive");
layout();
document.fonts?.ready.then(layout);
