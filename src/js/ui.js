/**
 * 快捷短语 / 预览类型 / 顶栏菜单
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initUi() 里，由 main.js 按原顺序调用）
 */
import { $, FFK, FSK, applyEditorFont, fi, helpBtn, helpModal, importBtn, phraseList, phraseModal, saveBtn, saveModal, storeGet, storeSet, themeBtn, themeModal } from './core.js';
import { applyTheme, closeDropdowns, closeModals, copyToClipboard, openModal, toast } from './common.js';
import { wxEditor } from './editor.js';
import { wxInsert } from './themes.js';
import { doSave } from './io.js';

/* ===== 快捷短语 ===== */
const PHRASE_DEFAULTS = [{
  label: "预览示例",
  text: "## 二级标题\n\n正文，**粗体**\n\n> 引用\n\n- 无序列表\n1. 有序列表\n\n### 三级标题\n\n```javascript\n// 注释\nhello\n```\n\n| 表格 | 表头 |\n| --- | --- |\n| 行内代码 | `hello world` |"
}, {
  label: "淘宝评价",
  text: "东西不错，是我想要的，快递服务态度也不错，如果还有需要会再次光临的"
}, {
  label: "闲鱼评价",
  text: "买家爽快，交易快速，期待再次合作"
}];
const PHRASE_KEY = "nb_phrases_v1";
let PHRASES = [];
let PH_SEL = null;
let phEdit = -1; /* 正在编辑的下标；-1 = 新增 */
function phLoad() {
  try {
    const a = JSON.parse(storeGet(PHRASE_KEY));
    if (Array.isArray(a)) return a.filter(function (p) {
      return p && typeof p.label === "string" && typeof p.text === "string";
    });
  } catch (e) {}
  return PHRASE_DEFAULTS.map(function (p) {
    return { ...p };
  });
}
function phSave() {
  storeSet(PHRASE_KEY, JSON.stringify(PHRASES));
}
const PH_ICONS = {
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"></path></svg>',
  check: '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path></svg>',
  del: '<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path></svg>'
};
function phIconBtn(cls, title, icon, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = cls;
  b.title = title;
  b.setAttribute("aria-label", title);
  b.innerHTML = icon;
  b.addEventListener("click", onClick);
  return b;
}
function renderPhrases() {
  phraseList.replaceChildren();
  if (!PHRASES.length) {
    const e = document.createElement("div");
    e.className = "phrase-empty";
    e.textContent = "还没有短语，点下方「添加短语」";
    phraseList.appendChild(e);
  }
  PHRASES.forEach(function (p, idx) {
    const row = document.createElement("div");
    row.className = "phrase-row";
    const item = document.createElement("button");
    item.type = "button";
    item.className = "phrase-item";
    item.textContent = p.label;
    item.title = p.text;
    item.addEventListener("click", function () {
      const n = wxEditor.value.length;
      const s = PH_SEL || [n, n];
      closeModals();
      wxInsert(p.text, s[0], s[1]);
    });
    const cp = phIconBtn("phrase-copy", "复制", PH_ICONS.copy, function () {
      copyToClipboard(p.text, function () {
        clearTimeout(cp._t);
        cp.classList.add("copied");
        cp.innerHTML = PH_ICONS.check;
        cp._t = setTimeout(function () {
          cp.classList.remove("copied");
          cp.innerHTML = PH_ICONS.copy;
        }, 1200);
      });
    });
    row.append(item, cp, phIconBtn("phrase-copy", "编辑", PH_ICONS.edit, function () {
      phShowForm(idx);
    }), phIconBtn("phrase-copy danger", "删除", PH_ICONS.del, function () {
      if (!confirm("删除短语「" + p.label + "」？")) return;
      PHRASES.splice(idx, 1);
      phSave();
      renderPhrases();
    }));
    phraseList.appendChild(row);
  });
}
function phShowView() {
  phEdit = -1;
  $("phraseForm").hidden = true;
  $("phraseView").hidden = false;
  phraseModal.setAttribute("closedby", "any");
}
function phShowForm(idx) {
  phEdit = idx;
  const p = idx >= 0 ? PHRASES[idx] : { label: "", text: "" };
  $("phLabel").value = p.label;
  $("phText").value = p.text;
  $("phraseView").hidden = true;
  $("phraseForm").hidden = false;
  /* 编辑中点遮罩不关闭，避免丢掉正在输入的内容 */
  phraseModal.setAttribute("closedby", "closerequest");
  $("phLabel").focus();
}
function initPhrases() {
  PHRASES = phLoad();
  renderPhrases();
  $("phraseAdd").addEventListener("click", function () {
    phShowForm(-1);
  });
  $("phCancel").addEventListener("click", phShowView);
  $("phraseForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const label = $("phLabel").value.trim();
    const text = $("phText").value;
    if (!label || !text.trim()) {
      toast("名称和内容都不能为空", "er");
      return;
    }
    if (phEdit >= 0) PHRASES[phEdit] = { label, text };
    else PHRASES.push({ label, text });
    phSave();
    renderPhrases();
    phShowView();
  });
  phraseModal.addEventListener("close", phShowView);
}
export function initUi() {
  initPhrases();
  $("phraseBtn").addEventListener("click", function () {
    PH_SEL = [wxEditor.selectionStart, wxEditor.selectionEnd];
    openModal(phraseModal);
  });

  /* ===== 预览类型：点击循环切换（不再用下拉） ===== */
  document.querySelectorAll(".sel-dd").forEach(function (dd) {
    const btn = dd.querySelector(":scope>.tb");
    const menu = dd.querySelector(":scope>.dd-menu");
    const ic = btn.querySelector("svg");
    if (ic) ic.innerHTML = '<path d="M8 3 4 7l4 4"></path><path d="M4 7h16"></path><path d="m16 21 4-4-4-4"></path><path d="M20 17H4"></path>';
    btn.title += "（点击切换）";
    btn.addEventListener("click", function (e) {
      e.stopImmediatePropagation();
      e.preventDefault();
      dd.classList.remove("open");
      const items = Array.from(menu.querySelectorAll(".dd-item"));
      const nm = (btn.querySelector("span") || {}).textContent || "";
      let cur = -1;
      items.forEach(function (it, i) {
        if (it.classList.contains("on")) cur = i;
      });
      if (cur < 0) items.forEach(function (it, i) {
        if (it.textContent.trim() === nm.trim()) cur = i;
      });
      if (items.length) items[(cur + 1) % items.length].click();
    }, true);
  });

  /* ===== 顶栏菜单 / 下拉 / 弹窗 ===== */
  /* 事件委托：下拉菜单开合、主题圆点、导出项、编辑区字体 / 字号，共用 document 上的一个监听 */
  document.addEventListener("click", function (e) {
    const target = e.target;
    const ddBtn = target.closest(".dd>button:first-child");
    if (ddBtn) {
      e.preventDefault();
      ddBtn.parentNode.classList.toggle("open");
    }
    const dd = target.closest(".dd");
    document.querySelectorAll(".dd.open").forEach(function (d) {
      if (d !== dd) d.classList.remove("open");
    });
    const dot = target.closest(".theme-dot");
    if (dot) {
      applyTheme(dot.dataset.theme);
      closeModals();
      return;
    }
    const exp = target.closest(".export-item");
    if (exp) {
      doSave(exp.dataset.save);
      closeModals();
      return;
    }
    const ff = target.closest("[data-ff]");
    if (ff) {
      applyEditorFont(ff.dataset.ff, storeGet(FSK) || "m");
      return;
    }
    const fs = target.closest("[data-fs]");
    if (fs) applyEditorFont(storeGet(FFK) || "mono", fs.dataset.fs);
  });
  themeBtn.addEventListener("click", function () {
    openModal(themeModal);
  });
  helpBtn.addEventListener("click", function () {
    openModal(helpModal);
  });
  importBtn.addEventListener("click", function () {
    closeDropdowns();
    fi.click();
  });
  saveBtn.addEventListener("click", function () {
    if (saveBtn.disabled) return;
    openModal(saveModal);
  });
  /* ===== 编辑区行号：按逻辑行编号，自动换行时编号与该行首行对齐 ===== */
}
