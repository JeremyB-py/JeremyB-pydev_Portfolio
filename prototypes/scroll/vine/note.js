// Both entry points compose locally. Only the visitor's mail app sends mail.
(() => {
  const dialog = document.querySelector("#note");
  const trigger = document.querySelector(".compose");
  if (!dialog?.showModal || !trigger) return;
  const form = dialog.querySelector("form");
  const status = dialog.querySelector("output");
  const fallback = dialog.querySelector(".manual-copy");
  const address = dialog.querySelector("a").href;
  trigger.hidden = false;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    const from = trigger.getBoundingClientRect();
    dialog.showModal();
    if (typeof dialog.animate !== "function" || calm.checked) return;
    const box = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - box.left - box.width / 2;
    const y = from.top + from.height / 2 - box.top - box.height / 2;
    const seed = `translate(${x}px,${y}px) scale(0.26)`;
    const lift = dialog.animate(
      [
        { transform: seed, opacity: 0 },
        { transform: "translateY(28px) scale(.9)", opacity: 1, offset: 0.68 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 610, easing: "cubic-bezier(.25,.54,.25,1)" },
    );
    dialog.addEventListener("close", () => lift.cancel(), { once: true });
    dialog.dispatchEvent(new Event("noteopen"));
  });
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  function draft() {
    const { topic, project, message } = form.elements;
    const reference = project.value.trim();
    return {
      subject: topic.value + (reference ? " — " + reference : ""),
      body: message.value.trim(),
    };
  }
  form.oninput = () => {
    status.textContent = "";
    fallback.hidden = true;
    form.elements.message.setCustomValidity("");
  };
  function valid() {
    form.elements.message.setCustomValidity(
      draft().body ? "" : "Write a message first.",
    );
    return form.reportValidity();
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!valid()) return;
    const { subject, body } = draft();
    location.href =
      address +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body.replaceAll("\n", "\r\n"));
  };
  dialog.querySelector(".copy-note").onclick = async () => {
    if (!valid()) return;
    const { subject, body } = draft();
    const text = subject + "\n\n" + body;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Note copied.";
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
      status.textContent = "Copy the selected text below.";
    }
  };
})();
