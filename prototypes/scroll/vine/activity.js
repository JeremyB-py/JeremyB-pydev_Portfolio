// Render a static, count-only snapshot. No API requests or tokens in the browser.
function calendar({ start, days }) {
  const grid = $("#weeks"),
    ms = 86400000,
    first = Date.parse(start + "T00:00:00Z");
  const day = (i) => new Date(first + i * ms);
  const fmt = (
    i,
    style = { month: "short", day: "numeric", year: "numeric" },
  ) => day(i).toLocaleDateString("en-US", { timeZone: "UTC", ...style });
  const count = (n) => n.toLocaleString("en-US");
  const sums = days.reduce(([a, b], [g, l]) => [a + g, b + l], [0, 0]);
  $("#period").textContent = fmt(0) + " – " + fmt(days.length - 1);
  $("#gh-count").textContent = count(sums[0]);
  $("#gl-count").textContent = count(sums[1]);
  $("#total").textContent = count(sums[0] + sums[1]);
  const off = day(0).getUTCDay();
  const split = matchMedia("(max-width: 800px)");
  const back = $("#day-back"),
    next = $("#day-next"),
    output = $("#day-detail");
  let selected = days.findLastIndex(([g, l]) => g + l > 0);
  if (selected < 0) selected = days.length - 1;
  const buttons = days.map(([g, l], i) => {
    const el = document.createElement("button");
    el.type = "button";
    el.dataset.level =
      g + l === 0 ? 0 : g + l <= 3 ? 1 : g + l <= 10 ? 2 : g + l <= 30 ? 3 : 4;
    el.setAttribute(
      "aria-label",
      fmt(i) + ", " + (g + l) + " combined, GitHub " + g + ", GitLab " + l,
    );
    el.tabIndex = -1;
    // Moving the entire calendar past a stationary cursor during a fold
    // must not change the day the visitor selected.
    el.onpointermove = (e) => {
      if (e.pointerType === "mouse" && i !== selected) select(i);
    };
    el.onfocus = el.onclick = () => select(i);
    el.onkeydown = (e) => {
      const offset = {
        ArrowUp: -1,
        ArrowDown: 1,
        ArrowLeft: -7,
        ArrowRight: 7,
        Home: -i,
        End: days.length - 1 - i,
      }[e.key];
      if (offset === undefined) return;
      e.preventDefault();
      buttons[i + offset]?.focus({ preventScroll: true });
    };
    return el;
  });
  function select(i) {
    if (!buttons[i]) return;
    buttons[selected].removeAttribute("aria-pressed");
    buttons[selected].tabIndex = -1;
    selected = i;
    const [g, l] = days[i];
    buttons[i].tabIndex = 0;
    buttons[i].setAttribute("aria-pressed", "true");
    back.disabled = i === 0;
    next.disabled = i === days.length - 1;
    output.innerHTML =
      "<strong>" +
      fmt(i) +
      " · " +
      (g + l) +
      " total</strong><span>GitHub " +
      g +
      " &nbsp; GitLab " +
      l +
      "</span>";
  }
  function layout() {
    const columns = Math.ceil((days.length + off) / 7);
    const width = split.matches ? Math.ceil(columns / 2) : columns;
    grid.replaceChildren();
    let block, last;
    buttons.forEach((button, i) => {
      const col = Math.floor((i + off) / 7) % width;
      if (i === 0 || (!col && day(i).getUTCDay() === 0)) {
        block = document.createElement("div");
        block.className = "weeks";
        block.style.setProperty("--cols", width);
        grid.append(block);
        last = -5;
      }
      if (day(i).getUTCDate() === 1 && col + 2 < width && col - last >= 3) {
        const label = document.createElement("span");
        label.style.gridArea = "1 / " + (col + 1);
        label.textContent = fmt(i, { month: "short" });
        block.append(label);
        last = col;
      }
      button.style.gridArea = day(i).getUTCDay() + 2 + " / " + (col + 1);
      block.append(button);
    });
    select(selected);
  }
  back.onclick = () => select(selected - 1);
  next.onclick = () => select(selected + 1);
  split.addEventListener("change", layout);
  layout();
}
