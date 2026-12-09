/**
 * 主题风格：主题 + 版式 + 配色
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initThemes() 里，由 main.js 按原顺序调用）
 */
import { $, storeGet, storeSet } from './core.js';
import { WK, WTH, WX, WX_ALERT, WX_FIXED, wxDark, wxDevice, wxEditor, wxH2Cen, wxH2CenL, wxRender, wxScroll, wxThemeMenu, wxView } from './editor.js';

/* ===== 主题风格：主题 + 版式 + 配色方案 + 各项配色 ===== */
const WK_STYLE = "wx_md_studio_style_v1";
export let wxStyleMenu;
const WFAM = [{
  id: "editorial",
  cat: "editorial",
  name: "深度阅读",
  vars: [{
    id: "editorial-sspai",
    name: "少数派版式",
    pal: "sspai"
  }, {
    id: "editorial-latepost",
    name: "晚点风版式",
    pal: "latepost"
  }, {
    id: "essay-songyan",
    name: "松烟墨版式",
    pal: "songyan"
  }],
  pals: [{
    id: "sspai",
    name: "少数派红",
    acc: "#d93829"
  }, {
    id: "latepost",
    name: "晚点琥珀",
    acc: "#b45309"
  }, {
    id: "songyan",
    name: "松烟墨绿",
    acc: "#2f5d50"
  }]
}, {
  id: "developer",
  cat: "developer",
  name: "技术文章",
  vars: [{
    id: "dev-linear",
    name: "Linear 版式",
    pal: "linear"
  }, {
    id: "dev-tech-blue",
    name: "极客蓝版式",
    pal: "blue"
  }, {
    id: "dev-wechat-green",
    name: "开源绿版式",
    pal: "green"
  }],
  pals: [{
    id: "linear",
    name: "Linear 靛蓝",
    acc: "#4f46e5"
  }, {
    id: "blue",
    name: "极客蓝",
    acc: "#2563eb"
  }, {
    id: "green",
    name: "开源绿",
    acc: "#07c160"
  }]
}, {
  id: "meetup",
  cat: "meetup",
  name: "活动通知",
  vars: [{
    id: "meetup-vibrant",
    name: "活动通知",
    pal: "orange"
  }],
  pals: [{
    id: "orange",
    name: "活力橙",
    acc: "#ea580c"
  }, {
    id: "aurora",
    name: "极光紫",
    acc: "#7c3aed",
    exact: "meetup-aurora"
  }]
}, {
  id: "daily-pop",
  cat: "daily",
  name: "波普风",
  vars: [{
    id: "daily-pop",
    name: "波普风",
    pal: "pop"
  }],
  pals: [{
    id: "pop",
    name: "波普黄",
    acc: "#ffd43b"
  }]
}, {
  id: "lemon",
  cat: "lemon",
  name: "柠檬",
  vars: [{
    id: "lemon",
    name: "柠檬",
    pal: "lemon"
  }],
  pals: [{
    id: "lemon",
    name: "柠檬黄",
    acc: "#ffd43b"
  }]
}, {
  id: "timeline",
  cat: "timeline",
  name: "时间轴",
  vars: [{
    id: "timeline",
    name: "时间轴",
    pal: "tl"
  }],
  pals: [{
    id: "tl",
    name: "海青",
    acc: "#0891b2"
  }]
}, {
  id: "plain-github",
  cat: "plain",
  name: "GitHub",
  vars: [{
    id: "plain-github",
    name: "GitHub",
    pal: ""
  }],
  pals: [],
  noStyle: true
}];
const WPAL_X = [{
  id: "x-teal",
  name: "青色",
  acc: "#0891b2"
}, {
  id: "x-rose",
  name: "玫红",
  acc: "#e11d48"
}, {
  id: "x-violet",
  name: "紫罗兰",
  acc: "#7c3aed"
}, {
  id: "x-green",
  name: "绿色",
  acc: "#16a34a"
}, {
  id: "x-blue",
  name: "蓝色",
  acc: "#2563eb"
}, {
  id: "x-orange",
  name: "橙色",
  acc: "#ea580c"
}];
const WTOK = {
  keyword: "关键字",
  string: "字符串",
  comment: "注释",
  number: "数字",
  function: "函数",
  type: "类型",
  operator: "运算符"
};
const WROLE = [["标题文字", /^h1$/, /^color$/], ["标题线条", /^h1$/, /^border/], ["标题底色", /^h1$/, /^background/], ["二级标题文字", /^h2(Left|Center|Inner)?$/, /^color$/], ["二级标题底色", /^h2(Left|Center|Inner)?$/, /^background/], ["二级标题线条", /^h2(Left|Center|Inner)?$/, /^(border|box-shadow)/], ["章节序号文字", /^h2Num$/, /^color$/], ["章节序号底色", /^h2Num$/, /^background/], ["章节序号边框", /^h2Num$/, /^border/], ["三级标题文字", /^h3$/, /^color$/], ["三级标题底色", /^h3$/, /^background/], ["三级标题线条", /^h3$/, /^(border|box-shadow)/], ["四级标题文字", /^h4$/, /^color$/], ["四级标题线条", /^h4$/, /^border/], ["正文文字", /^p$/, /^color$/], ["粗体文字", /^strong$/, /^color$/], ["粗体底色", /^strong$/, /^(background|box-shadow)/], ["斜体文字", /^em$/, /^color$/], ["删除线文字", /^del$/, /./], ["引用底色", /^blockquote$/, /^background/], ["引用边框", /^blockquote$/, /^(border|box-shadow)/], ["引用文字", /^blockquote(P)?$/, /^color$/], ["行内代码文字", /^codespan$/, /^color$/], ["行内代码底色", /^codespan$/, /^background/], ["行内代码边框", /^codespan$/, /^border/], ["链接文字", /^link$/, /^color$/], ["链接下划线", /^link$/, /^border/], ["脚注标号", /^footnoteSup$/, /^color$/], ["列表文字", /^(ul|ol|li)$/, /^color$/], ["列表标记", /^(ulBullet|olNum)$/, /./], ["分割线", /^hr$/, /./], ["表头底色", /^th$/, /^background/], ["表头文字", /^th$/, /^color$/], ["表格边框", /^(table|td|th|tableWrap)$/, /^border/], ["表格文字", /^td$/, /^color$/], ["表格斑马纹", /^trEven$/, /./], ["图片边框", /^img$/, /^(border|box-shadow)/], ["图注文字", /^figcaption$/, /^color$/], ["代码块底色", /^codeWrapper$/, /^background/], ["代码块边框", /^codeWrapper$/, /^(border|box-shadow)/], ["代码标题栏", /^codeHeader$/, /^background/], ["代码标题文字", /^codeHeader$/, /^color$/], ["代码文字", /^codeBlock$/, /^color$/], ["时间轴线", /^wrapper$/, /^border/], ["三级标题标记", /^h3Mark$/, /./], ["脚注线条", /^footnotesSection$/, /./], ["脚注标题", /^footnotesTitle$/, /./], ["脚注文字", /^footnoteItem$/, /./]];
const WFAM_BY = {};
const WFV = {};
const WCACHE = {
  k: ""
};
const WITEMS = {};
const WCOL = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^)]*\)/g;
let wxStyRaf = 0;
export let WS = {
  pal: "",
  acc: "",
  ov: {},
  wrap: null
};
function wxHex6(c) {
  c = String(c).toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(c)) c = "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  return c;
}
function wxHsl(c) {
  c = wxHex6(c);
  const r = parseInt(c.slice(1, 3), 16) / 255;
  const g = parseInt(c.slice(3, 5), 16) / 255;
  const b = parseInt(c.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  let h = 0;
  let s = 0;
  const d = mx - mn;
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return {
    h: h,
    s: s,
    l: l
  };
}
function wxFromHsl(h, s, l) {
  h = (h % 360 + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(h / 60 % 2 - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return "#" + [r + m, g + m, b + m].map(function (v) {
    return Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, "0");
  }).join("");
}
/* 把主色从 A 换成 A2：与主色同色系的颜色整体换色相、保持明暗层次，灰色/黑白不动 */
function wxAccent(c, A, A2) {
  const h = wxHex6(c);
  A = wxHex6(A);
  A2 = wxHex6(A2);
  if (h === A) return A2;
  const a = wxHsl(A);
  const a2 = wxHsl(A2);
  const x = wxHsl(h);
  if (x.s < 0.12) return c;
  if (Math.abs((x.h - a.h + 540) % 360 - 180) > 45) return c;
  const f = a.s > 0.01 ? Math.max(0.3, Math.min(2, a2.s / a.s)) : 1;
  const w = Math.max(0, 1 - Math.abs(x.l - a.l) / 0.4);
  return wxFromHsl(x.h - a.h + a2.h, Math.min(1, x.s * f), Math.max(0, Math.min(1, x.l + (a2.l - a.l) * w)));
}
function wxMapColors(str, fn) {
  return String(str).replace(WCOL, function (t) {
    if (t.charAt(0) === "#") return fn(t);
    const m = t.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/);
    if (!m) return t;
    const h = "#" + [m[1], m[2], m[3]].map(function (v) {
      return (+v).toString(16).padStart(2, "0");
    }).join("");
    const n = fn(h);
    if (n === h) return t;
    const q = [1, 3, 5].map(function (i) {
      return parseInt(n.slice(i, i + 2), 16);
    });
    return m[4] !== undefined ? "rgba(" + q.join(", ") + ", " + m[4] + ")" : "rgb(" + q.join(", ") + ")";
  });
}
function wxRole(k, p) {
  for (let i = 0; i < WROLE.length; i++) {
    const R = WROLE[i];
    if (R[1].test(k) && R[2].test(p)) return i;
  }
  return 999;
}
function wxRoleName(k, p) {
  const i = wxRole(k, p);
  return i < 999 ? WROLE[i][0] : "其他颜色";
}
/* 每个「用途 + 颜色」是一项配色，改它只影响这个用途，不会连带同色的其他位置 */
function wxItems(b) {
  if (WITEMS[b.id]) return WITEMS[b.id];
  const per = {};
  const list = [];
  const byUse = {};
  Object.keys(b.styles).forEach(function (k) {
    String(b.styles[k]).split(";").forEach(function (d) {
      const i = d.indexOf(":");
      if (i < 0) return;
      const p = d.slice(0, i).trim().toLowerCase();
      const m = d.slice(i + 1).match(WCOL);
      if (!m) return;
      const ri = wxRole(k, p);
      const base = wxRoleName(k, p);
      m.forEach(function (t) {
        let h = null;
        if (t.charAt(0) === "#") h = wxHex6(t);else {
          const q = t.match(/\d+/g);
          if (q && q.length >= 3) h = "#" + q.slice(0, 3).map(function (n) {
            return (+n).toString(16).padStart(2, "0");
          }).join("");
        }
        if (!h) return;
        const uk = base + "|" + h;
        if (byUse[uk]) return;
        per[base] = (per[base] || 0) + 1;
        const lab = per[base] > 1 ? base + " " + per[base] : base;
        byUse[uk] = lab;
        list.push({
          label: lab,
          hex: h,
          ri: ri
        });
      });
    });
  });
  list.sort(function (x, y) {
    return x.ri - y.ri;
  });
  return WITEMS[b.id] = {
    list: list,
    byUse: byUse
  };
}
function wxPals(f) {
  const out = f.pals.slice();
  WPAL_X.forEach(function (x) {
    if (!out.some(function (p) {
      return p.acc.toLowerCase() === x.acc;
    })) out.push(x);
  });
  return out;
}
function wxPalOf() {
  const f = WFV[WX.theme];
  if (!f) return null;
  const ps = wxPals(f);
  for (let i = 0; i < ps.length; i++) if (ps[i].id === WS.pal) return ps[i];
  return null;
}
function wxBase() {
  const p = wxPalOf();
  let b = WTH[WX.theme];
  if (p && p.exact && WTH[p.exact]) b = WTH[p.exact];
  return b;
}
function wxAccPair(b) {
  const p = wxPalOf();
  const A = b.accentColor ? wxHex6(b.accentColor) : "";
  let A2 = A;
  if (A) {
    if (WS.acc) A2 = wxHex6(WS.acc);else if (p && !p.exact) A2 = wxHex6(p.acc);
  }
  return [A, A2];
}
function wxColorFn(b) {
  const ap = wxAccPair(b);
  const A = ap[0];
  const A2 = ap[1];
  const it = wxItems(b);
  return function (k, p, c) {
    const h = wxHex6(c);
    const lab = it.byUse[wxRoleName(k, p) + "|" + h];
    if (lab && WS.ov[lab]) return WS.ov[lab];
    return A && A2 !== A ? wxAccent(c, A, A2) : c;
  };
}
function wxMapDecl(str, f) {
  return String(str).split(";").map(function (d) {
    const i = d.indexOf(":");
    if (i < 0) return d;
    const p = d.slice(0, i).trim().toLowerCase();
    return d.slice(0, i + 1) + wxMapColors(d.slice(i + 1), function (c) {
      return f(p, c);
    });
  }).join(";");
}
function wxWrapColor(b, fn) {
  if (WS.wrap !== null && WS.wrap !== undefined) return WS.wrap;
  return b.wrapBg ? fn("wrapper", "background-color", b.wrapBg) : "";
}
function wxDerive() {
  const b = wxBase();
  const fn = wxColorFn(b);
  const A2 = wxAccPair(b)[1];
  const sty = {};
  Object.keys(b.styles).forEach(function (k) {
    sty[k] = wxMapDecl(b.styles[k], function (p, c) {
      return fn(k, p, c);
    });
  });
  const tk = {};
  Object.keys(b.codeTokens || {}).forEach(function (k) {
    tk[k] = WS.ov["代码·" + (WTOK[k] || k)] || b.codeTokens[k];
  });
  const wb = wxWrapColor(b, fn);
  if (wb) sty.wrapper = (sty.wrapper ? sty.wrapper + " " : "padding: 18px 12px; ") + "background-color: " + wb + ";";
  return Object.assign({}, b, {
    id: "__wx_cur",
    styles: sty,
    codeTokens: tk,
    accentColor: A2
  });
}
export function wxResolve() {
  const k = WX.theme + "|" + JSON.stringify(WS);
  if (WCACHE.k !== k) {
    WTH["__wx_cur"] = wxDerive();
    WCACHE.k = k;
  }
  return "__wx_cur";
}
function wxStyleSave() {
  storeSet(WK_STYLE, JSON.stringify({
    v: WX.theme,
    pal: WS.pal,
    acc: WS.acc,
    ov: WS.ov,
    wrap: WS.wrap
  }));
}
export function wxStyleDefault() {
  const f = WFV[WX.theme];
  const v = f && f.vars.filter(function (x) {
    return x.id === WX.theme;
  })[0];
  WS = {
    pal: v ? v.pal : "",
    acc: "",
    ov: {},
    wrap: null
  };
}
export function wxStyleLoad() {
  let th = storeGet(WK.THEME);
  const legacy = th === "meetup-aurora";
  if (legacy) th = "meetup-vibrant";
  if (th && WFV[th]) WX.theme = th;
  wxStyleDefault();
  if (legacy) WS.pal = "aurora";
  try {
    const o = JSON.parse(storeGet(WK_STYLE) || "null");
    const H = /^#[0-9a-f]{6}$/i;
    if (o && o.v === WX.theme) {
      if (typeof o.pal === "string") WS.pal = o.pal;
      WS.acc = H.test(o.acc || "") ? o.acc : "";
      WS.ov = {};
      if (o.ov && typeof o.ov === "object") Object.keys(o.ov).forEach(function (k) {
        if (H.test(o.ov[k])) WS.ov[k] = o.ov[k];
      });
      WS.wrap = o.wrap === "" || H.test(o.wrap || "") ? o.wrap : null;
    }
  } catch (e) {}
}
function wxEl(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined) e.textContent = txt;
  return e;
}
export function wxBuildThemes() {
  wxThemeMenu.textContent = "";
  WFAM.forEach(function (f) {
    const b = wxEl("button", "ws-th");
    b.type = "button";
    b.dataset.wxtheme = f.id;
    b.appendChild(wxEl("span", "", f.name));
    wxThemeMenu.appendChild(b);
  });
}
export function wxSyncH2C(t) {
  const sup = t && t.h2AlignSupport || "both";
  const locked = sup !== "both";
  wxH2Cen.disabled = locked;
  wxH2Cen.checked = sup === "center" ? true : sup === "left" ? false : WX.h2Center;
  wxH2CenL.classList.toggle("dis", locked);
  wxOptsSync();
}
const WOPTS = [["wxH2Num", "二级标题序号"], ["wxH2Cen", "二级标题居中"], ["wxFoot", "外链转脚注"], ["wxMac", "Mac风格代码块"], ["wxSync", "同步滚动"]];
export function wxOptsSync() {
  if (!wxStyleMenu) return;
  wxStyleMenu.querySelectorAll(".ws-opt").forEach(function (b) {
    const c = $(b.dataset.opt);
    if (!c) return;
    b.classList.toggle("on", c.checked);
    b.classList.toggle("dis", c.disabled);
  });
}
function wxOptsBuild(m) {
  const sec = wxEl("div", "ws-sec");
  const row = wxEl("div", "ws-opts");
  sec.appendChild(wxEl("div", "ws-t", "选项"));
  WOPTS.forEach(function (o) {
    const c = $(o[0]);
    const b = wxEl("button", "ws-th ws-opt", o[1]);
    b.type = "button";
    b.dataset.opt = o[0];
    b.title = (c && c.closest("label") || {}).title || "";
    row.appendChild(b);
  });
  sec.appendChild(row);
  m.appendChild(sec);
  wxOptsSync();
}
function wxStyleBuild() {
  const f = WFV[WX.theme];
  const m = wxStyleMenu;
  let sec;
  m.textContent = "";
  if (!f || f.noStyle) {
    m.appendChild(wxEl("div", "ws-hint", "无样式主题没有可调配色"));
    wxOptsBuild(m);
    return;
  }
  if (f.vars.length > 1) {
    sec = wxEl("div", "ws-sec");
    sec.appendChild(wxEl("div", "ws-t", "版式"));
    const sel = wxEl("select", "kc-fsel");
    sel.id = "wsVar";
    sel.style.width = "100%";
    f.vars.forEach(function (v) {
      const o = wxEl("option", "", v.name);
      o.value = v.id;
      sel.appendChild(o);
    });
    sel.value = WX.theme;
    sec.appendChild(sel);
    m.appendChild(sec);
  }
  sec = wxEl("div", "ws-sec");
  sec.appendChild(wxEl("div", "ws-t", "配色方案"));
  const sw = wxEl("div", "ws-sw");
  wxPals(f).forEach(function (p) {
    const d = wxEl("button", "ws-dot");
    d.type = "button";
    d.dataset.pal = p.id;
    d.title = p.name;
    d.style.background = p.acc;
    sw.appendChild(d);
  });
  const ca = wxEl("input", "ws-cin");
  ca.type = "color";
  ca.id = "wsAcc";
  ca.title = "自定义主色";
  sw.appendChild(ca);
  sec.appendChild(sw);
  m.appendChild(sec);
  wxOptsBuild(m);
  const det = wxEl("details", "ws-det");
  det.appendChild(wxEl("summary", "", "各项配色"));
  const grid = wxEl("div", "ws-grid");
  const b = wxBase();
  const wi = wxEl("div", "ws-it");
  const cw = wxEl("input", "ws-cin");
  cw.type = "color";
  cw.id = "wsWrap";
  wi.appendChild(cw);
  wi.appendChild(wxEl("span", "", "文章底色"));
  const bw = wxEl("button", "ws-x", "×");
  bw.type = "button";
  bw.id = "wsWrapClr";
  bw.title = "无底色";
  wi.appendChild(bw);
  grid.appendChild(wi);
  function addIt(lab, tok) {
    const r = wxEl("label", "ws-it");
    const i = wxEl("input", "ws-cin");
    i.type = "color";
    i.dataset.lab = lab;
    if (tok) i.dataset.tok = tok;
    r.appendChild(i);
    r.appendChild(wxEl("span", "", lab));
    grid.appendChild(r);
  }
  wxItems(b).list.forEach(function (it) {
    addIt(it.label);
  });
  Object.keys(b.codeTokens || {}).forEach(function (k) {
    addIt("代码·" + (WTOK[k] || k), k);
  });
  det.appendChild(grid);
  m.appendChild(det);
  const rs = wxEl("button", "dd-item", "恢复此主题默认");
  rs.type = "button";
  rs.id = "wsReset";
  m.appendChild(rs);
  wxStyleSync();
}
function wxStyleSync() {
  const f = WFV[WX.theme];
  if (!f || f.noStyle) return;
  const b = wxBase();
  const ap = wxAccPair(b);
  const fn = wxColorFn(b);
  const it = wxItems(b);
  const act = document.activeElement;
  function put(el, v) {
    if (el && el !== act) el.value = wxHex6(v);
  }
  wxStyleMenu.querySelectorAll(".ws-dot").forEach(function (d) {
    d.classList.toggle("on", d.dataset.pal === WS.pal && !WS.acc);
  });
  put($("wsAcc"), ap[1] || "#000000");
  const wb = wxWrapColor(b, fn);
  put($("wsWrap"), wb || "#ffffff");
  $("wsWrapClr").hidden = !wb;
  const hexOf = {};
  it.list.forEach(function (x) {
    hexOf[x.label] = x.hex;
  });
  wxStyleMenu.querySelectorAll("input[data-lab]").forEach(function (i) {
    const lab = i.dataset.lab;
    let v;
    if (WS.ov[lab]) v = WS.ov[lab];else if (i.dataset.tok) v = (b.codeTokens || {})[i.dataset.tok] || "#000000";else v = ap[0] && ap[1] !== ap[0] ? wxAccent(hexOf[lab], ap[0], ap[1]) : hexOf[lab];
    put(i, v);
  });
}
export function wxStyleCommit(rebuild) {
  wxStyleSave();
  WCACHE.k = "";
  if (rebuild) wxStyleBuild();else wxStyleSync();
  if (!wxStyRaf) wxStyRaf = requestAnimationFrame(function () {
    wxStyRaf = 0;
    wxRender();
  });
}
export function wxSetTheme(id, silent) {
  const f = WFAM_BY[id] || WFV[id];
  if (!f) return;
  if (!silent) {
    if (f === WFV[WX.theme]) return;
    WX.theme = f.vars[0].id;
    wxStyleDefault();
  }
  storeSet(WK.THEME, WX.theme);
  wxStyleSave();
  wxSyncH2C(WTH[WX.theme]);
  const cur = WFV[WX.theme].id;
  wxThemeMenu.querySelectorAll(".ws-th").forEach(function (b) {
    b.classList.toggle("on", b.dataset.wxtheme === cur);
  });
  wxStyleBuild();
  if (!silent) wxRender();
}
let ICON_MON;
const ICON_PHONE = '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"></rect><path d="M11 18h2"></path></svg>';
export let wxViewBtn;
export function wxSetView(m) {
  WX.view = m === "desktop" ? "desktop" : "mobile";
  storeSet(WK.VIEW, WX.view);
  wxDevice.classList.toggle("desktop", WX.view === "desktop");
  wxDevice.classList.toggle("mobile", WX.view === "mobile");
  wxView.classList.toggle("v-desktop", WX.view === "desktop");
  wxViewBtn.innerHTML = WX.view === "desktop" ? ICON_PHONE : ICON_MON;
  wxViewBtn.title = WX.view === "desktop" ? "切换为手机视图" : "切换为宽屏视图";
}
const ICON_SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>';
let ICON_MOON;
export function wxSetDark(on, silent) {
  WX.dark = !!on;
  storeSet(WK.DARK, String(WX.dark));
  wxDevice.classList.toggle("dark", WX.dark);
  wxScroll.classList.toggle("dark", WX.dark);
  wxDark.classList.toggle("on", WX.dark);
  wxDark.innerHTML = WX.dark ? ICON_SUN : ICON_MOON;
  wxDark.title = WX.dark ? "切换为亮色预览" : "模拟微信暗色";
  if (!silent) wxRender();
}
function wxBuild(kind, sel) {
  function wrap(pre, ph, suf, selText) {
    const body = (selText !== undefined ? selText : sel) || ph;
    const text = pre + body + suf;
    return sel ? {
      text: text,
      from: text.length,
      to: text.length
    } : {
      text: text,
      from: pre.length,
      to: pre.length + body.length
    };
  }
  if (WX_FIXED[kind] !== undefined) {
    const t = WX_FIXED[kind];
    return {
      text: t,
      from: t.length,
      to: t.length
    };
  }
  if (WX_ALERT[kind]) return wrap("\n> [!" + WX_ALERT[kind] + "]\n> ", "内容", "\n", sel ? sel.split("\n").join("\n> ") : "");
  switch (kind) {
    case "h2":
      return wrap("\n## ", "章节二级标题", "\n");
    case "h3":
      return wrap("\n### ", "小节三级标题", "\n");
    case "italic":
      return wrap("*", "斜体文字", "*");
    case "ul":
    case "ol":
      {
        if (sel) {
          let kk = 0;
          const t2 = "\n" + sel.split("\n").map(function (l) {
            return kind === "ul" ? "- " + l : ++kk + ". " + l;
          }).join("\n") + "\n";
          return {
            text: t2,
            from: t2.length,
            to: t2.length
          };
        }
        return wrap(kind === "ul" ? "\n- " : "\n1. ", "列表项", "\n");
      }
    case "bold":
      return wrap("**", "重点高亮文字", "**");
    case "inline-code":
      return wrap("`", "code", "`");
    case "link":
      {
        const lt = sel ? "[" + sel + "]()" : "[]()";
        return {
          text: lt,
          from: lt.length - 1,
          to: lt.length - 1
        };
      }
    case "codeblock":
      return wrap("\n```bash\n", "", "\n```\n");
  }
  return null;
}
export function wxInsert(text, a, b) {
  wxEditor.focus();
  wxEditor.setSelectionRange(a, b);
  let ok = false;
  try {
    ok = document.execCommand("insertText", false, text);
  } catch (e) {}
  if (!ok) {
    wxEditor.setRangeText(text, a, b, "end");
    wxEditor.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
export function wxSnippet(kind) {
  const a = wxEditor.selectionStart;
  const b = wxEditor.selectionEnd;
  const sn = wxBuild(kind, wxEditor.value.substring(a, b));
  if (!sn) return;
  wxInsert(sn.text, a, b);
  wxEditor.setSelectionRange(a + sn.from, a + sn.to);
}

/* ===== 插入图片：本地图片缓存在浏览器 IndexedDB 中（用于临时复制到公众号，避免误关页面丢失），网络图片直接引用链接 ===== */

export function initThemes() {
  wxStyleMenu = $("wxStyleMenu");
  WFAM.forEach(function (f) {
    WFAM_BY[f.id] = f;
    f.vars.forEach(function (v) {
      WFV[v.id] = f;
    });
  });
  wxViewBtn = $("wxViewBtn");
  ICON_MON = wxViewBtn.innerHTML;
  ICON_MOON = wxDark.innerHTML;
}
