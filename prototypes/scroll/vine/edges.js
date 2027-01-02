// Smooth the first few pixels of contact with either viewport edge.
function contact(gap, band) {
  return gap >= band ? gap : Math.max(0, gap + band) ** 2 / (4 * band);
}

// Keep one real, focusable button during the handoff. The second face only
// exists for the fraction of a row where both edges are visible.
function turnHeading(it, upper, lower, transfer) {
  const reverse = transfer >= 0.5;
  const heading = reverse ? lower : upper;
  const turn = reverse ? transfer : 1 - transfer;
  const style = it.el.style;
  style.setProperty("--heading", heading + "px");
  style.setProperty("--turn", turn);
  if (turn < 1) {
    if (!it.face) {
      it.face = it.title.cloneNode(true);
      it.face.classList.add("edge-face");
      it.face.inert = true;
      it.face.setAttribute("aria-hidden", "true");
      it.face
        .querySelectorAll("[id]")
        .forEach((el) => el.removeAttribute("id"));
      it.face.querySelector("button").setAttribute("aria-expanded", "true");
    }
    if (!it.face.isConnected) it.el.append(it.face);
    it.face.style.transform = `translateY(${reverse ? upper : lower}px) scaleY(${1 - turn})`;
  } else it.face?.remove();
  it.el.toggleAttribute("data-reverse", reverse);
  Object.assign(it, { reverse, heading, transfer });
}

// Article sections and the calendar have natural, variable heights. Preserve
// the document's scroll range while progressively revealing the glass.
function foldGlass(it, top, dock, edge, entry, auto, reversing) {
  const { height, row, button, copy } = it;
  const band = Math.min(12, row * 0.18);
  const lift = auto ? Math.min(height, contact(dock - top, band)) : 0;
  // A long chapter keeps scrolling normally until its top is in view.
  const start = Math.max(dock, edge - height - row);
  if (!auto || !entry || top + row >= edge) it.caught = false;
  // Browser scroll targets are quantized even when the title is subpixel.
  else if (entry === 1 && top <= start + 1) it.caught = true;
  if (!it.caught || top <= start) it.returning = false;
  else if (reversing) it.returning = true;
  const distance = it.returning ? contact(top - start, band) : lift;
  const transfer = it.returning ? ease(distance / row) : 0;
  const room = Math.max(0, edge - top - row);
  const excess = Math.max(0, height - (edge - dock));
  const reveal = entry * (height - excess) + excess * entry ** 5;
  const shown = it.returning ? Math.min(height, room) : reveal;
  const exit = auto
    ? ease(1 - (height - lift) / Math.min(110, height || 1))
    : 0;
  const p = entry * (1 - exit);
  const expanded = entry > 0 && exit < 1;
  const lower = shown;
  if (
    it.heading !== (transfer >= 0.5 ? lower : lift) ||
    it.transfer !== transfer
  ) {
    turnHeading(it, lift, lower, transfer);
    copy.style.translate = transfer ? "0 " + -row * transfer + "px" : "";
  }
  if (it.expanded !== expanded) {
    it.expanded = expanded;
    button.setAttribute("aria-expanded", String(expanded));
    copy.inert = !expanded;
  }
  if (it.pose !== p) {
    it.pose = p;
    it.el.style.setProperty("--p", p);
    it.el.style.setProperty("--shift", it.slide * p + "px");
  }
  const cut = Math.max(0, height - shown);
  if (it.cut !== cut || it.lift !== lift) {
    copy.style.clipPath =
      cut || lift ? `inset(${lift}px 0 ${cut}px 0 round 12px)` : "";
    it.cut = cut;
  }
  it.p = p;
  it.y = top + lift - 7;
  it.lift = lift;
  it.distance = distance;
  it.wrapY = top + row + shown + 4;
  // During a reverse fold, release the branch with the last visible
  // glass, even when the original entry animation was much shorter.
  const depth = shown - lift;
  const rim = it.returning ? ease(depth / Math.min(110, height || 1)) : p;
  it.wrap = auto ? ease((rim - 0.62) / 0.38) * ease(depth / 64) : 0;
  it.pressure = (it.returning ? -1 : 1) * ease(distance / 56) * rim;
  it.activity = auto ? Math.sin(Math.PI * p) : 0;
  it.hook = it.left + it.width * (0.22 + p * 0.29);
  it.grip = 0;
  return cut;
}
