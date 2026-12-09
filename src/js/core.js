/**
 * 核心：存储、全局状态、DOM 引用
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initCore() 里，由 main.js 按原顺序调用）
 */
import { closeDropdowns, toast } from './common.js';
import { lnSchedule } from './linenum.js';
import { setPanel } from './panels.js';
import { wxEditor } from './editor.js';

/* ===== 存储 ===== */
export const OLD_K = "bubble-modern-content";
export const TK = "bubble-modern-theme";
const mem = {};
function canLS() {
  try {
    const k = "__t";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch (e) {
    return false;
  }
}
let okLS;
export function storeGet(k) {
  if (okLS) {
    try {
      return localStorage.getItem(k);
    } catch (e) {}
  }
  return mem[k] || null;
}
let storeWarned = false;
export function storeSet(k, v) {
  if (okLS) {
    try {
      localStorage.setItem(k, v);
      return;
    } catch (e) {
      if (!storeWarned) {
        storeWarned = true;
        try {
          toast("本地存储空间不足，内容可能无法跨会话保留", "er");
        } catch (x) {}
      }
    }
  }
  mem[k] = v;
}
export function $(id) {
  return document.getElementById(id);
}
export const TC = {
  u: "https://mtrans.aaxyz.de:55/translate",
  cu: "",
  l: false,
  d: 600,
  m: 50,
  x: 5000
};
export const TU0 = TC.u;
export const CFG_K = "etr_cfg";
export const HIS_K = "etr_h";
export const TS = {
  a: null,
  l: "",
  h: [],
  timer: null
};
export let coarse;
export let appEl;
export let transBtn;
export let trIn;
export let trOut;
export let trSpin;
export let trSwap;
export let trCopy;
export let trPaste;
export let trClear;
export let trHist;
export let trApi;
export let histModal;
export let histList;
export let histClear;
export let apiModal;
export let apiUrl;
export let toastBox;
export let st;
export let sd;
export let cc;
export let themeBtn;
export let helpBtn;
export let importBtn;
export let saveBtn;
export let fi;
export let themeModal;
export let saveModal;
export let helpModal;
export let phraseModal;
export let phraseList;
export const KCK = "bubble-modern-kc";
export const KC = {
  theme: "dream",
  ratio: "3:4",
  fs: 1,
  o: {},
  align: null,
  cw: 1080,
  ch: 1440,
  lw: 1080,
  lh: 0,
  type: "know",
  sel: 0,
  bg: null,
  ba: 100,
  bb: 0,
  ff: "",
  sf: "",
  sh: 0,
  dt: false,
  rd: null,
  q: {
    s: "clean",
    d: "round",
    e: "round",
    g: null,
    ec: 1,
    ey: null,
    rd: null,
    card: false
  }
};
const KC_RD = {
  dream: 32,
  cyber: 16,
  paper: 12,
  ink: 8,
  fresh: 40,
  mono: 0,
  retro: 6,
  game: 0,
  term: 14,
  hazard: 30,
  board: 34,
  wechat: 24
};
export function kcRdDef() {
  return KC.type === "xhs" ? 0 : KC_RD[KC.theme] || 28;
}
export const KC_FONTS = {
  "": ["跟随主题", ""],
  hei: ["黑体", "\"PingFang SC\",\"Microsoft YaHei\",\"Noto Sans CJK SC\",sans-serif"],
  song: ["宋体", "\"Songti SC\",\"Noto Serif SC\",\"Source Han Serif SC\",SimSun,serif"],
  mono: ["等宽", "Consolas,\"JetBrains Mono\",\"Sarasa Mono SC\",monospace"],
  sys: ["载入系统字体…", ""]
};
export const KC_RATIOS = {
  "1:1": [1080, 1080],
  "3:4": [1080, 1440],
  "3:5": [1080, 1800],
  "9:16": [1080, 1920]
};
export const KC_THEMES = {
  dream: {
    al: "center",
    name: "梦幻粉彩",
    a: "#a7d8ea",
    b: "#f6b7d2",
    card: "#ffffff",
    accent: "#b78fe0",
    text: "#3f3f46"
  },
  cyber: {
    al: "left",
    name: "赛博科技",
    a: "#0a0e13",
    b: "#101a24",
    card: "#0d1218",
    accent: "#22d3ee",
    text: "#aebbd0"
  },
  paper: {
    al: "left",
    name: "暖色纸质",
    a: "#f4eadc",
    b: "#e8d3b4",
    card: "#fffdf8",
    accent: "#c2410c",
    text: "#3b2f26"
  },
  ink: {
    al: "center",
    name: "黑金典雅",
    a: "#0b0b0b",
    b: "#1c1914",
    card: "#141414",
    accent: "#d4af37",
    text: "#d8d1bd"
  },
  fresh: {
    al: "left",
    name: "清新薄荷",
    a: "#d6f1e4",
    b: "#bde0f0",
    card: "#ffffff",
    accent: "#10b981",
    text: "#2d4a3e"
  },
  mono: {
    al: "left",
    name: "极简黑白",
    a: "#ffffff",
    b: "#ffffff",
    card: "#ffffff",
    accent: "#000000",
    text: "#333333"
  },
  retro: {
    al: "center",
    name: "复古简洁",
    a: "#f4ecd8",
    b: "#f1e7cf",
    card: "#f9f4e6",
    accent: "#8b4a1b",
    text: "#44403c"
  },
  game: {
    al: "left",
    name: "游戏风格",
    a: "#1a0f3c",
    b: "#2e1769",
    card: "#120b2e",
    accent: "#ffd23f",
    text: "#ece7ff"
  },
  term: {
    al: "left",
    name: "终端风格",
    a: "#060906",
    b: "#0b140c",
    card: "#0b0f0b",
    accent: "#4ade80",
    text: "#c7d8c7"
  },
  hazard: {
    al: "center",
    name: "警报标志",
    a: "#111827",
    b: "#facc15",
    card: "#facc15",
    accent: "#111827",
    text: "#111827"
  },
  board: {
    al: "center",
    name: "木框黑板",
    a: "#8b5a2b",
    b: "#5e3a17",
    card: "#212a24",
    accent: "#fcd980",
    text: "#f4f6f1"
  },
  wechat: {
    al: "center",
    name: "微信风格",
    a: "#18a449",
    b: "#16a34a",
    card: "#effcf3",
    accent: "#15803d",
    text: "#14532d"
  }
};
export let trPanel;
export let focusBtn;
export let focusClear;
export let focusOn = false;
export const FK = "bubble-modern-focus";
export const FFK = "bubble-modern-ef";
export const FSK = "bubble-modern-efs";
let ICON_MAX;
const ICON_MIN = '<svg viewBox="0 0 24 24"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"></path></svg>';
const FONTS = {
  mono: "var(--fm)",
  sans: 'system-ui,-apple-system,"PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif',
  serif: '"Noto Serif SC","Source Han Serif SC","Songti SC",SimSun,Georgia,serif'
};
const SIZES = {
  s: "0.85rem",
  m: "0.95rem",
  l: "1.1rem"
};
export function applyEditorFont(ff, fs) {
  if (!FONTS[ff]) ff = "mono";
  if (!SIZES[fs]) fs = "m";
  document.documentElement.style.setProperty("--ef", FONTS[ff]);
  document.documentElement.style.setProperty("--efs", SIZES[fs]);
  storeSet(FFK, ff);
  storeSet(FSK, fs);
  document.querySelectorAll("[data-ff]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.ff === ff);
  });
  document.querySelectorAll("[data-fs]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.fs === fs);
  });
  lnSchedule();
}
export function setFocus(on) {
  focusOn = !!on;
  if (focusOn) setPanel("");
  appEl.classList.toggle("focus", focusOn);
  storeSet(FK, String(focusOn));
  focusBtn.innerHTML = focusOn ? ICON_MIN : ICON_MAX;
  focusBtn.title = focusOn ? "退出专注模式" : "专注模式";
  focusBtn.classList.toggle("on", focusOn);
  focusBtn.setAttribute("aria-pressed", focusOn ? "true" : "false");
  closeDropdowns();
  lnSchedule();
  if (!coarse) wxEditor.focus();
}

/* ===== 通用 ===== */

export function initCore() {
  okLS = canLS();
  coarse = matchMedia("(pointer:coarse)").matches;
  appEl = document.getElementById("app");
  transBtn = document.getElementById("transBtn");
  trIn = document.getElementById("trIn");
  trOut = document.getElementById("trOut");
  trSpin = document.getElementById("trSpin");
  trSwap = document.getElementById("trSwap");
  trCopy = document.getElementById("trCopy");
  trPaste = document.getElementById("trPaste");
  trClear = document.getElementById("trClear");
  trHist = document.getElementById("trHist");
  trApi = document.getElementById("trApi");
  histModal = document.getElementById("histModal");
  histList = document.getElementById("histList");
  histClear = document.getElementById("histClear");
  apiModal = document.getElementById("apiModal");
  apiUrl = document.getElementById("apiUrl");
  toastBox = document.getElementById("toastBox");
  st = $("statusText");
  sd = $("statusDot");
  cc = $("charCount");
  themeBtn = $("themeBtn");
  helpBtn = $("helpBtn");
  importBtn = $("importBtn");
  saveBtn = $("saveBtn");
  fi = $("fileInput");
  themeModal = $("themeModal");
  saveModal = $("saveModal");
  helpModal = $("modal");
  phraseModal = $("phraseModal");
  phraseList = $("phraseList");
  trPanel = $("trPanel");
  focusBtn = $("focusBtn");
  focusClear = $("focusClear");
  ICON_MAX = focusBtn.innerHTML;
}
