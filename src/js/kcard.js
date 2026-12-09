/**
 * 知识卡片模式
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initKcard() 里，由 main.js 按原顺序调用）
 */
import { renderToCanvas } from './screenshot.js';
import { download, flashStatus, restoreStatus, setStat, toast, waitFrame } from './common.js';
import { $, KC, KCK, KC_FONTS, KC_RATIOS, KC_THEMES, kcRdDef, storeSet } from './core.js';
import { wxEditor } from './editor.js';
import { blobToDataUrl, imgSrc } from './images.js';
import { KC_QT, kcQrExport, kcQrRender, kcQrSyncUi } from './qrcard.js';

/* ===== 知识卡片模式 ===== */
let kcCard;
let kcFlow;
let kcBody;
export let kcBtn;
export let kcPanel;
export let kcStage;
export let kcThemeMenu;
export let kcRatioMenu;
export let kcFs;
export let kcFsV;
export let kcSaveBtn;
export let kcCopyBtn;
export const KC_KEYS = {
  a: "kcCa",
  b: "kcCb",
  card: "kcCc",
  accent: "kcCd",
  text: "kcCe"
};
export function kcSave() {
  storeSet(KCK, JSON.stringify({
    type: KC.type,
    theme: KC.theme,
    ratio: KC.ratio,
    fs: KC.fs,
    o: KC.o,
    al: KC.align,
    cw: KC.cw,
    ch: KC.ch,
    lw: KC.lw,
    ba: KC.ba,
    bb: KC.bb,
    sh: KC.sh,
    dt: KC.dt,
    rd: KC.rd,
    q: KC.q
  }));
}
function kcDt() {
  const d = new Date();
  function p(n) {
    return String(n).padStart(2, "0");
  }
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}
export function kcFontCss() {
  if (KC.ff === "sys") return KC.sf ? '"' + KC.sf.replace(/["\\;{}<>]/g, "") + '",' + KC_FONTS.hei[1] : "";
  return KC_FONTS[KC.ff] ? KC_FONTS[KC.ff][1] : "";
}
/* 读取系统已安装字体（Local Font Access API，需用户授权；不支持时仍可手动输入字体名） */
export async function kcLoadSysFonts() {
  if (!window.queryLocalFonts) {
    toast("当前浏览器不支持读取字体列表（需 Chrome/Edge 103+），仍可直接输入已安装的字体名", "er");
    return;
  }
  try {
    const list = await window.queryLocalFonts();
    const seen = {};
    const dl = $("kcSysList");
    dl.textContent = "";
    list.forEach(function (f) {
      if (seen[f.family]) return;
      seen[f.family] = 1;
    });
    Object.keys(seen).sort(function (a, b) {
      return a.localeCompare(b, "zh");
    }).forEach(function (n) {
      const o = document.createElement("option");
      o.value = n;
      dl.appendChild(o);
    });
    toast("已载入 " + dl.children.length + " 个系统字体，点输入框选择或输入搜索", "su");
  } catch (e) {
    toast("未获得字体权限或当前环境不允许（需 https、localhost 或本地文件打开），仍可直接输入字体名", "er");
  }
}
export function kcSaveBg() {
  storeSet(KCK + "-bg", KC.bg || "");
}
let KC_IMG = null;
let KC_BLUR = {
  k: -1,
  u: ""
};
/* 背景图：最长边压缩到 1600px 存为 JPEG，便于保存在浏览器中 */
export async function kcBgLoad(file) {
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
    const cx = c.getContext("2d");
    cx.fillStyle = "#fff";
    cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(bmp, 0, 0, c.width, c.height);
    return blobToDataUrl(await c.convertToBlob({ type: "image/jpeg", quality: 0.85 }));
  } finally {
    bmp.close();
  }
}
export function kcBgDecode(cb) {
  KC_BLUR.k = -1;
  if (!KC.bg) {
    KC_IMG = null;
    cb && cb();
    return;
  }
  const im = new Image();
  im.onload = function () {
    KC_IMG = im;
    cb && cb();
  };
  im.onerror = function () {
    KC_IMG = null;
    cb && cb();
  };
  im.src = KC.bg;
}
/* 底色模糊：截图渲染不支持 backdrop-filter，因此预先把背景图模糊成图片，铺在卡片底色之下 */
function kcBlurUrl() {
  if (!KC.bb || !KC_IMG) return KC.bg;
  if (KC_BLUR.k === KC.bb) return KC_BLUR.u;
  const im = KC_IMG;
  const k = Math.min(1, 480 / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.max(1, Math.round(im.naturalWidth * k));
  const h = Math.max(1, Math.round(im.naturalHeight * k));
  const b = KC.bb * w / 1080;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = c.getContext("2d");
  if ("filter" in cx) {
    const m = Math.ceil(b * 3);
    cx.filter = "blur(" + b + "px)";
    cx.drawImage(im, -m, -m, w + 2 * m, h + 2 * m);
  } else {
    const t = document.createElement("canvas");
    const f = 1 + b / 1.5;
    t.width = Math.max(2, Math.round(w / f));
    t.height = Math.max(2, Math.round(h / f));
    t.getContext("2d").drawImage(im, 0, 0, t.width, t.height);
    cx.imageSmoothingQuality = "high";
    cx.drawImage(t, 0, 0, w, h);
  }
  KC_BLUR = {
    k: KC.bb,
    u: c.toDataURL("image/jpeg", 0.85)
  };
  return KC_BLUR.u;
}
function kcTObj() {
  return KC.type === "qr" ? KC_QT[KC.q.s] : KC_THEMES[KC.theme];
}
export function kcTid() {
  return KC.type === "qr" ? "q_" + KC.q.s : KC.theme;
}
export function kcAlign() {
  return KC.align || kcTObj().al;
}
export function kcCol(key) {
  const o = KC.o[kcTid()];
  const v = o && o[key];
  return /^#[0-9a-f]{6}$/i.test(v) ? v : kcTObj()[key];
}
export function kcRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
}

/* Markdown → 卡片 HTML（独立的精简解析器） */
function kcMd(src, asArr) {
  const L = String(src).replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let i = 0;
  let m;
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmt(s) {
    return s.replace(/\*\*([^*]+?)\*\*|__([^_]+?)__/g, function (x, a, b) {
      return "<strong>" + (a || b) + "</strong>";
    }).replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>").replace(/~~([^~]+?)~~/g, "<del>$1</del>");
  }
  function inl(s) {
    const tk = [];
    function hold(h) {
      tk.push(h);
      return "\u0000" + (tk.length - 1) + "\u0000";
    }
    return esc(s).split(/(`[^`]+`)/).map(function (p, idx) {
      if (idx % 2) return "<code>" + p.slice(1, -1) + "</code>";
      p = p.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, function (x, alt, url) {
        return hold('<img src="' + imgSrc(url) + '" alt="' + alt + '">');
      });
      p = p.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, function (x, t) {
        return hold('<span class="kc-a">' + fmt(t) + "</span>");
      });
      return fmt(p);
    }).join("").replace(/\u0000(\d+)\u0000/g, function (x, n) {
      return tk[n];
    });
  }
  const LI = /^(\s*)(?:[-*+]|(\d+)[.)])\s+(.*)$/;
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) {
      i++;
      continue;
    }
    if (/^\s*(```|~~~)/.test(l)) {
      const code = [];
      i++;
      while (i < L.length && !/^\s*(```|~~~)/.test(L[i])) {
        code.push(L[i]);
        i++;
      }
      i++;
      out.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
      continue;
    }
    if (m = l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)) {
      const lv = Math.min(m[1].length, 3);
      out.push("<h" + lv + ">" + inl(m[2]) + "</h" + lv + ">");
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (/^\s*>/.test(l)) {
      const q = [];
      while (i < L.length && /^\s*>/.test(L[i])) {
        q.push(L[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      if (/^\[!\w+\]$/.test(q[0].trim())) q.shift();
      out.push("<blockquote>" + q.map(inl).join("<br>") + "</blockquote>");
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < L.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(L[i + 1])) {
      const cells = function (s) {
        return s.trim().replace(/^\||\|$/g, "").split("|").map(function (c) {
          return inl(c.trim());
        });
      };
      const hd = cells(l);
      const rows = [];
      i += 2;
      while (i < L.length && /^\s*\|/.test(L[i])) {
        rows.push(cells(L[i]));
        i++;
      }
      out.push("<table><thead><tr>" + hd.map(function (c) {
        return "<th>" + c + "</th>";
      }).join("") + "</tr></thead><tbody>" + rows.map(function (r) {
        return "<tr>" + r.map(function (c) {
          return "<td>" + c + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table>");
      continue;
    }
    if (m = l.match(LI)) {
      const ord = !!m[2];
      let k = ord ? parseInt(m[2], 10) : 1;
      let h = '<ul class="kc-l">';
      while (i < L.length && (m = L[i].match(LI))) {
        if (m[1].length < 2 && !!m[2] !== ord) break;
        const t = m[3].replace(/^\[ \]\s*/, "☐ ").replace(/^\[[xX]\]\s*/, "☑ ");
        if (m[1].length >= 2) h += '<li class="sub"><span class="kc-b"></span><span class="kc-t">' + inl(t) + "</span></li>";else h += "<li>" + (ord ? '<span class="kc-n">' + k++ + "</span>" : '<span class="kc-b"></span>') + '<span class="kc-t">' + inl(t) + "</span></li>";
        i++;
      }
      out.push(h + "</ul>");
      continue;
    }
    const p = [];
    while (i < L.length && L[i].trim() && !/^\s*(```|~~~|#{1,6}\s|>)/.test(L[i]) && !LI.test(L[i])) {
      p.push(L[i]);
      i++;
    }
    if (!p.length) {
      p.push(L[i]);
      i++;
    }
    const ph = p.map(inl).join("<br>");
    out.push(p.length === 1 && /^\s*!\[[^\]]*\]\([^)\s]+[^)]*\)\s*$/.test(p[0]) ? "<figure>" + ph + "</figure>" : "<p>" + ph + "</p>");
  }
  return asArr ? out : out.join("");
}

/* 卡片版面尺寸：w/h 为排版像素，s 为导出时的放大倍数 */
export function kcGeo() {
  if (KC.type === "qr" && KC.q.card) return {
    w: 1080,
    h: 648,
    s: 1
  };
  if (KC.ratio === "custom") return {
    w: 1080,
    h: Math.round(1080 * KC.ch / KC.cw),
    s: KC.cw / 1080
  };
  if (KC.ratio === "long") return KC.type === "xhs" || KC.type === "qr" ? {
    w: KC.lw,
    h: 1440,
    s: 1
  } : {
    w: KC.lw,
    h: KC.lh || 1440,
    s: 1
  };
  const r = KC_RATIOS[KC.ratio];
  return {
    w: r[0],
    h: r[1],
    s: 1
  };
}
export function kcCards() {
  return [kcCard, ...kcStage.querySelectorAll(".kc-x")];
}
export function kcScale() {
  if (KC.type === "qr") {
    kcQrRender();
    return;
  }
  const g = kcGeo();
  const sc = (kcStage.clientWidth || g.w) / g.w;
  const cs = kcCards();
  const hh = g.h * sc;
  const gap = 16;
  cs.forEach(function (c, i) {
    c.style.transform = "scale(" + sc + ")";
    c.style.top = Math.round(i * (hh + gap)) + "px";
  });
  kcStage.style.height = Math.round(cs.length * hh + (cs.length - 1) * gap) + "px";
}
export function kcStyle() {
  if (KC.type === "qr") {
    kcQrRender();
    return;
  }
  const g = kcGeo();
  const ac = kcCol("accent");
  const tx = kcCol("text");
  const cs = kcCards();
  const cls = "kc-card kc-t-" + KC.theme + " kc-al-" + kcAlign() + (KC.bg ? " kc-hasbg" : "") + (kcFontCss() ? " kc-hasff" : "") + (KC.type === "xhs" ? " kc-xhs" : "") + (KC.rd != null ? " kc-hasrd" : "");
  const v = {
    "--kc-a": kcCol("a"),
    "--kc-b": kcCol("b"),
    "--kc-card": kcCol("card"),
    "--kc-accent": ac,
    "--kc-text": tx,
    "--kc-soft": kcRgba(ac, 0.12),
    "--kc-soft2": kcRgba(ac, 0.35),
    "--kc-faint": kcRgba(ac, 0.06),
    "--kc-zero": kcRgba(ac, 0),
    "--kc-sub": kcRgba(tx, 0.78),
    "--kc-cardbg": kcRgba(kcCol("card"), KC.ba / 100),
    "--kc-sh": KC.sh && KC.type !== "xhs" ? "0 " + (KC.sh * 0.2).toFixed(1) + "px " + (KC.sh * 0.5).toFixed(1) + "px rgba(0,0,0," + (KC.sh / 100 * 0.45).toFixed(2) + ")" : "none"
  };
  if (KC.bg) {
    v["--kc-bgi"] = 'url("' + KC.bg + '")';
    v["--kc-bgb"] = 'url("' + kcBlurUrl() + '")';
  }
  cs.forEach(function (c, i) {
    c.className = cls + (i ? " kc-x" : "") + (KC.type === "xhs" && cs.length > 1 && i === KC.sel ? " kc-sel" : "");
    Object.keys(v).forEach(function (k) {
      c.style.setProperty(k, v[k]);
    });
    if (kcFontCss()) c.style.setProperty("--kc-ff", kcFontCss());else c.style.removeProperty("--kc-ff");
    if (KC.rd != null) c.style.setProperty("--kc-rd", KC.rd + "px");else c.style.removeProperty("--kc-rd");
    if (!KC.bg) {
      c.style.removeProperty("--kc-bgi");
      c.style.removeProperty("--kc-bgb");
    }
    const inn = c.querySelector(".kc-in");
    let bl = inn.querySelector(".kc-blur");
    if (KC.bg && !bl) {
      bl = document.createElement("div");
      bl.className = "kc-blur";
      inn.insertBefore(bl, inn.firstChild);
    } else if (!KC.bg && bl) bl.remove();
    let dt = inn.querySelector(".kc-dt");
    if (KC.dt) {
      if (!dt) {
        dt = document.createElement("div");
        dt.className = "kc-dt";
        inn.appendChild(dt);
      }
      dt.textContent = kcDt();
    } else if (dt) dt.remove();
    c.style.width = g.w + "px";
    c.style.height = g.h + "px";
  });
}
/* 内容超出卡片高度时自动缩小字号 */
function kcFitEl(card) {
  const flow = card.querySelector(".kc-flow");
  const body = card.querySelector(".kc-body");
  const s = card.style;
  function over() {
    return flow.offsetHeight > body.clientHeight + 1;
  }
  s.setProperty("--k", KC.fs);
  if (!over()) return;
  let lo = 0.35;
  let hi = KC.fs;
  for (let n = 0; n < 9; n++) {
    const mid = (lo + hi) / 2;
    s.setProperty("--k", mid);
    if (over()) hi = mid;else lo = mid;
  }
  s.setProperty("--k", lo);
}
function kcFit() {
  const s = kcCard.style;
  if (KC.ratio === "long") {
    /* 长图：高度 = 内容高度 + 卡片内外边距 */
    s.setProperty("--k", KC.fs);
    s.height = "400px";
    const H = kcBody.scrollHeight;
    const ov = 400 - kcBody.clientHeight;
    KC.lh = Math.max(400, Math.ceil(H + ov));
    s.height = KC.lh + "px";
    return;
  }
  kcFitEl(kcCard);
}
/* 小红书卡片：按 --- 或内容高度分页，每张卡片右下居中显示页码 */
export function kcClearExtra() {
  kcStage.querySelectorAll(".kc-x").forEach(function (c) {
    c.remove();
  });
  const pg = kcCard.querySelector(".kc-pg");
  if (pg) pg.remove();
}
function kcRenderXhs() {
  kcClearExtra();
  kcStyle();
  const blocks = kcMd(wxEditor.value, true);
  let pages = [];
  let cur = [];
  kcCard.style.setProperty("--k", KC.fs);
  kcFlow.replaceChildren();
  function over() {
    return kcFlow.offsetHeight > kcBody.clientHeight + 1;
  }
  function flush() {
    if (cur.length) {
      pages.push(cur.join(""));
      cur = [];
      kcFlow.replaceChildren();
    }
  }
  function esc(t) {
    return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function fit(h) {
    kcFlow.innerHTML = h;
    return !over();
  }
  /* 按单元贪心装页：首段可与当前页已有内容同页，其余从空页开始 */
  function pack(units, wrap, base) {
    const out = [];
    let acc = [];
    let b = base;
    units.forEach(function (u) {
      acc.push(u);
      if (!fit(b + wrap(acc)) && acc.length > 1) {
        acc.pop();
        out.push(wrap(acc));
        acc = [u];
        b = "";
      }
    });
    out.push(wrap(acc));
    return out;
  }
  /* 单行超长：按字符二分切开，并补全/重开被切断的行内标签 */
  function splitText(html, wrap, base) {
    const tk = html.match(/<[^>]+>|&#?\w+;|[\s\S]/g) || [];
    const n = tk.length;
    const stk = [];
    const op = [""];
    const cl = [""];
    let i;
    let t;
    let m;
    for (i = 0; i < n; i++) {
      t = tk[i];
      if (t.charAt(0) === "<") {
        if (t.charAt(1) === "/") stk.pop();else if (!/^<(br|img|hr)\b/i.test(t) && !/\/>$/.test(t)) {
          m = t.match(/^<(\w+)/);
          stk.push({
            o: t,
            c: "</" + m[1] + ">"
          });
        }
      }
      op.push(stk.map(function (x) {
        return x.o;
      }).join(""));
      cl.push(stk.toReversed().map(function (x) {
        return x.c;
      }).join(""));
    }
    const out = [];
    let s0 = 0;
    let b = base;
    function frag(a, e) {
      return wrap([op[a] + tk.slice(a, e).join("") + cl[e]]);
    }
    while (s0 < n) {
      let lo = s0 + 1;
      let hi = n;
      while (lo < hi) {
        const mid = lo + hi + 1 >> 1;
        if (fit(b + frag(s0, mid))) lo = mid;else hi = mid - 1;
      }
      out.push(frag(s0, lo));
      s0 = lo;
      b = "";
    }
    return out;
  }
  function split(h, base) {
    const t = document.createElement("div");
    t.innerHTML = h;
    const el = t.firstElementChild;
    if (!el) return null;
    const tag = el.tagName;
    const lc = tag.toLowerCase();
    let u;
    if (tag === "P" || tag === "BLOCKQUOTE") {
      u = el.innerHTML.split("<br>");
      const w = function (a) {
        return "<" + lc + ">" + a.join("<br>") + "</" + lc + ">";
      };
      return u.length > 1 ? pack(u, w, base) : splitText(u[0], w, base);
    }
    if (tag === "UL") {
      u = Array.prototype.map.call(el.children, function (x) {
        return x.outerHTML;
      });
      return u.length > 1 ? pack(u, function (a) {
        return '<ul class="kc-l">' + a.join("") + "</ul>";
      }, base) : null;
    }
    if (tag === "PRE") {
      u = el.textContent.replace(/\n$/, "").split("\n");
      return u.length > 1 ? pack(u, function (a) {
        return "<pre><code>" + esc(a.join("\n")) + "</code></pre>";
      }, base) : null;
    }
    if (tag === "TABLE") {
      const th = el.querySelector("thead");
      const rs = el.querySelectorAll("tbody tr");
      if (rs.length < 2) return null;
      u = Array.prototype.map.call(rs, function (x) {
        return x.outerHTML;
      });
      return pack(u, function (a) {
        return "<table>" + (th ? th.outerHTML : "") + "<tbody>" + a.join("") + "</tbody></table>";
      }, base);
    }
    return null;
  }
  function place(h, d) {
    const cs = cur.join("");
    if (fit(cs + h)) {
      cur.push(h);
      return;
    }
    if (d < 3 && !fit(h)) {
      const parts = split(h, cs);
      kcFlow.innerHTML = cs;
      if (parts && parts.length > 1) {
        parts.forEach(function (x) {
          place(x, d + 1);
        });
        return;
      }
    }
    kcFlow.innerHTML = cs;
    flush();
    kcFlow.innerHTML = h;
    cur.push(h);
  }
  blocks.forEach(function (h) {
    if (h === "<hr>") {
      flush();
      return;
    }
    place(h, 0);
  });
  flush();
  if (!pages.length) pages = [""];
  const tpl = kcCard.cloneNode(true);
  tpl.removeAttribute("id");
  tpl.querySelectorAll("[id]").forEach(function (e) {
    e.removeAttribute("id");
  });
  tpl.classList.add("kc-x");
  pages.forEach(function (html, i) {
    const c = i ? kcStage.appendChild(tpl.cloneNode(true)) : kcCard;
    c.querySelector(".kc-flow").innerHTML = html;
  });
  if (KC.sel >= pages.length) KC.sel = 0;
  kcStyle();
  kcCards().forEach(function (c, i, all) {
    kcFitEl(c);
    const inn = c.querySelector(".kc-in");
    let pg = inn.querySelector(".kc-pg");
    if (!pg) {
      pg = document.createElement("div");
      pg.className = "kc-pg";
      inn.appendChild(pg);
    }
    pg.textContent = i + 1 + " / " + all.length;
  });
  kcScale();
}
export function kcRender() {
  if (KC.type === "qr") {
    kcQrRender();
    return;
  }
  if (KC.type === "xhs") {
    kcRenderXhs();
    return;
  }
  kcClearExtra();
  kcStyle();
  kcFlow.innerHTML = kcMd(wxEditor.value);
  kcFit();
  kcScale();
}
export function kcSyncUi() {
  const xh = KC.type === "xhs";
  const qr = KC.type === "qr";
  kcPanel.classList.toggle("qr", qr);
  $("kcTypeName").textContent = qr ? "二维码卡片" : xh ? "小红书卡片" : "知识卡片";
  $("kcTypeMenu").querySelectorAll("[data-kcty]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kcty === KC.type);
  });
  kcSaveBtn.title = xh ? "保存全部页面为图片" : "保存为图片";
  kcCopyBtn.title = xh ? "复制选中页图片（点击卡片选择）" : "复制图片";
  Object.keys(KC_KEYS).forEach(function (k) {
    $(KC_KEYS[k]).value = kcCol(k);
  });
  kcFs.value = Math.round(KC.fs * 100);
  kcFsV.textContent = Math.round(KC.fs * 100) + "%";
  kcThemeMenu.querySelectorAll("[data-kct]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kct === (qr ? KC.q.s : KC.theme));
  });
  $("kcSetMenu").querySelectorAll("[data-kca]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kca === kcAlign());
  });
  kcRatioMenu.querySelectorAll("[data-kcr]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kcr === KC.ratio);
  });
  const ext = KC.ratio === "custom" || KC.ratio === "long";
  $("kcRatioSep").hidden = !ext;
  $("kcCustomRow").hidden = KC.ratio !== "custom";
  $("kcLongRow").hidden = KC.ratio !== "long";
  $("kcCw").value = KC.cw;
  $("kcCh").value = KC.ch;
  $("kcLw").value = KC.lw;
  $("kcLwV").textContent = KC.lw + "px";
  const rdv = KC.rd != null ? KC.rd : kcRdDef();
  $("kcRd").value = rdv;
  $("kcRdV").textContent = rdv;
  ["kcCa", "kcCb", "kcSh"].forEach(function (id) {
    $(id).parentElement.hidden = xh || qr;
  });
  $("kcSh").value = KC.sh;
  $("kcShV").textContent = KC.sh;
  $("kcSetMenu").querySelectorAll("[data-kcd]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kcd === "1" === KC.dt);
  });
  $("kcFf").value = KC.ff;
  $("kcSysRow").hidden = KC.ff !== "sys";
  $("kcSysIn").value = KC.sf;
  $("kcBa").value = KC.ba;
  $("kcBaV").textContent = KC.ba + "%";
  $("kcBb").value = KC.bb;
  $("kcBbV").textContent = KC.bb;
  $("kcBgPick").textContent = KC.bg ? "更换" : "选择";
  $("kcBgClr").hidden = !KC.bg;
  $("kcBlurRow").hidden = !KC.bg;
  if (qr) kcQrSyncUi();
}
async function kcMake(card) {
  card = card || kcCard;
  if (KC.dt) kcCards().forEach(function (c) {
    const e = c.querySelector(".kc-dt");
    if (e) e.textContent = kcDt();
  });
  if (card === kcCard && KC.type !== "xhs") kcFit();
  const g = kcGeo();
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-99999px;top:0;width:" + g.w + "px;height:" + g.h + "px";
  const cl = card.cloneNode(true);
  cl.querySelectorAll("[id]").forEach(function (e) {
    e.removeAttribute("id");
  });
  cl.removeAttribute("id");
  cl.classList.remove("kc-sel");
  cl.style.transform = "none";
  cl.style.top = "0";
  host.appendChild(cl);
  document.body.appendChild(host);
  try {
    await waitFrame();
    return await renderToCanvas(cl, {
      backgroundColor: null,
      scale: Math.min(g.s, 16000 / Math.max(g.w, g.h)),
      width: g.w,
      height: g.h
    });
  } finally {
    host.remove();
  }
}
async function kcBlob(card) {
  const cv = await kcMake(card);
  return new Promise(function (r) {
    cv.toBlob(r, "image/png");
  });
}
export function kcSaveBlob(blob, name) {
  download(name, blob);
}
export async function kcExport(copy) {
  if (KC.type === "qr") return kcQrExport(copy);
  if (!wxEditor.value.trim()) return;
  setStat("正在生成图片…", "var(--muted)");
  try {
    const xhs = KC.type === "xhs";
    const cs = kcCards();
    if (xhs && !copy) {
      for (let i = 0; i < cs.length; i++) {
        const b = await kcBlob(cs[i]);
        if (!b) throw new Error("empty");
        kcSaveBlob(b, "xhs-" + KC.theme + "-" + (i + 1) + "of" + cs.length + ".png");
        await new Promise(function (r) {
          setTimeout(r, 300);
        });
      }
      flashStatus("已保存 " + cs.length + " 张图片");
      return;
    }
    const blob = await kcBlob(xhs ? cs[KC.sel] || kcCard : kcCard);
    if (!blob) throw new Error("empty");
    if (copy) {
      if (!(navigator.clipboard && window.ClipboardItem)) throw new Error("noclip");
      await navigator.clipboard.write([new ClipboardItem({
        "image/png": blob
      })]);
      flashStatus("图片已复制");
    } else {
      kcSaveBlob(blob, "card-" + KC.theme + "-" + KC.ratio.replace(":", "x") + ".png");
      flashStatus("图片已保存");
    }
  } catch (err) {
    console.error(err);
    toast(copy ? "复制图片失败，请改用保存" : "生成图片失败（外链图片需允许跨域）", "er");
    restoreStatus();
  }
}

/* ===== 二维码编码器：字节模式(UTF-8)、版本 1–40、纠错 L/M/Q/H ===== */

export function initKcard() {
  kcBtn = $("kcBtn");
  kcPanel = $("kcPanel");
  kcStage = $("kcStage");
  kcCard = $("kcCard");
  kcFlow = $("kcFlow");
  kcBody = kcCard.querySelector(".kc-body");
  kcThemeMenu = $("kcThemeMenu");
  kcRatioMenu = $("kcRatioMenu");
  kcFs = $("kcFs");
  kcFsV = $("kcFsV");
  kcSaveBtn = $("kcSave");
  kcCopyBtn = $("kcCopy");
}
