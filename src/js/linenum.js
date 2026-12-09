/**
 * 编辑区行号
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initLinenum() 里，由 main.js 按原顺序调用）
 */
import { $, FFK, FSK, applyEditorFont, focusOn, helpModal, setFocus, storeGet, storeSet } from './core.js';
import { closeDropdowns, closeModals, openModal } from './common.js';
import { wxEditor } from './editor.js';

/* ===== 编辑区行号：按逻辑行编号，自动换行时编号与该行首行对齐 ===== */
const LNK = "bubble-modern-ln";
let lnOn;
let wxLnIn;
let lnMirror = null;
let lnRaf = 0;
let lnW = 0;
export function lnSchedule() {
  if (!lnOn || lnRaf) return;
  lnRaf = requestAnimationFrame(lnRender);
}
function lnRender() {
  lnRaf = 0;
  if (!lnOn || focusOn) return;
  const lines = wxEditor.value.split("\n");
  const n = lines.length;
  const cs = getComputedStyle(wxEditor);
  if (!lnMirror) {
    lnMirror = document.createElement("div");
    lnMirror.setAttribute("aria-hidden", "true");
    lnMirror.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;border:0;padding:0;overflow-wrap:break-word";
    document.body.appendChild(lnMirror);
  }
  const m = lnMirror;
  m.style.fontFamily = cs.fontFamily;
  m.style.fontSize = cs.fontSize;
  m.style.fontWeight = cs.fontWeight;
  m.style.letterSpacing = cs.letterSpacing;
  m.style.lineHeight = cs.lineHeight;
  m.style.tabSize = cs.tabSize;
  m.style.wordBreak = cs.wordBreak;
  m.style.whiteSpace = "pre";
  m.style.width = "auto";
  m.textContent = "8".repeat(Math.max(2, String(n).length));
  const w = Math.ceil(m.getBoundingClientRect().width) + 22;
  if (w !== lnW) {
    lnW = w;
    document.documentElement.style.setProperty("--lnw", w + "px");
  }
  const pl = parseFloat(cs.paddingLeft) || 0;
  const pr = parseFloat(cs.paddingRight) || 0;
  const pt = parseFloat(cs.paddingTop) || 0;
  m.style.whiteSpace = "pre-wrap";
  m.style.width = Math.max(10, wxEditor.clientWidth - pl - pr) + "px";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const d = document.createElement("div");
    d.textContent = lines[i] || "\u200b";
    frag.appendChild(d);
  }
  m.textContent = "";
  m.appendChild(frag);
  const kids = m.children;
  const out = new Array(n);
  for (let j = 0; j < n; j++) out[j] = '<div style="height:' + kids[j].getBoundingClientRect().height + 'px">' + (j + 1) + "</div>";
  m.textContent = "";
  wxLnIn.style.paddingTop = pt + "px";
  wxLnIn.innerHTML = out.join("");
  wxLnIn.style.transform = "translateY(" + -wxEditor.scrollTop + "px)";
}
function applyLn(on) {
  lnOn = !!on;
  storeSet(LNK, lnOn ? "on" : "off");
  document.documentElement.classList.toggle("ln-on", lnOn);
  document.querySelectorAll("[data-ln]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.ln === "on" === lnOn);
  });
  lnSchedule();
}
export function initLinenum() {
  lnOn = storeGet(LNK) === "on";
  wxLnIn = $("wxLnIn");
  document.querySelectorAll("[data-ln]").forEach(function (b) {
    b.addEventListener("click", function () {
      applyLn(b.dataset.ln === "on");
    });
  });
  wxEditor.addEventListener("input", lnSchedule);
  wxEditor.addEventListener("scroll", function () {
    if (lnOn) wxLnIn.style.transform = "translateY(" + -wxEditor.scrollTop + "px)";
  }, {
    passive: true
  });
  if (window.ResizeObserver) new ResizeObserver(lnSchedule).observe(wxEditor);
  applyEditorFont(storeGet(FFK) || "mono", storeGet(FSK) || "m");
  applyLn(lnOn);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      const had = document.querySelector("dialog[open],.dd.open");
      closeModals();
      closeDropdowns();
      if (!had && focusOn) setFocus(false);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "/") {
      e.preventDefault();
      closeDropdowns();
      openModal(helpModal);
    }
  });

  /* ===== 知识卡片模式 ===== */
}
