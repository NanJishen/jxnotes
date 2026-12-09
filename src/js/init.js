/**
 * 初始化
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initInit() 里，由 main.js 按原顺序调用）
 */
import { $, FK, OLD_K, coarse, focusBtn, focusClear, focusOn, setFocus, storeGet, storeSet, trIn, trPanel } from './core.js';
import { panel, setPanel } from './panels.js';
import { closeDropdowns, restoreStatus } from './common.js';
import { WE, WK, WTH, WX, wxClearAll, wxClearBtn, wxCopyBtn, wxDark, wxEditor, wxFoot, wxH2Cen, wxH2Num, wxMac, wxPersist, wxPrev, wxRender, wxSchedule, wxScroll, wxStats, wxSync, wxThemeMenu, wxToolbar, wxUi, wxView } from './editor.js';
import { trCount } from './translate.js';
import { WS, wxBuildThemes, wxInsert, wxOptsSync, wxSetDark, wxSetTheme, wxSetView, wxSnippet, wxStyleCommit, wxStyleDefault, wxStyleLoad, wxStyleMenu, wxSyncH2C, wxViewBtn } from './themes.js';
import { h2m, wxLinkScroll } from './xthread.js';
import { kcPanel } from './kcard.js';
import { cfgPanel } from './cfg.js';
import { chPanel } from './chart.js';
import { wxCopy } from './images.js';
import { kcInit } from './qrcard.js';

/* ===== 初始化 ===== */
function wxInit() {
  wxBuildThemes();
  wxStyleLoad();
  WX.h2Num = storeGet(WK.H2N) !== "false";
  WX.h2Center = storeGet(WK.H2C) === "true";
  WX.foot = storeGet(WK.FOOT) !== "false";
  WX.mac = storeGet(WK.MAC) !== "false";
  wxH2Num.checked = WX.h2Num;
  wxH2Cen.checked = WX.h2Center;
  wxFoot.checked = WX.foot;
  wxMac.checked = WX.mac;
  wxSync.checked = WX.sync;
  let saved = storeGet(WK.CONTENT);
  if (saved === null) {
    const old = storeGet(OLD_K);
    if (old) {
      try {
        const o = JSON.parse(old);
        saved = h2m(o && typeof o.html === "string" ? o.html : typeof o === "string" ? o : "");
      } catch (e) {
        saved = h2m(old);
      }
    }
  }
  wxEditor.value = saved || "";
  wxSetView(storeGet(WK.VIEW) || "mobile");
  wxSetDark(storeGet(WK.DARK) === "true", true);
  wxSetTheme(WX.theme, true);
  if (storeGet(WK.PV) === "true") setPanel("pv");
  wxEditor.addEventListener("focus", function () {
    if (panel === "tr") {
      wxStats();
      restoreStatus();
    }
  });
  trIn.addEventListener("focus", function () {
    if (panel === "tr") {
      trCount();
      restoreStatus();
    }
  });
  wxEditor.addEventListener("compositionstart", function () {
    WX.composing = true;
  });
  wxEditor.addEventListener("compositionend", function () {
    WX.composing = false;
    wxSchedule();
  });
  wxEditor.addEventListener("input", function () {
    wxUi();
    if (!WX.composing) wxSchedule();
  });
  wxEditor.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      const kind = k === "b" ? "bold" : k === "i" ? "italic" : k === "k" ? "link" : k === "e" ? "inline-code" : "";
      if (kind) {
        e.preventDefault();
        wxSnippet(kind);
        return;
      }
    }
    if (e.key === "Tab" && !e.shiftKey && !mod && !e.altKey) {
      e.preventDefault();
      wxInsert("  ", wxEditor.selectionStart, wxEditor.selectionEnd);
    }
  });
  document.querySelector(".topbar").addEventListener("mousedown", function (e) {
    if (focusOn && e.target.closest("button")) e.preventDefault();
  });
  wxView.addEventListener("scroll", function () {
    if (wxView.scrollLeft) wxView.scrollLeft = 0;
  });
  wxToolbar.addEventListener("mousedown", function (e) {
    if (e.target.closest("button")) e.preventDefault();
  });
  wxToolbar.addEventListener("click", function (e) {
    const b = e.target.closest("[data-wx]");
    if (b) {
      closeDropdowns();
      wxSnippet(b.dataset.wx);
    }
  });
  wxThemeMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-wxtheme]");
    if (b) wxSetTheme(b.dataset.wxtheme);
  });
  wxStyleMenu.addEventListener("input", function (e) {
    const t = e.target;
    if (t.type !== "color") return;
    if (t.id === "wsAcc") {
      WS.acc = t.value;
      wxStyleCommit(false);
    } else if (t.id === "wsWrap") {
      WS.wrap = t.value;
      wxStyleCommit(false);
    } else if (t.dataset.lab) {
      WS.ov[t.dataset.lab] = t.value;
      wxStyleCommit(false);
    }
  });
  wxStyleMenu.addEventListener("change", function (e) {
    if (e.target.id === "wsVar") {
      WX.theme = e.target.value;
      wxStyleDefault();
      storeSet(WK.THEME, WX.theme);
      wxSyncH2C(WTH[WX.theme]);
      wxStyleCommit(true);
    }
  });
  wxStyleMenu.addEventListener("click", function (e) {
    const ob = e.target.closest(".ws-opt");
    if (ob) {
      const c = $(ob.dataset.opt);
      if (c && !c.disabled) {
        c.checked = !c.checked;
        c.dispatchEvent(new Event("change", {
          bubbles: true
        }));
      }
      wxOptsSync();
      return;
    }
    const d = e.target.closest(".ws-dot");
    if (d) {
      WS.pal = d.dataset.pal;
      WS.acc = "";
      WS.ov = {};
      wxStyleCommit(true);
      return;
    }
    if (e.target.closest("#wsWrapClr")) {
      WS.wrap = "";
      wxStyleCommit(false);
      return;
    }
    if (e.target.closest("#wsReset")) {
      wxStyleDefault();
      wxStyleCommit(true);
    }
  });
  wxCopyBtn.addEventListener("click", wxCopy);
  wxClearBtn.addEventListener("click", wxClearAll);
  focusClear.addEventListener("click", wxClearAll);
  focusBtn.addEventListener("click", function () {
    setFocus(!focusOn);
  });
  wxDark.addEventListener("click", function () {
    wxSetDark(!WX.dark);
  });
  wxViewBtn.addEventListener("click", function () {
    wxSetView(WX.view === "desktop" ? "mobile" : "desktop");
  });
  [[wxH2Num, WK.H2N, "h2Num"], [wxH2Cen, WK.H2C, "h2Center"], [wxFoot, WK.FOOT, "foot"], [wxMac, WK.MAC, "mac"]].forEach(function (a) {
    a[0].addEventListener("change", function () {
      if (a[0].disabled) return;
      WX[a[2]] = a[0].checked;
      storeSet(a[1], String(WX[a[2]]));
      wxRender();
    });
  });
  wxSync.addEventListener("change", function () {
    WX.sync = wxSync.checked;
  });
  wxLinkScroll(wxEditor, wxScroll);
  wxLinkScroll(wxScroll, wxEditor);
  window.addEventListener("pagehide", wxPersist);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) wxPersist();
  });
  wxRender();
}
export function initInit() {
  kcInit();
  if (WE && WTH) wxInit();
  if (storeGet(FK) === "true") setFocus(true);

  /* 下拉刷新（移动端，编辑区顶部下拉） */
  (function () {
    const pr = $("pullRefresh");
    let startY = 0;
    let dragging = false;
    let dist = 0;
    let ready = false;
    const MAX = 90;
    const TRIG = 64;
    wxEditor.addEventListener("touchstart", function (e) {
      if (wxEditor.scrollTop <= 0) {
        startY = e.touches[0].clientY;
        dragging = true;
        dist = 0;
        ready = false;
        pr.classList.remove("reset");
      } else {
        dragging = false;
      }
    }, {
      passive: true
    });
    wxEditor.addEventListener("touchmove", function (e) {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0 && wxEditor.scrollTop <= 0) {
        dist = Math.min(dy * 0.5, MAX);
        ready = dist >= TRIG;
        pr.style.transform = "translateY(" + (dist - 56) + "px)";
        pr.style.opacity = String(Math.min(dist / TRIG, 1));
        if (dy > 8) e.preventDefault();
      } else if (dy <= 0) {
        dragging = false;
      }
    }, {
      passive: false
    });
    wxEditor.addEventListener("touchend", function () {
      if (!dragging) return;
      dragging = false;
      pr.classList.add("reset");
      if (ready) {
        pr.classList.add("spin");
        pr.style.transform = "translateY(8px)";
        pr.style.opacity = "1";
        wxPersist();
        setTimeout(function () {
          location.reload();
        }, 350);
      } else {
        pr.style.transform = "translateY(-56px)";
        pr.style.opacity = "0";
      }
      dist = 0;
      ready = false;
    }, {
      passive: true
    });
  })();

  /* 自适应窄屏：预览打开后编辑区放不下整行工具栏时，自动切换为窄屏（预览铺满、替换工具栏那一行） */
  (function () {
    const tb = document.getElementById("wxToolbar");
    const probe = document.createElement("div");
    const VARS = {
      "pv-open": "--pvw",
      "tr-open": "--trw",
      "kc-open": "--kcw",
      "cfg-open": "--cfgw",
      "ch-open": "--chw"
    };
    probe.style.cssText = "position:absolute;top:0;left:0;height:0;visibility:hidden;pointer-events:none;max-width:100%";
    wxView.appendChild(probe);
    function need() {
      const bs = [];
      tb.querySelectorAll(".tb").forEach(function (b) {
        if (!b.closest(".dd-menu") && b.offsetWidth > 0) bs.push(b);
      });
      if (bs.length < 2) return 360;
      let step = bs[1].getBoundingClientRect().left - bs[0].getBoundingClientRect().left;
      if (!(step > 20 && step < 60)) step = 35;
      return Math.ceil(bs.length * step + 32);
    }
    window.wxEdMin = function () {
      return Math.max(360, need());
    };
    function upd() {
      let v = null;
      Object.keys(VARS).forEach(function (c) {
        if (wxView.classList.contains(c)) v = VARS[c];
      });
      let nr = false;
      if (v) {
        if (matchMedia("(max-width: 860px)").matches) nr = true;else {
          probe.style.width = "var(" + v + ")";
          nr = wxView.clientWidth - (wxView.classList.contains("fs-open") ? 248 : 0) - probe.offsetWidth < need();
        }
      }
      if (wxView.classList.contains("narrow") !== nr) wxView.classList.toggle("narrow", nr);
    }
    new MutationObserver(upd).observe(wxView, {
      attributes: true,
      attributeFilter: ["class", "style"]
    });
    window.addEventListener("resize", upd);
    upd();
  })();

  /* 预览区宽度：拖动左边缘调整，双击恢复默认，自动记住 */
  (function () {
    const SPK = "bubble-modern-split";
    let saved = {};
    try {
      saved = JSON.parse(storeGet(SPK) || "{}") || {};
    } catch (e) {
      saved = {};
    }
    function wide() {
      return window.matchMedia("(min-width:861px)").matches;
    }
    function save() {
      storeSet(SPK, JSON.stringify(saved));
    }
    [[wxPrev, "--pvw", "pv", 320], [trPanel, "--trw", "tr", 360], [kcPanel, "--kcw", "kc", 360], [cfgPanel, "--cfgw", "cfg", 360], [chPanel, "--chw", "ch", 360]].forEach(function (m) {
      const pnl = m[0];
      const v = m[1];
      const k = m[2];
      const min = m[3];
      if (saved[k] >= min && saved[k] <= 4000) wxView.style.setProperty(v, saved[k] + "px");
      const h = document.createElement("div");
      h.className = "sp-h";
      h.title = "拖动调整宽度，双击恢复默认";
      pnl.insertBefore(h, pnl.firstChild);
      h.addEventListener("pointerdown", function (e) {
        if (!wide() || e.button !== 0) return;
        e.preventDefault();
        const x0 = e.clientX;
        const w0 = pnl.offsetWidth;
        h.setPointerCapture(e.pointerId);
        h.classList.add("drag");
        wxView.classList.add("dragging");
        function mv(ev) {
          const w = Math.max(min, Math.min(wxView.clientWidth - window.wxEdMin(), w0 + x0 - ev.clientX));
          wxView.style.setProperty(v, w + "px");
          saved[k] = Math.round(w);
        }
        function up() {
          h.removeEventListener("pointermove", mv);
          h.removeEventListener("pointerup", up);
          h.removeEventListener("pointercancel", up);
          h.classList.remove("drag");
          wxView.classList.remove("dragging");
          save();
        }
        h.addEventListener("pointermove", mv);
        h.addEventListener("pointerup", up);
        h.addEventListener("pointercancel", up);
      });
      h.addEventListener("dblclick", function () {
        wxView.style.removeProperty(v);
        delete saved[k];
        save();
      });
    });
    wxViewBtn.addEventListener("click", function () {
      wxView.style.removeProperty("--pvw");
      delete saved.pv;
      save();
    });
  })();

  /* 首帧之后再开启滑出动画，避免加载时抖动 */
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      wxView.classList.add("anim");
    });
  });
  if (!coarse) wxEditor.focus();
}
