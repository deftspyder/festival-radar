// How loud an effect is in this mix: a small slider that shows only while it is used (Research, on the PC and the phone).
//   TcLevel.open({ name, value, x, y, onlevel })   at a point of the window; value and onlevel(value) in percent of the usual level
//   TcLevel.hold(box, selector, fn)                 press and hold (or right-click) a button in box: fn(button)
//   TcLevel.close()                                 a tap anywhere else and Escape do this too
(function (root) {
  const MIN = 10, MAX = 200, STEP = 5, HOLD_MS = 450;
  let panel = null, timer = 0, shut = -1e9, swallow = false;
  function close() {
    if (!panel) return;
    const p = panel; panel = null;
    p.flush(); p.el.remove(); shut = performance.now();
  }
  function open({ name, value, x, y, onlevel }) {
    close();
    const el = document.createElement("div"), last = { sent: value, now: value };
    el.id = "tcLevel"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", name + " level");
    el.style.cssText = "position:fixed;z-index:1000;width:min(260px,calc(100vw - 16px));box-sizing:border-box;padding:10px 14px 6px;border-radius:12px;background:#17151d;border:1px solid #c9a6ff;box-shadow:0 8px 28px rgba(0,0,0,.6);color:#f0e8ff;font:600 14px system-ui,sans-serif";
    el.innerHTML = `<div style="display:flex;justify-content:space-between"><span></span><output></output></div><input type="range" min="${MIN}" max="${MAX}" step="${STEP}" style="display:block;width:100%;height:40px;margin:0;accent-color:#c9a6ff;touch-action:none">`;
    const [title, out, input] = [el.querySelector("span"), el.querySelector("output"), el.querySelector("input")];
    title.textContent = name + " level"; input.setAttribute("aria-label", name + " level"); input.value = value;
    const show = () => { out.textContent = last.now + "%"; input.setAttribute("aria-valuetext", last.now + "%"); };
    const flush = () => { clearTimeout(timer); if (last.now !== last.sent) { last.sent = last.now; onlevel(last.now); } };
    input.oninput = () => { last.now = +input.value; show(); clearTimeout(timer); timer = setTimeout(flush, 120); };      // heard while it moves
    input.onchange = flush;
    show(); document.body.append(el);
    const r = el.getBoundingClientRect(), w = document.documentElement.clientWidth;
    el.style.left = Math.max(8, Math.min(w - r.width - 8, x - r.width / 2)) + "px";
    el.style.top = (y - r.height - 10 >= 8 ? y - r.height - 10 : Math.min(window.innerHeight - r.height - 8, y + 14)) + "px";
    panel = { el, flush };
    input.focus({ preventScroll: true });
  }
  document.addEventListener("pointerdown", e => { swallow = false; if (panel && !panel.el.contains(e.target)) close(); }, true);
  document.addEventListener("keydown", e => { if (panel && e.key === "Escape") { e.stopPropagation(); close(); } }, true);
  window.addEventListener("resize", close);
  document.addEventListener("click", e => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);   // letting go after a hold is not a tap
  function hold(box, selector, fn) {
    let wait = 0, at = null;
    const stop = () => clearTimeout(wait), hit = e => { const b = e.target.closest(selector); return b && box.contains(b) && !b.disabled ? b : null; };
    box.addEventListener("pointerdown", e => {
      stop(); const b = hit(e); if (!b || e.button) return;
      at = [e.clientX, e.clientY];
      wait = setTimeout(() => { swallow = true; fn(b); }, HOLD_MS);
    });
    box.addEventListener("pointermove", e => { if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 10) stop(); });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) box.addEventListener(t, stop);
    box.addEventListener("contextmenu", e => { const b = hit(e); if (!b) return; e.preventDefault(); stop(); if (!panel) fn(b); });
  }
  // justShut: the tap that closed the slider is over a moment later; until then a tap on the picture should not also jump
  root.TcLevel = { open, close, hold, justShut: () => performance.now() - shut < 400 };
})(window);
