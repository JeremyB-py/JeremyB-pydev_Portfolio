// Sample the actual revealed header, buttons and text at their measured
// positions. One copy of the liquid supplies every level of the tunnel.
function mirrorPage(ctx, w, h) {
  const palette = getComputedStyle(document.documentElement);
  const color = (name) => palette.getPropertyValue("--" + name).trim();
  const paper = ctx.createLinearGradient(0, 0, w, h);
  paper.addColorStop(0, color("slate"));
  paper.addColorStop(1, color("edge-sky"));
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  // Keep the same two pools of color as the fixed page backdrop.
  for (const [x, y, r, key] of [
    [0.17, 0.74, 0.69, "tide"],
    [0.65, 0.08, 0.72, "sky"],
  ]) {
    ctx.save();
    ctx.scale(w, h);
    const pool = ctx.createRadialGradient(x, y, 0.04, x, y, r);
    pool.addColorStop(0, color(key));
    pool.addColorStop(1, color(key) + "00");
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
  }
  wake.snapshot(ctx);
  function glass(el, fill, r = 0) {
    const b = el.getBoundingClientRect();
    ctx.beginPath();
    ctx.roundRect(b.left, b.top, b.width, b.height, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = color("rim");
    ctx.stroke();
  }
  function text(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node; (node = walker.nextNode());) {
      const style = getComputedStyle(node.parentElement);
      ctx.font =
        style.fontStyle +
        " " +
        style.fontWeight +
        " " +
        style.fontSize +
        " " +
        style.fontFamily;
      ctx.letterSpacing =
        style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      ctx.fillStyle = style.color;
      ctx.textBaseline = "middle";
      // Single words can wrap independently in the About paragraph.
      for (const match of node.data.matchAll(/\S+/g)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const b = range.getBoundingClientRect();
        if (b.width && b.top < h)
          ctx.fillText(match[0], b.left, b.top + b.height * 0.51, b.width + 1);
      }
    }
  }
  glass($("header"), color("bar"));
  text($("header .identity"));
  text($("#hint"));
  text($("h1"));
  text($(".about"));
  text($("#bar"));
  for (const it of items) {
    const row = it.button,
      b = row.getBoundingClientRect();
    if (b.top > h) break;
    const grad = ctx.createLinearGradient(b.left, b.top, b.right, b.bottom);
    grad.addColorStop(0, color("glass-a"));
    grad.addColorStop(0.66, color("glass-b"));
    grad.addColorStop(1, color("glass-c"));
    glass(row, grad, 14);
    text(row);
    const p = row.querySelector(".plus").getBoundingClientRect();
    const x = p.left + p.width / 2,
      y = p.top + p.height / 2;
    ctx.fillStyle = "#14201f";
    ctx.beginPath();
    ctx.arc(x, y, Math.min(14, p.width / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color("ink");
    ctx.fillRect(x - 5, y - 1, 10, 2);
    ctx.fillRect(x - 1, y - 5, 2, 10);
  }
  for (const icon of document.querySelectorAll(
    "#roots svg,header .identity svg",
  )) {
    const box = icon.getBoundingClientRect();
    ctx.save();
    ctx.translate(box.x, box.y);
    ctx.scale(
      box.width / icon.viewBox.baseVal.width,
      box.height / icon.viewBox.baseVal.height,
    );
    ctx.strokeStyle = ctx.fillStyle = icon.closest("header")
      ? color("ink")
      : "#10332c";
    ctx.lineWidth = 1.7;
    for (const item of icon.children) {
      const path = new Path2D(item.getAttribute("d") || "");
      if (item.tagName === "circle")
        path.arc(
          +item.getAttribute("cx"),
          +item.getAttribute("cy"),
          +item.getAttribute("r"),
          0,
          Math.PI * 2,
        );
      if (icon.closest("header")) ctx.fill(path);
      else ctx.stroke(path);
    }
    ctx.restore();
  }
}

function vineMirror() {
  const dialog = $("#reflection"),
    canvas = dialog.querySelector("canvas"),
    pause = $("#pause-mirror"),
    ctx = canvas.getContext("2d", { alpha: false }),
    source = document.createElement("canvas");
  let chain, w, h, density, frame, previous, elapsed, paused;
  let aimX = 0,
    aimY = 0,
    x = 0,
    y = 0;
  function measure() {
    w = dialog.clientWidth;
    h = dialog.clientHeight;
    density = Math.min(devicePixelRatio, 1.45, Math.sqrt(1550000 / (w * h)));
    canvas.width = source.width = Math.round(w * density);
    canvas.height = source.height = Math.round(h * density);
    const picture = source.getContext("2d");
    picture.scale(density, density);
    mirrorPage(picture, w, h);
    chain = new MipChain();
    chain.reset(source);
  }
  function draw() {
    const box = { x: 0, y: 0, w, h },
      eye = { x: w * (0.5 + x * 0.19), y: h * (0.46 + y * 0.17) };
    const phase = (elapsed / 9500) % 1;
    const paths = neonPaths(
      "page",
      box,
      Math.min(w, h) * 0.054,
      elapsed * 0.001,
    );
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.fillStyle = "#041818";
    ctx.fillRect(0, 0, w, h);
    for (let depth = -phase; depth < 15; depth++) {
      const f = 0.62 ** depth,
        b = scaleBox(box, eye, f);
      if (Math.min(b.w, b.h) < 6) break;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(f, f);
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, Math.min(w, h) * 0.054);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#041e1c";
      ctx.fillRect(0, 0, w, h);
      // The outgoing layer dissolves as the next one fills the viewport.
      ctx.globalAlpha =
        (0.89 * Math.exp(-0.19 * Math.max(0, depth)) + 0.1) *
        (1 - ease(-depth));
      ctx.drawImage(chain.pick(b.w * density), 0, 0, w, h);
      ctx.restore();
      ctx.strokeStyle = "#052522";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = "#adffdf";
      ctx.lineWidth = 2;
      ctx.stroke();
      if (f > 0.19) {
        ctx.globalAlpha = Math.min(1, (f - 0.19) * 5);
        for (const [i, p] of paths.entries()) {
          ctx.strokeStyle = "#052a26";
          ctx.lineWidth = 5.4;
          ctx.stroke(p);
          ctx.strokeStyle = ["#a7ffdb", "#18c999", "#68edcc"][i];
          ctx.lineWidth = 1.65;
          ctx.stroke(p);
        }
      }
      ctx.restore();
    }
  }
  function tick(now) {
    const dt = Math.min(55, now - previous);
    previous = now;
    elapsed += dt;
    const follow = 1 - Math.exp(-dt / 200);
    x += (aimX - x) * follow;
    y += (aimY - y) * follow;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!dialog.open || document.hidden) return;
    measure();
    previous = performance.now();
    draw();
    if (!paused) frame = requestAnimationFrame(tick);
  }
  function play(value) {
    paused = !value;
    pause.textContent = paused ? "Play" : "Pause";
    refresh();
  }
  $("#mirror").onclick = () => {
    elapsed = aimX = aimY = x = y = 0;
    dialog.showModal();
    play(!calm.checked);
  };
  canvas.onpointermove = (e) => {
    aimX = clamp(e.clientX / w) * 2 - 1;
    aimY = clamp(e.clientY / h) * 2 - 1;
  };
  canvas.onpointerdown = canvas.onpointermove;
  canvas.onpointerleave = canvas.onpointercancel = () => {
    aimX = aimY = 0;
  };
  pause.onclick = () => play(paused);
  $("#mirror-close").onclick = () => dialog.close();
  dialog.onclose = () => {
    cancelAnimationFrame(frame);
    chain = null;
    canvas.width = source.width = 1;
    paint();
  };
  addEventListener("resize", refresh);
  document.addEventListener("visibilitychange", refresh);
}
