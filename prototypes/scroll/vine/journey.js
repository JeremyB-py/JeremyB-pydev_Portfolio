// The end of the scroll route, rather than a second animation clock, drives
// the petals. The vine renderer reads this position in viewport coordinates.
function createFinale() {
  const fallback = $("#flower"),
    section = $("#end"),
    card = $("#contact"),
    track = $("#vine-track"),
    surface = $("#vine");
  const position = { x: 0, y: 0, r: 0, amount: 0, progress: 0 };
  let flower,
    boxY,
    travel,
    painted = false;
  function measure() {
    fallback.style.transform = "";
    const rect = fallback.getBoundingClientRect(),
      heart = $("#contact").getBoundingClientRect();
    const tail = Math.max(section.offsetHeight, view.h - view.head);
    section.style.minHeight = tail + "px";
    boxY =
      fallback.getBoundingClientRect().top -
      section.getBoundingClientRect().top +
      rect.height / 2;
    position.x = heart.left + heart.width / 2;
    position.r = Math.min(
      rect.height * 0.431,
      rect.width * (view.w <= 720 ? 0.534 : 0.427),
    );
    travel = Math.max(125, view.pageH - view.head - boxY + position.r * 0.23);
    painted = false;
    return tail;
  }
  // Fixed canvases and scrolling content can move independently when a
  // mobile browser hides its controls or focuses the shortcut destination.
  function align() {
    const heart = card.getBoundingClientRect();
    const rect = surface.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    position.x =
      ((heart.left + heart.width / 2 - rect.left) * view.w) / rect.width;
    position.y =
      ((heart.top + heart.height / 2 - rect.top) * view.fluidH) / rect.height;
  }
  function update(top) {
    position.y = top + boxY;
    // Mobile controls can uncover the bottom before the layout viewport
    // catches up. Use the nearer edge for animation only, never to move focus.
    const visible = Math.max(view.h, window.visualViewport?.height ?? 0);
    const landing = Math.min(view.contact, view.total - visible);
    const distance = Math.max(0, landing - scrollY - 2);
    position.progress = calm.checked
      ? Number(distance < travel)
      : clamp(1 - distance / travel);
    position.amount = ease(position.progress);
    // During the bloom, keep the canvas on the document's scrolling layer.
    // Mobile Firefox may composite fixed elements against a different origin
    // when a programmatic jump retracts the browser toolbar.
    track.classList.toggle("anchored", position.progress > 0);
    if (position.progress) {
      surface.style.transform = "translateY(" + scrollY + "px)";
    } else if (surface.style.transform) {
      surface.style.transform = "";
    }
    if (!document.body.classList.contains("live")) drawFallback();
  }
  // Without WebGL rasterize the original illustration once per layout.
  function picture() {
    return (flower ??= passionflower());
  }
  function drawFallback() {
    if (position.amount && !painted) {
      const dpr = Math.min(devicePixelRatio, 1.4);
      fallback.width = fallback.clientWidth * dpr;
      fallback.height = fallback.clientHeight * dpr;
      const ctx = fallback.getContext("2d");
      ctx.scale(dpr, dpr);
      picture()(
        ctx,
        fallback.clientWidth / 2,
        fallback.clientHeight / 2,
        position.r,
        1,
        0,
      );
      painted = true;
    }
    fallback.style.transform = "scale(" + position.amount + ")";
  }
  return { measure, update, align, position, drawFallback };
}

// Trace the headline from the real glyph positions so the final frame can
// hand off to selectable text, using the same font metrics at any width.
function assemble() {
  if (calm.checked || scrollY > 0 || document.hidden) return;
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  canvas.id = "assembly";
  canvas.setAttribute("aria-hidden", "true");
  const ratio = Math.min(devicePixelRatio, 2);
  canvas.width = view.w * ratio;
  canvas.height = view.h * ratio;
  canvas.style.width = view.w + "px";
  canvas.style.height = view.h + "px";
  c.scale(ratio, ratio);
  c.textBaseline = "middle";
  const glyphs = [],
    sources = [$("h1"), ...items.map((item) => item.call)];
  const range = document.createRange();
  sources.forEach((el, k) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode,
        css = getComputedStyle(node.parentElement);
      for (let j = 0; j < node.length; j++) {
        if (node.data[j] === " ") continue;
        range.setStart(node, j);
        range.setEnd(node, j + 1);
        const r = range.getBoundingClientRect();
        if (r.top >= view.h) continue;
        glyphs.push({
          ch: node.data[j],
          x: r.left,
          y: r.top + r.height * 0.5,
          color: css.color,
          font:
            css.fontStyle +
            " " +
            css.fontWeight +
            " " +
            css.fontSize +
            " " +
            css.fontFamily,
          delay: 0.04 * k + (0.16 * r.left) / view.w,
        });
      }
    }
    el.style.opacity = 0;
  });
  document.body.append(canvas);
  const start = performance.now();
  function tick(now) {
    const t = (now - start) / 1190;
    if (
      t >= 1 ||
      scrollY ||
      moving ||
      calm.checked ||
      view.w !== canvas.clientWidth
    ) {
      for (const el of sources) el.style.opacity = "";
      canvas.remove();
      return;
    }
    c.clearRect(0, 0, view.w, view.h);
    glyphs.forEach(({ ch, x, y, color, font, delay }, i) => {
      const p = ease((t - delay) / 0.52);
      c.globalAlpha = (0.35 + 0.65 * p) * (1 - ease((t - 0.89) / 0.11));
      c.font = p > 0.52 ? font : "500 14px Plex, monospace";
      c.fillStyle = color;
      const u = 1 - p;
      c.fillText(
        ch,
        x + u * (view.left + 14 * (i % 18) - x),
        y + u * (view.head + 22 + 19 * Math.floor(i / 18) - y),
      );
    });
    if (t > 0.89)
      for (const el of sources) el.style.opacity = ease((t - 0.89) / 0.11);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function revealRoots() {
  const roots = $("#roots");
  if (!roots.hidden) return;
  roots.hidden = false;
  roots.revealedAt = performance.now();
  layout(false);
  if (!calm.checked)
    [...roots.children].forEach((el, i) =>
      el.querySelector("svg").animate(
        [
          { opacity: 0, transform: "scale(.55)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 500, delay: 85 * i, easing: "ease-out", fill: "backwards" },
      ),
    );
}
