/**
 * 公众号 Markdown 编辑器（唯一编辑器）
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initEditor() 里，由 main.js 按原顺序调用）
 */
import { $, cc, focusClear, saveBtn, storeSet } from './core.js';
import { lnSchedule } from './linenum.js';
import { panel } from './panels.js';
import { restoreStatus } from './common.js';
import { kcCopyBtn, kcRender, kcSaveBtn } from './kcard.js';
import { imgResolve, wxReplace } from './images.js';
import { wxResolve } from './themes.js';
import { cfgRender } from './cfg.js';
import { chRender } from './chart.js';
import { xRender } from './xthread.js';

/* ===== 公众号 Markdown 编辑器（唯一编辑器） ===== */
/* 转换器由 vendor/converter.js 挂到 window 上，在 initEditor() 里取用（保证模块本身在 Node 里也能安全导入） */
export let WE;
export let WTH;
/* Sanitizer API：保留转换器输出的内联 style，同时 setHTML 始终剔除脚本、事件属性与 javascript: 链接 */
let WX_SANITIZER;
export const WK = {
  CONTENT: "wx_md_studio_content_v2",
  THEME: "wx_md_studio_theme_v1",
  H2N: "wx_md_studio_h2_number_v1",
  H2C: "wx_md_studio_h2_center_v1",
  FOOT: "wx_md_studio_footnote_v1",
  MAC: "wx_md_studio_mac_code_v1",
  VIEW: "wx_md_studio_view_mode_v1",
  DARK: "wx_md_studio_dark_mode_v1",
  PV: "wx_md_studio_preview_open_v1"
};
export const WX = {
  mode: "wx",
  theme: "editorial-sspai",
  h2Num: true,
  h2Center: false,
  foot: true,
  mac: true,
  sync: true,
  view: "mobile",
  dark: false,
  html: "",
  timer: null,
  composing: false,
  spec: {
    ok: true,
    n: 0,
    tip: ""
  },
  stats: ""
};
export let wxToolbar;
export let wxView;
export let wxPrev;
export let wxPvBtn;
export let wxClearBtn;
export let wxEditor;
export let wxOut;
export let wxScroll;
export let wxDevice;
export let wxThemeMenu;
export let wxCopyBtn;
export let wxDark;
export let wxH2Num;
export let wxH2Cen;
export let wxH2CenL;
export let wxFoot;
export let wxMac;
export let wxSync;
export const WX_FONT = "mp-quote,'PingFang SC',system-ui,-apple-system,BlinkMacSystemFont,'Helvetica Neue','Hiragino Sans GB','Microsoft YaHei UI','Microsoft YaHei',Arial,sans-serif";
export const WX_CHECK = '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"></path></svg>';
export let wxCopyIdle;
export const WX_ALERT = {
  "alert-note": "NOTE",
  "alert-tip": "TIP",
  "alert-important": "IMPORTANT",
  "alert-warning": "WARNING",
  "alert-caution": "CAUTION"
};
export const WX_FIXED = {
  quote: "\n> **📌 核心信息 / 活动卡片**\n> ⏰ **时间**：2026 年 10 月 24 日 14:00\n> 📍 **地点**：在此填写活动地点或核心提示\n",
  table: "\n| 时间 / 维度 | 内容说明 | 备注 / 嘉宾 |\n| :--- | :--- | :--- |\n| 14:00 - 14:45 | **主题分享一** | 嘉宾 A |\n| 14:45 - 15:30 | **主题分享二** | 嘉宾 B |\n",
  hr: "\n\n---\n\n"
};
let wxPT = 0;
export function wxPersist() {
  clearTimeout(wxPT);
  wxPT = 0;
  storeSet(WK.CONTENT, wxEditor.value);
}
function wxPersistSoon() {
  clearTimeout(wxPT);
  wxPT = setTimeout(wxPersist, 800);
}
export function wxEnsure() {
  if (WX.timer || WX.stale) wxRender(true);
}
export function wxUi() {
  const empty = !wxEditor.value.trim();
  wxClearBtn.disabled = empty;
  focusClear.disabled = empty;
  saveBtn.disabled = empty;
  kcSaveBtn.disabled = empty;
  kcCopyBtn.disabled = empty;
}
export function wxClearAll() {
  if (wxClearBtn.disabled) return;
  wxReplace("");
  wxEditor.focus();
}
export function wxStats() {
  cc.textContent = WX.stats || "0 字";
  cc.style.color = "";
}
export function wxRender(force) {
  clearTimeout(WX.timer);
  WX.timer = null;
  const text = wxEditor.value;
  const heavy = force === true || panel === "pv" || panel === "kc" || panel === "cfg" || panel === "ch";
  if (!heavy) {
    WX.stale = true;
    const plain = text.replace(/```[\s\S]*?```/g, "");
    const nch = plain.replace(/[#>*`~\-[\]()!|]/g, "").replace(/\s+/g, "").length;
    const nlk = (plain.replace(/`[^`\n]*`/g, "").match(/\[[^\]]*\]\(\s*https?:\/\/[^)\s]+/g) || []).length;
    WX.stats = nch + " 字 · 预计阅读 " + Math.max(1, Math.ceil(nch / 350)) + " 分钟 · 外链 " + nlk + " 处";
    wxPersistSoon();
    wxUi();
    lnSchedule();
    clearTimeout(WX.idleT);
    WX.idleT = 0;
    if (text.length <= 120000) {
      WX.idleT = setTimeout(function () {
        WX.idleT = 0;
        if (window.requestIdleCallback) requestIdleCallback(function () {
          wxRender(true);
        }, {
          timeout: 1500
        });else wxRender(true);
      }, 1200);
    } else WX.spec = {
      ok: true,
      n: 0,
      tip: "文档较大：预览关闭时不自动校验，打开预览后检查",
      skip: true
    };
    if (panel !== "tr" || document.activeElement === wxEditor) {
      wxStats();
      restoreStatus();
    }
    return;
  }
  clearTimeout(WX.idleT);
  WX.idleT = 0;
  WX.stale = false;
  const r = WE.convert(text, {
    themeId: wxResolve(),
    h2Numbering: WX.h2Num,
    h2Center: WX.h2Center,
    linkToFootnote: WX.foot,
    macCodeBlock: WX.mac
  });
  WX.html = imgResolve(r.html, "d");
  wxOut.setHTML(imgResolve(r.html, "u"), { sanitizer: WX_SANITIZER });
  const v = WE.validateSpec(wxOut);
  WX.spec = {
    ok: v.isValid,
    n: v.violations.length,
    tip: v.violations.map(function (x) {
      return x.rule + ": " + x.message;
    }).join("\n")
  };
  if (WX.dark) WE.applyDarkMode(wxOut);
  const chars = text.replace(/```[\s\S]*?```/g, "").replace(/[#>*`~\-[\]()!|]/g, "").replace(/\s+/g, "").length;
  WX.stats = chars + " 字 · 预计阅读 " + Math.max(1, Math.ceil(chars / 350)) + " 分钟 · 外链 " + r.footnotesCount + " 处";
  wxPersistSoon();
  wxUi();
  if (panel === "kc") kcRender();
  if (panel === "cfg") cfgRender();
  if (panel === "ch") chRender();
  if (WX.mode === "x") xRender();
  lnSchedule();
  if (panel !== "tr" || document.activeElement === wxEditor) {
    wxStats();
    restoreStatus();
  }
}
export function wxSchedule() {
  clearTimeout(WX.timer);
  const n = wxEditor.value.length;
  WX.timer = setTimeout(wxRender, n > 250000 ? 700 : n > 100000 ? 400 : 180);
}

/* ===== 主题风格：主题 + 版式 + 配色方案 + 各项配色 ===== */

export function initEditor() {
  WE = window.WeChatConverter;
  WTH = window.WeChatThemes;
  WX_SANITIZER = new Sanitizer({ removeAttributes: [] });
  wxToolbar = $("wxToolbar");
  wxView = $("wxView");
  wxPrev = $("wxPrev");
  wxPvBtn = $("wxPv");
  wxClearBtn = $("wxClear");
  wxEditor = $("wxEditor");
  wxOut = $("wxOut");
  wxScroll = $("wxScroll");
  wxDevice = $("wxDevice");
  wxThemeMenu = $("wxThemeMenu");
  wxCopyBtn = $("wxCopy");
  wxDark = $("wxDark");
  wxH2Num = $("wxH2Num");
  wxH2Cen = $("wxH2Cen");
  wxH2CenL = $("wxH2CenL");
  wxFoot = $("wxFoot");
  wxMac = $("wxMac");
  wxSync = $("wxSync");
  wxCopyIdle = wxCopyBtn.innerHTML;
}
