/**
 * 右侧面板切换
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initPanels() 里，由 main.js 按原顺序调用）
 */
import { $, cc, coarse, storeSet, trIn, trPanel, transBtn } from './core.js';
import { warmScreenshot } from './screenshot.js';
import { closeDropdowns, closeModals, restoreStatus } from './common.js';
import { WK, WX, wxEditor, wxPrev, wxPvBtn, wxRender, wxStats, wxView } from './editor.js';
import { trCount } from './translate.js';
import { kcBtn, kcPanel, kcRender } from './kcard.js';
import { cfgBtn, cfgPanel, cfgRender } from './cfg.js';
import { chBtn, chPanel, chRender } from './chart.js';
export let panel = "";
/* ===== 右侧面板：公众号预览 / 翻译 / 知识卡片，同一时间只开一个 ===== */
export function setPanel(name) {
  closeModals();
  closeDropdowns();
  if (name === panel) return;
  panel = name;
  if (WX.stale && (name === "pv" || name === "kc" || name === "cfg" || name === "ch")) wxRender(true);
  const P = {
    pv: [wxPrev, wxPvBtn, "pv-open", "收起公众号预览", "公众号模式"],
    tr: [trPanel, transBtn, "tr-open", "收起翻译", "翻译模式"],
    kc: [kcPanel, kcBtn, "kc-open", "收起知识卡片", "知识卡片模式"],
    cfg: [cfgPanel, cfgBtn, "cfg-open", "收起配置文件模式", "配置文件模式"],
    ch: [chPanel, chBtn, "ch-open", "收起数据图表", "数据图表模式"]
  };
  Object.keys(P).forEach(function (k) {
    const p = P[k];
    const on = k === name;
    wxView.classList.toggle(p[2], on);
    if (on) p[0].removeAttribute("inert");else p[0].setAttribute("inert", "");
    p[1].classList.toggle("on", on);
    p[1].setAttribute("aria-pressed", on ? "true" : "false");
    p[1].title = on ? p[3] : p[4];
  });
  const dB = $("defBtn");
  const dOn = name === "";
  dB.classList.toggle("on", dOn);
  dB.setAttribute("aria-pressed", dOn ? "true" : "false");
  storeSet(WK.PV, String(name === "pv"));
  cc.style.color = "";
  if (name === "tr") trCount();else wxStats();
  if (name === "cfg") cfgRender();
  if (name === "ch") chRender();
  if (name === "kc") {
    kcRender();
    warmScreenshot();
  }
  restoreStatus();
  if (!coarse) (name === "tr" ? trIn : wxEditor).focus({
    preventScroll: true
  });
}
export function togglePanel(name) {
  setPanel(panel === name ? "" : name);
}
export function initPanels() {
  $("defBtn").addEventListener("click", function () {
    setPanel("");
  });
  transBtn.addEventListener("click", function () {
    togglePanel("tr");
  });
  wxPvBtn.addEventListener("click", function () {
    togglePanel("pv");
  });

  /* ===== 配置文件生成模式：把编辑器里的 Markdown 转成配置条目 ===== */
}
