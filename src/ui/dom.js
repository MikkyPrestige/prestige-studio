// Small DOM helpers shared by the dialogs. Text is always set with textContent.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return el;
}

export const btn = (label, onclick, cls = "secondary small", extra = {}) =>
  h("button", { type: "button", class: `btn ${cls}`, onclick, text: label, ...extra });

export function makeDialog(title, ...body) {
  const dlg = h("dialog", { class: "sheet-dialog" });
  const head = h("div", { class: "dialog-head" }, h("h2", { text: title }), btn("Close", () => dlg.close(), "secondary small"));
  dlg.append(head, ...body);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); }); // backdrop
  document.body.append(dlg);
  return dlg;
}

