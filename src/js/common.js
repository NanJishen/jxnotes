/**
 * 通用工具：提示、下载、截图加载
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initCommon() 里，由 main.js 按原顺序调用）
 */
import { TK, TS, sd, st, storeGet, storeSet, toastBox } from './core.js';
import { WX, wxEditor } from './editor.js';
import { panel } from './panels.js';
let ft = null;
/* ===== 通用 ===== */
/* 弹窗是原生 <dialog>：打开用 showModal()，关闭用 close()（Esc / 点遮罩 / × 按钮由浏览器与 command="close" 处理） */
export function closeModals() {
  document.querySelectorAll("dialog[open]").forEach(function (m) {
    m.close();
  });
}
export function openModal(m) {
  closeDropdowns();
  closeModals();
  m.showModal();
}
export function closeDropdowns() {
  document.querySelectorAll(".dd.open").forEach(function (d) {
    d.classList.remove("open");
  });
}
export function toast(msg, type) {
  const o = document.createElement("div");
  o.className = "toast " + (type || "");
  o.textContent = msg;
  toastBox.appendChild(o);
  /* toast 容器是 popover：进入顶层，才不会被模态框的遮罩盖住 */
  if (!toastBox.matches(":popover-open")) toastBox.showPopover();
  setTimeout(function () {
    o.remove();
    if (!toastBox.childElementCount && toastBox.matches(":popover-open")) toastBox.hidePopover();
  }, 2500);
}
export function setStat(text, color) {
  st.textContent = text;
  sd.style.background = color;
}
export function restoreStatus() {
  st.title = "";
  if (panel === "tr" && document.activeElement !== wxEditor) {
    setStat(TS.a ? "翻译中…" : "翻译就绪", TS.a ? "var(--muted)" : "var(--ok)");
  } else {
    const sp = WX.spec;
    if (sp.skip) {
      setStat("规范未校验（文档较大）", "var(--muted)");
    } else setStat(sp.ok ? "规范校验通过" : "规范提示（" + sp.n + "）", sp.ok ? "var(--ok)" : "#f59e0b");
    st.title = sp.tip;
  }
}
export function flashStatus(text) {
  setStat(text, "var(--ok)");
  clearTimeout(ft);
  ft = setTimeout(restoreStatus, 1500);
}
/** 让系统状态栏（PWA 独立窗口 / 手机浏览器地址栏）与当前主题的顶栏同色，避免顶部出现一条白边 */
export function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const color = getComputedStyle(document.documentElement).getPropertyValue("--bg-e").trim();
  if (color) meta.setAttribute("content", color);
}
export function applyTheme(n) {
  document.documentElement.setAttribute("data-theme", n);
  syncThemeColor();
  storeSet(TK, n);
  document.querySelectorAll(".theme-dot").forEach(function (el) {
    el.classList.toggle("on", el.dataset.theme === n);
  });
}
function copyFallback(text, onDone) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;left:-9999px;top:0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {}
  document.body.removeChild(ta);
  if (ok) {
    flashStatus("已复制到剪贴板");
    if (onDone) onDone();
  } else flashStatus("复制失败");
}
export function copyToClipboard(text, onDone) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () {
      flashStatus("已复制到剪贴板");
      if (onDone) onDone();
    }).catch(function () {
      copyFallback(text, onDone);
    });
  } else {
    copyFallback(text, onDone);
  }
}
/** 下载：content 可以是字符串或 Blob */
export function download(name, content, mime) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], {
    type: mime || "text/plain"
  }));
  a.download = name;
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
  }, 1000);
}
export function waitFrame() {
  return new Promise(function (resolve) {
    requestAnimationFrame(function () {
      requestAnimationFrame(resolve);
    });
  });
}

/* ===== 翻译模式 ===== */

export function initCommon() {
  applyTheme(storeGet(TK) || "light");
}
