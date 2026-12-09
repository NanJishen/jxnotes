/**
 * 二维码卡片渲染
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initQrcard() 里，由 main.js 按原顺序调用）
 */
import { closeDropdowns, flashStatus, restoreStatus, setStat, toast } from './common.js';
import { $, KC, KCK, KC_FONTS, KC_RATIOS, KC_THEMES, storeGet } from './core.js';
import { wxEditor } from './editor.js';
import { panel, togglePanel } from './panels.js';
import { KC_KEYS, kcAlign, kcBgDecode, kcBgLoad, kcBtn, kcCards, kcClearExtra, kcCol, kcCopyBtn, kcExport, kcFontCss, kcFs, kcFsV, kcGeo, kcLoadSysFonts, kcRatioMenu, kcRender, kcRgba, kcSave, kcSaveBg, kcSaveBlob, kcSaveBtn, kcScale, kcStage, kcStyle, kcSyncUi, kcThemeMenu, kcTid } from './kcard.js';
import { QRE } from './qrenc.js';

/* ===== 二维码卡片：渲染（Canvas 直接绘制，尺寸取卡片比例；名片模式为 1080×648 左右布局） ===== */
const QR_DOTS = {
  round: "圆角",
  sq: "方块",
  dot: "圆点",
  gap: "小方块",
  dia: "菱形",
  bar: "竖条"
};
const QR_EYES = {
  round: "圆角",
  sq: "方形",
  circ: "圆形",
  leaf: "叶形",
  mix: "圆心"
};
function qrRR(c, x, y, w, h, a, b, d, e) {
  if (b === undefined) {
    b = d = e = a;
  }
  const m = Math.min(w, h) / 2;
  a = Math.min(a, m);
  b = Math.min(b, m);
  d = Math.min(d, m);
  e = Math.min(e, m);
  c.moveTo(x + a, y);
  c.lineTo(x + w - b, y);
  c.arcTo(x + w, y, x + w, y + b, b);
  c.lineTo(x + w, y + h - d);
  c.arcTo(x + w, y + h, x + w - d, y + h, d);
  c.lineTo(x + e, y + h);
  c.arcTo(x, y + h, x, y + h - e, e);
  c.lineTo(x, y + a);
  c.arcTo(x, y, x + a, y, a);
  c.closePath();
}
function qrCirc(c, x, y, r) {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
  c.closePath();
}
function qrLin(c, x0, y0, x1, y1, a, b) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function qrGlow(c, x, y, r, hex, a) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, kcRgba(hex, a));
  g.addColorStop(1, kcRgba(hex, 0));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
/* 码点：x0,y0 为左上角，m 为模块边长；skip 用于跳过定位点区域 */
function qrMods(c, M, n, x0, y0, m, st, skip) {
  function d(i, j) {
    return i >= 0 && j >= 0 && i < n && j < n && M[j][i] === 1 && !(skip && skip(i, j));
  }
  let i;
  let j;
  let x;
  let y;
  c.beginPath();
  if (st === "bar") {
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
      if (!d(i, j)) continue;
      let k = j;
      while (d(i, k + 1)) k++;
      qrRR(c, x0 + i * m + m * 0.12, y0 + j * m, m * 0.76, (k - j + 1) * m, m * 0.38);
      j = k;
    }
  } else for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
    if (!d(i, j)) continue;
    x = x0 + i * m;
    y = y0 + j * m;
    if (st === "dot") qrCirc(c, x + m / 2, y + m / 2, m * 0.46);else if (st === "gap") qrRR(c, x + m * 0.1, y + m * 0.1, m * 0.8, m * 0.8, m * 0.2);else if (st === "dia") {
      const h = m * 0.58;
      c.moveTo(x + m / 2, y + m / 2 - h);
      c.lineTo(x + m / 2 + h, y + m / 2);
      c.lineTo(x + m / 2, y + m / 2 + h);
      c.lineTo(x + m / 2 - h, y + m / 2);
      c.closePath();
    } else if (st === "round") {
      const r = m * 0.5;
      const l = d(i - 1, j);
      const t = d(i, j - 1);
      const rt = d(i + 1, j);
      const b = d(i, j + 1);
      qrRR(c, x, y, m, m, l || t ? 0 : r, t || rt ? 0 : r, rt || b ? 0 : r, b || l ? 0 : r);
    } else c.rect(x, y, m, m);
  }
  c.fill();
}
/* 定位点：7×7 外环 + 3×3 中心 */
function qrEye(c, x, y, m, st) {
  c.beginPath();
  const o = 7 * m;
  const h = 5 * m;
  const t = 3 * m;
  const x1 = x + m;
  const x2 = x + 2 * m;
  if (st === "circ") {
    qrCirc(c, x + o / 2, y + o / 2, o / 2);
    qrCirc(c, x + o / 2, y + o / 2, h / 2);
    qrCirc(c, x + o / 2, y + o / 2, t / 2);
  } else if (st === "round") {
    qrRR(c, x, y, o, o, 2.2 * m);
    qrRR(c, x1, y + m, h, h, 1.3 * m);
    qrRR(c, x2, y + 2 * m, t, t, m);
  } else if (st === "leaf") {
    qrRR(c, x, y, o, o, 3 * m, 0.5 * m, 3 * m, 0.5 * m);
    qrRR(c, x1, y + m, h, h, 2 * m, 0.2 * m, 2 * m, 0.2 * m);
    qrRR(c, x2, y + 2 * m, t, t, 1.4 * m, 0.2 * m, 1.4 * m, 0.2 * m);
  } else if (st === "mix") {
    c.rect(x, y, o, o);
    c.rect(x1, y + m, h, h);
    qrCirc(c, x + o / 2, y + o / 2, t / 2);
  } else {
    c.rect(x, y, o, o);
    c.rect(x1, y + m, h, h);
    c.rect(x2, y + 2 * m, t, t);
  }
  c.fill("evenodd");
}
function qrDraw(c, Q, x, y, q, o) {
  const n = Q.n;
  const m = q / n;
  const fin = function (i, j) {
    return i < 7 && j < 7 || i >= n - 7 && j < 7 || i < 7 && j >= n - 7;
  };
  c.fillStyle = o.fill;
  qrMods(c, Q.m, n, x, y, m, o.d, fin);
  c.fillStyle = o.eye || o.fill;
  qrEye(c, x, y, m, o.e);
  qrEye(c, x + (n - 7) * m, y, m, o.e);
  qrEye(c, x, y + (n - 7) * m, m, o.e);
}
/* 自动换行：英文单词/链接整体换行，中文逐字，标点不落行首，超出行数以省略号结尾 */
function qrWrap(c, t, w, max) {
  const tk = t.match(/[A-Za-z0-9\u00C0-\u024F'’._~:/?#&=%+@!,;()-]+|\s+|[\s\S]/gu) || [];
  let ln = [];
  let cur = "";
  function push() {
    ln.push(cur.replace(/\s+$/, ""));
    cur = "";
  }
  tk.forEach(function (s) {
    if (/^\s+$/.test(s)) {
      if (cur && cur.slice(-1) !== " ") cur += " ";
      return;
    }
    if (c.measureText(cur + s).width <= w) {
      cur += s;
      return;
    }
    if (/^[，。、；：！？）》」』”’,.;:!?)\]]$/.test(s)) {
      cur += s;
      return;
    }
    if (cur) push();
    if (c.measureText(s).width <= w) {
      cur = s;
      return;
    }
    Array.from(s).forEach(function (ch) {
      if (cur && c.measureText(cur + ch).width > w) push();
      cur += ch;
    });
  });
  if (cur) push();
  if (ln.length > max) {
    ln = ln.slice(0, max);
    let s = ln[max - 1];
    while (s && c.measureText(s + "…").width > w) s = s.slice(0, -1);
    ln[max - 1] = s + "…";
  }
  return ln;
}
/* 编辑区语法：# 顶部标题 / ``` 二维码内容 ``` / ## 副标题 / **底部字** */
function kcQrParse(src) {
  const L = String(src).replace(/\r\n?/g, "\n").split("\n");
  const r = {
    title: "",
    content: "",
    sub: "",
    foot: ""
  };
  let i = 0;
  let m;
  let url = "";
  function pl(s) {
    return s.replace(/\*\*|__|`/g, "").replace(/^\*|\*$/g, "").trim();
  }
  while (i < L.length) {
    const l = L[i];
    if (/^\s*(```|~~~)/.test(l)) {
      const cd = [];
      i++;
      while (i < L.length && !/^\s*(```|~~~)/.test(L[i])) {
        cd.push(L[i]);
        i++;
      }
      i++;
      if (!r.content) r.content = cd.join("\n").replace(/^\s+|\s+$/g, "");
      continue;
    }
    if (m = l.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/)) {
      if (m[1].length === 1) {
        if (!r.title) r.title = pl(m[2]);
      } else if (!r.sub) r.sub = pl(m[2]);
    } else if (m = l.match(/^\s*(?:\*\*|__)(.+?)(?:\*\*|__)\s*$/)) {
      if (!r.foot) r.foot = pl(m[1]);
    } else if (m = l.match(/^\s*(?:\*|_)([^*_].*?)(?:\*|_)\s*$/)) {
      if (!r.foot) r.foot = pl(m[1]);
    } else if (!url && /^\s*https?:\/\/\S+\s*$/i.test(l)) url = l.trim();
    i++;
  }
  if (!r.content) r.content = url;
  return r;
}
let QR_MEMO = {
  t: null,
  e: -1,
  q: null
};
function qrMake(t) {
  if (QR_MEMO.t !== t || QR_MEMO.e !== KC.q.ec) {
    QR_MEMO = {
      t: t,
      e: KC.q.ec,
      q: QRE(t, KC.q.ec)
    };
  }
  return QR_MEMO.q;
}
function qrG() {
  return KC.q.g != null ? KC.q.g : KC_QT[KC.q.s].g;
}
function qrEy() {
  return KC.q.ey != null ? KC.q.ey : KC_QT[KC.q.s].ey || "";
}
function qrCardPath(c, L, st) {
  if (st.shape) st.shape(c, L);else qrRR(c, 0, 0, L.W, L.H, L.r);
}

/* 与小红书卡片相同：整张卡片就是画布，没有外层背景；尺寸取卡片比例（宽 1080，导出按比例放大） */
function kcQrDraw(cv, sc, d) {
  const st = KC_QT[KC.q.s];
  const Q = qrMake(d.content);
  const c = cv.getContext("2d");
  const g = kcGeo();
  const W = g.w;
  const H = g.h;
  const p = {};
  ["a", "b", "card", "accent", "accent2", "text", "plate"].forEach(function (x) {
    p[x] = kcCol(x);
  });
  cv.width = Math.round(W * sc);
  cv.height = Math.round(H * sc);
  c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  c.textBaseline = "middle";
  const k = cv.width / W;
  const fam = kcFontCss() || KC_FONTS[st.ff][1];
  function fnt(wt, sz) {
    c.font = wt + " " + sz + "px " + fam;
  }
  const CM = !!KC.q.card;
  const al = CM ? "left" : kcAlign();
  const ip = CM ? Math.max(st.ip, 80) : st.ip;
  const ix = ip;
  let iw = W - 2 * ip;
  const iy = ip;
  const ih = H - 2 * ip;
  const bar = CM && st.cmd ? 48 : 0;
  const CMP = CM ? Math.round(Math.min(360, 0.55 * (H - bar))) : 0;
  if (CM) iw = W - 2 * ip - CMP - 48;
  function blk(t, wt, sz, ml, lh, ls) {
    if (!t) return null;
    fnt(wt, sz);
    c.letterSpacing = ls ? ls * sz + "px" : "0px";
    const ln = qrWrap(c, t, iw, ml);
    c.letterSpacing = "0px";
    return {
      ln: ln,
      wt: wt,
      sz: sz,
      lh: sz * lh,
      h: ln.length * sz * lh,
      ls: ls
    };
  }
  const HD = CM ? 0 : st.hd || 0;
  const gH = HD ? st.hg || 34 : 0;
  let kk = 1;
  let SX;
  let T;
  let S;
  let F;
  let P;
  let gT;
  let gS;
  let gF;
  for (;;) {
    T = blk(d.title, st.tw, Math.round((CM ? 72 : 64) * KC.fs * kk), 2, 1.28, st.ls);
    S = blk(d.sub, 600, Math.round(40 * KC.fs * kk), 2, 1.35);
    F = blk(d.foot, st.fw || 400, Math.round(28 * KC.fs * kk), 2, 1.4);
    gT = T ? 40 : 0;
    gS = S ? 30 : 0;
    gF = F ? 22 : 0;
    SX = S ? st.sx || 0 : 0;
    if (CM) {
      P = CMP;
      if ((T ? T.h + gT : 0) + (S ? S.h + gS : 0) + (F ? F.h + gF : 0) <= P || kk <= 0.5) break;
      kk -= 0.05;
      continue;
    }
    P = Math.min(iw, ih - HD - gH - (T ? T.h + gT : 0) - (S ? S.h + gS + SX : 0) - (F ? F.h + gF : 0), st.pm || 720);
    if (P >= 360 || kk <= 0.5) break;
    kk -= 0.05;
  }
  P = Math.max(P, 160);
  const tot = HD + gH + (T ? T.h + gT : 0) + P + (S ? gS + S.h + SX : 0) + (F ? gF + F.h : 0);
  const y0 = st.sp ? iy : iy + Math.max(0, (ih - tot) / 2);
  const hy = y0;
  let ty = hy + HD + gH;
  let py = ty + (T ? T.h + gT : 0);
  let sy = py + P + gS;
  let fy = sy + (S ? S.h + SX : 0) + gF;
  if (st.sp) {
    const tE = ty + (T ? T.h : 0);
    const bS = F ? iy + ih - F.h - gF : iy + ih;
    py = tE + Math.max(gT, (bS - tE - (P + (S ? gS + S.h + SX : 0))) / 2);
    sy = py + P + gS;
    if (F) fy = iy + ih - F.h;
  }
  if (CM) {
    const m0 = P / (Q.n + 8);
    const c0 = (H - bar - P) / 2;
    let cT = c0 + 4 * m0;
    let cB = c0 + P - 4 * m0;
    if ((T ? T.h + gT : 0) + (S ? S.h + gS : 0) + (F ? F.h + gF : 0) > cB - cT) {
      cT = c0;
      cB = c0 + P;
    }
    ty = cT;
    py = c0;
    sy = ty + (T ? T.h + gT : 0);
    fy = cB - (F ? F.h : 0);
  }
  const L = {
    W: W,
    H: H,
    r: KC.q.rd != null ? KC.q.rd : st.r || 0,
    bar: bar,
    tb: T ? ty + T.h : 0,
    dv: T && !CM ? py - gT / 2 : 0,
    k: k
  };
  c.save();
  c.beginPath();
  qrCardPath(c, L, st);
  c.clip(st.eo ? "evenodd" : "nonzero");
  c.fillStyle = p.card;
  c.fillRect(0, 0, W, H);
  const dc = CM && st.cmd ? st.cmd : st.deco;
  if (dc) {
    c.save();
    dc(c, p, L);
    c.restore();
  }
  c.restore();
  if (st.hdr && HD) st.hdr(c, p, {
    cx: W / 2,
    y: hy,
    h: HD,
    k: k
  });
  const tx = al === "center" ? W / 2 : ix;
  function put(b, y, col, glow) {
    if (!b) return;
    c.save();
    fnt(b.wt, b.sz);
    c.textAlign = al === "center" ? "center" : "left";
    c.fillStyle = col;
    c.letterSpacing = b.ls ? b.ls * b.sz + "px" : "0px";
    if (glow) {
      c.shadowColor = glow;
      c.shadowBlur = 22 * k;
    }
    b.ln.forEach(function (s, i) {
      c.fillText(s, tx, y + i * b.lh + b.lh / 2);
    });
    c.restore();
  }
  put(T, ty, p[CM && st.tkc || st.tk || "text"], st.tg);
  put(S, sy, kcRgba(p.text, 0.85));
  put(F, fy, st.fc || (st.fk ? p[st.fk] : kcRgba(p.text, 0.55)));
  if (st.ul && S) {
    c.fillStyle = p.accent2;
    c.beginPath();
    qrRR(c, al === "center" ? W / 2 - 85 : ix, sy + S.h + 22, 170, 9, 4.5);
    c.fill();
  }
  const px = CM ? W - ip - P : W / 2 - P / 2;
  c.save();
  c.beginPath();
  qrRR(c, px, py, P, P, st.pr);
  if (st.ps) {
    c.shadowColor = st.ps;
    c.shadowBlur = 40 * k;
    c.shadowOffsetY = 14 * k;
  }
  c.fillStyle = p.plate;
  c.fill();
  c.restore();
  if (st.pb) {
    c.save();
    c.beginPath();
    qrRR(c, px + 1, py + 1, P - 2, P - 2, st.pr);
    c.strokeStyle = st.pb;
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
  const mm = P / (Q.n + 8);
  const q = mm * Q.n;
  const qx = px + 4 * mm;
  const qy = py + 4 * mm;
  const fill = qrG() ? qrLin(c, qx, qy, qx + q, qy + q, p.accent, p.accent2) : p.accent;
  const ey = qrEy();
  qrDraw(c, Q, qx, qy, q, {
    d: KC.q.d,
    e: KC.q.e,
    fill: fill,
    eye: ey ? ey : null
  });
}
export const KC_QT = {
  clean: {
    name: "简约白",
    al: "center",
    a: "#eef2f7",
    b: "#d9e2ec",
    card: "#ffffff",
    accent: "#111827",
    accent2: "#0f766e",
    text: "#111827",
    plate: "#ffffff",
    ff: "hei",
    tw: 700,
    ip: 72,
    pr: 28,
    pb: "rgba(17,24,39,0.12)",
    cmd: function (c, p, L) {
      c.fillStyle = p.accent2;
      c.fillRect(0, L.H - L.bar, L.W, L.bar);
    },
    deco: function (c, p, L) {
      const g = c.createLinearGradient(0, L.H * 0.5, 0, L.H);
      g.addColorStop(0, kcRgba(p.b, 0));
      g.addColorStop(1, kcRgba(p.b, 0.9));
      c.fillStyle = g;
      c.fillRect(0, 0, L.W, L.H);
      c.fillStyle = p.accent;
      c.fillRect(0, 0, L.W, 10);
    }
  },
  aurora: {
    name: "极光渐变",
    al: "center",
    a: "#6366f1",
    b: "#ec4899",
    card: "#ffffff",
    accent: "#4f46e5",
    accent2: "#db2777",
    text: "#312e81",
    plate: "#ffffff",
    g: 1,
    ff: "hei",
    tw: 800,
    ip: 84,
    pr: 32,
    pb: "rgba(79,70,229,0.14)",
    deco: function (c, p, L) {
      qrGlow(c, 0, 0, L.W * 0.9, p.a, 0.32);
      qrGlow(c, L.W, L.H, L.W, p.b, 0.32);
      c.beginPath();
      qrRR(c, 28, 28, L.W - 56, L.H - 56, Math.max(0, L.r - 14) || 40);
      c.strokeStyle = qrLin(c, 0, 0, L.W, L.H, p.accent, p.accent2);
      c.lineWidth = 4;
      c.stroke();
    }
  },
  neon: {
    name: "暗夜霓虹",
    al: "center",
    a: "#050816",
    b: "#111a3d",
    card: "#0b1226",
    accent: "#0e7490",
    accent2: "#6d28d9",
    text: "#e0f2fe",
    plate: "#ffffff",
    g: 1,
    ff: "hei",
    tw: 800,
    ip: 84,
    pr: 24,
    ps: "rgba(34,211,238,0.35)",
    tg: "#22d3ee",
    deco: function (c, p, L) {
      c.fillStyle = qrLin(c, 0, 0, 0, L.H, p.a, p.b);
      c.fillRect(0, 0, L.W, L.H);
      c.strokeStyle = "rgba(34,211,238,0.06)";
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i <= Math.max(L.W, L.H); i += 54) {
        c.moveTo(i, 0);
        c.lineTo(i, L.H);
        c.moveTo(0, i);
        c.lineTo(L.W, i);
      }
      c.stroke();
      qrGlow(c, L.W / 2, 0, 820, "#22d3ee", 0.2);
      c.beginPath();
      qrRR(c, 22, 22, L.W - 44, L.H - 44, Math.max(0, L.r - 8) || 30);
      c.shadowColor = "rgba(34,211,238,0.75)";
      c.shadowBlur = 30 * L.k;
      c.strokeStyle = qrLin(c, 0, 0, L.W, L.H, "#22d3ee", "#a855f7");
      c.lineWidth = 4;
      c.stroke();
    }
  },
  paper: {
    name: "暖色纸质",
    al: "center",
    a: "#efe2cb",
    b: "#dcc6a0",
    card: "#fffaf0",
    accent: "#3b2a1a",
    accent2: "#7c2d12",
    text: "#4a3626",
    plate: "#fffaf0",
    ey: "#7c2d12",
    ff: "song",
    tw: 800,
    ip: 96,
    pr: 8,
    pb: "rgba(124,45,18,0.35)",
    deco: function (c, p, L) {
      const g = c.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * 0.45, L.W / 2, L.H / 2, Math.max(L.W, L.H) * 0.85);
      g.addColorStop(0, "rgba(120,80,30,0)");
      g.addColorStop(1, "rgba(120,80,30,0.22)");
      c.fillStyle = g;
      c.fillRect(0, 0, L.W, L.H);
      c.beginPath();
      qrRR(c, 34, 34, L.W - 68, L.H - 68, 6);
      c.strokeStyle = kcRgba(p.accent2, 0.55);
      c.lineWidth = 3;
      c.stroke();
      c.beginPath();
      c.rect(46, 46, L.W - 92, L.H - 92);
      c.strokeStyle = kcRgba(p.accent2, 0.3);
      c.lineWidth = 1.5;
      c.stroke();
    }
  },
  gold: {
    name: "黑金典雅",
    al: "center",
    a: "#050505",
    b: "#171208",
    card: "#0f0d09",
    accent: "#17120a",
    accent2: "#3a2c0a",
    text: "#e3c36a",
    plate: "#f7f0dc",
    ey: "#9a7414",
    ff: "song",
    tw: 700,
    ls: 0.12,
    ip: 100,
    pr: 8,
    ps: "rgba(0,0,0,0.55)",
    deco: function (c, p, L) {
      c.fillStyle = qrLin(c, 0, 0, L.W, L.H, p.a, p.b);
      c.fillRect(0, 0, L.W, L.H);
      qrGlow(c, L.W / 2, L.H / 2, Math.max(L.W, L.H) * 0.6, "#d4af37", 0.12);
      c.strokeStyle = kcRgba(p.text, 0.9);
      c.lineWidth = 3;
      c.beginPath();
      c.rect(36, 36, L.W - 72, L.H - 72);
      c.stroke();
      c.strokeStyle = kcRgba(p.text, 0.45);
      c.lineWidth = 1.5;
      c.beginPath();
      c.rect(52, 52, L.W - 104, L.H - 104);
      c.stroke();
      c.fillStyle = p.text;
      [[36, 36], [L.W - 36, 36], [36, L.H - 36], [L.W - 36, L.H - 36]].forEach(function (o) {
        const x = o[0];
        const y = o[1];
        c.beginPath();
        c.moveTo(x, y - 12);
        c.lineTo(x + 12, y);
        c.lineTo(x, y + 12);
        c.lineTo(x - 12, y);
        c.closePath();
        c.fill();
      });
    }
  },
  mint: {
    name: "清新薄荷",
    al: "center",
    a: "#c8f7e4",
    b: "#bde6fb",
    card: "#ffffff",
    accent: "#047857",
    accent2: "#0369a1",
    text: "#065f46",
    plate: "#f3fdf9",
    g: 1,
    ff: "hei",
    tw: 800,
    ip: 84,
    pr: 48,
    pb: "rgba(4,120,87,0.18)",
    deco: function (c, p, L) {
      qrGlow(c, 0, 0, L.W * 0.9, "#34d399", 0.3);
      qrGlow(c, L.W, L.H, L.W, "#38bdf8", 0.28);
      c.fillStyle = kcRgba(p.a, 0.6);
      [[110, 130, 140], [L.W - 100, L.H - 130, 190], [L.W - 110, 110, 60], [80, L.H - 110, 55]].forEach(function (o) {
        c.beginPath();
        qrCirc(c, o[0], o[1], o[2]);
        c.fill();
      });
    }
  },
  ticket: {
    name: "复古票券",
    al: "center",
    a: "#efe3cc",
    b: "#e8d8b8",
    card: "#fff8e8",
    accent: "#7c2d12",
    accent2: "#b45309",
    text: "#5b3a1a",
    plate: "#fff8e8",
    ff: "mono",
    tw: 800,
    ip: 80,
    pr: 20,
    pb: "rgba(124,45,18,0.3)",
    eo: 1,
    shape: function (c, L) {
      qrRR(c, 0, 0, L.W, L.H, L.r);
      if (L.dv) {
        qrCirc(c, 0, L.dv, 34);
        qrCirc(c, L.W, L.dv, 34);
      }
    },
    deco: function (c, p, L) {
      c.fillStyle = kcRgba(p.accent, 0.06);
      for (let y = 15; y < L.H; y += 30) for (let x = 15; x < L.W; x += 30) {
        c.beginPath();
        c.arc(x, y, 2, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = p.accent2;
      c.fillRect(0, 0, L.W, 18);
      if (L.dv) {
        c.setLineDash([14, 11]);
        c.strokeStyle = kcRgba(p.accent, 0.4);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(60, L.dv);
        c.lineTo(L.W - 60, L.dv);
        c.stroke();
      }
    }
  },
  hazard: {
    name: "警报标志",
    al: "center",
    a: "#111827",
    b: "#facc15",
    card: "#facc15",
    accent: "#111827",
    accent2: "#374151",
    text: "#111827",
    plate: "#ffffff",
    ff: "hei",
    tw: 800,
    ip: 124,
    pr: 30,
    pm: 640,
    hd: 132,
    hg: 40,
    sp: 1,
    r: 56,
    fw: 700,
    fc: "#1f2937",
    pd: "sq",
    pe: "sq",
    deco: function (c, p, L) {
      c.fillStyle = p.b;
      c.fillRect(0, 0, L.W, L.H);
      c.strokeStyle = p.a;
      c.lineWidth = 46;
      c.beginPath();
      for (let t = -L.H; t < L.W + L.H; t += 130) {
        c.moveTo(t, L.H);
        c.lineTo(t + L.H, 0);
      }
      c.stroke();
      c.beginPath();
      qrRR(c, 62, 62, L.W - 124, L.H - 124, 44);
      c.fillStyle = p.card;
      c.fill();
    },
    hdr: function (c, p, o) {
      const x = o.cx;
      const y0 = o.y + 9;
      const hh = o.h - 18;
      const ww = o.h * 1.12;
      c.save();
      c.beginPath();
      c.moveTo(x, y0);
      c.lineTo(x + ww / 2, y0 + hh);
      c.lineTo(x - ww / 2, y0 + hh);
      c.closePath();
      c.fillStyle = c.strokeStyle = p.text;
      c.lineJoin = "round";
      c.lineWidth = 18;
      c.fill();
      c.stroke();
      c.fillStyle = p.card;
      c.beginPath();
      qrRR(c, x - 9, y0 + hh * 0.36, 18, hh * 0.38, 9);
      qrCirc(c, x, y0 + hh * 0.86, 10);
      c.fill();
      c.restore();
    }
  },
  board: {
    name: "木框黑板",
    al: "center",
    a: "#8b5a2b",
    b: "#5e3a17",
    card: "#212a24",
    accent: "#212a24",
    accent2: "#2f4a3a",
    text: "#f4f6f1",
    plate: "#ffffff",
    ff: "hei",
    tw: 800,
    ip: 116,
    pr: 44,
    pm: 700,
    sp: 1,
    r: 64,
    fw: 700,
    fc: "#fcd980",
    pd: "gap",
    pe: "round",
    deco: function (c, p, L) {
      const d = (L.W + L.H) * 0.25;
      const x = L.W / 2;
      const y = L.H / 2;
      const g = c.createLinearGradient(x - d, y - d, x + d, y + d);
      g.addColorStop(0, p.a);
      g.addColorStop(1, p.b);
      c.fillStyle = g;
      c.fillRect(0, 0, L.W, L.H);
      c.fillStyle = p.card;
      c.fillRect(56, 56, L.W - 112, L.H - 112);
      c.beginPath();
      c.rect(56, 56, L.W - 112, L.H - 112);
      c.rect(62, 62, L.W - 124, L.H - 124);
      c.fillStyle = "rgba(0,0,0,0.28)";
      c.fill("evenodd");
    }
  },
  wechat: {
    name: "微信风格",
    al: "center",
    a: "#18a449",
    b: "#16a34a",
    card: "#effcf3",
    accent: "#16532d",
    accent2: "#15803d",
    text: "#14532d",
    plate: "#ffffff",
    ff: "hei",
    tw: 800,
    tk: "plate",
    tkc: "accent",
    ip: 100,
    pr: 50,
    pm: 660,
    sp: 1,
    sx: 30,
    ul: 1,
    fw: 700,
    fk: "accent2",
    r: 44,
    pd: "gap",
    pe: "round",
    cmd: function (c, p, L) {
      const y = L.H - L.bar;
      c.beginPath();
      c.rect(0, y, L.W, L.bar);
      c.clip();
      c.fillStyle = qrLin(c, 0, 0, L.W, 0, p.a, p.b);
      c.fillRect(0, y, L.W, L.bar);
      c.fillStyle = "rgba(255,255,255,0.14)";
      c.beginPath();
      qrCirc(c, L.W - 70, L.H, 80);
      qrCirc(c, 50, y, 36);
      c.fill();
    },
    deco: function (c, p, L) {
      const h = L.tb + 104;
      c.beginPath();
      c.rect(0, 0, L.W, h);
      c.clip();
      c.fillStyle = qrLin(c, 0, 0, L.W, 0, p.a, p.b);
      c.fillRect(0, 0, L.W, h);
      c.fillStyle = "rgba(255,255,255,0.14)";
      c.beginPath();
      qrCirc(c, L.W - 80, 70, 190);
      qrCirc(c, 40, h - 10, 140);
      c.fill();
    }
  }
};
export function kcQrRender() {
  kcClearExtra();
  const cv = $("kcQrC");
  const ph = $("kcQrPh");
  const d = kcQrParse(wxEditor.value);
  let msg = "";
  if (d.content) {
    try {
      qrMake(d.content);
    } catch (e) {
      msg = "内容过长，超出二维码容量，请缩短后重试";
    }
  }
  if (!d.content || msg) {
    cv.style.display = "none";
    ph.hidden = false;
    ph.querySelector(".kc-qrmsg").textContent = msg;
    kcStage.style.height = "";
    return;
  }
  ph.hidden = true;
  cv.style.display = "block";
  const g = kcGeo();
  const w = kcStage.clientWidth || 360;
  const h = Math.round(w * g.h / g.w) + "px";
  if (kcStage.style.height !== h) kcStage.style.height = h;
  kcQrDraw(cv, Math.max(240, Math.min(Math.round(w * (window.devicePixelRatio || 1)), 1600)) / g.w, d);
}
export async function kcQrExport(copy) {
  const d = kcQrParse(wxEditor.value);
  if (!d.content) {
    toast("请先在编辑区输入二维码内容", "er");
    return;
  }
  setStat("正在生成图片…", "var(--muted)");
  try {
    qrMake(d.content);
    const cv = document.createElement("canvas");
    const g = kcGeo();
    kcQrDraw(cv, Math.min(g.s, 16000 / Math.max(g.w, g.h)), d);
    const blob = await new Promise(function (r) {
      cv.toBlob(r, "image/png");
    });
    if (!blob) throw new Error("empty");
    if (copy) {
      if (!(navigator.clipboard && window.ClipboardItem)) throw new Error("noclip");
      await navigator.clipboard.write([new ClipboardItem({
        "image/png": blob
      })]);
      flashStatus("图片已复制");
    } else {
      kcSaveBlob(blob, "qrcode-" + KC.q.s + "-" + (KC.q.card ? "card" : KC.ratio.replace(":", "x")) + ".png");
      flashStatus("图片已保存");
    }
  } catch (err) {
    console.error(err);
    toast(copy ? "复制图片失败，请改用保存" : "生成图片失败", "er");
    restoreStatus();
  }
}
/* 码点/定位点样式缩略图 */
function kcQrThumbs() {
  const P = ["11010011", "01101100", "10011010", "11100101", "01011011", "10110100", "01101011", "11010110"].map(function (r) {
    return r.split("").map(Number);
  });
  document.querySelectorAll("#kcQrMenu canvas").forEach(function (cv) {
    const c = cv.getContext("2d");
    c.clearRect(0, 0, 88, 88);
    c.fillStyle = getComputedStyle(cv).color;
    if (cv.dataset.d) qrMods(c, P, 8, 8, 8, 9, cv.dataset.d);else qrEye(c, 9, 9, 10, cv.dataset.e);
  });
}
export function kcQrSyncUi() {
  const q = KC.q;
  const st = KC_QT[q.s];
  const g = qrG();
  const ey = qrEy();
  function on(sel, val) {
    $("kcQrMenu").querySelectorAll("[" + sel + "]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute(sel) === String(val));
    });
  }
  on("data-qd", q.d);
  on("data-qe", q.e);
  on("data-qg", g ? 1 : 0);
  on("data-qey", ey ? 1 : 0);
  on("data-qec", q.ec);
  $("kcQa").value = kcCol("accent");
  $("kcQb").value = kcCol("accent2");
  $("kcQb").hidden = !g;
  $("kcQe").value = ey || kcCol("accent");
  $("kcQe").hidden = !ey;
  $("kcQp").value = kcCol("plate");
  const rdv = q.rd != null ? q.rd : st.r || 0;
  $("kcRd").value = rdv;
  $("kcRdV").textContent = rdv;
  kcRatioMenu.classList.toggle("kc-cardon", !!q.card);
  kcRatioMenu.querySelectorAll("[data-kcm]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.kcm === (q.card ? "1" : "0"));
  });
  kcQrThumbs();
}
function kcBuildThemeMenu() {
  const src = KC.type === "qr" ? KC_QT : KC_THEMES;
  kcThemeMenu.textContent = "";
  Object.keys(src).forEach(function (id) {
    const t = src[id];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dd-item";
    b.dataset.kct = id;
    b.innerHTML = '<span class="kc-sw" style="background:linear-gradient(135deg,' + t.a + "," + t.b + ')"></span><span>' + t.name + "</span>";
    kcThemeMenu.appendChild(b);
  });
}
function kcApply() {
  kcSave();
  kcSyncUi();
  kcRender();
}
function kcQrInit() {
  $("kcRatioMenu").addEventListener("click", function (e) {
    const b = e.target.closest("[data-kcm]");
    if (!b) return;
    KC.q.card = b.dataset.kcm === "1";
    kcApply();
  });
  function chips(box, map, attr, key) {
    Object.keys(map).forEach(function (k) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "kc-chip";
      b.setAttribute(attr, k);
      b.innerHTML = '<canvas width="88" height="88" data-' + key + '="' + k + '"></canvas><span>' + map[k] + "</span>";
      $(box).appendChild(b);
    });
  }
  chips("kcQrDots", QR_DOTS, "data-qd", "d");
  chips("kcQrEyes", QR_EYES, "data-qe", "e");
  $("kcQrMenu").addEventListener("click", function (e) {
    const b = e.target.closest("button");
    if (!b) return;
    const q = KC.q;
    if (b.dataset.qd) q.d = b.dataset.qd;else if (b.dataset.qe) q.e = b.dataset.qe;else if (b.dataset.qg !== undefined) q.g = +b.dataset.qg;else if (b.dataset.qey !== undefined) q.ey = b.dataset.qey === "1" ? kcCol("accent2") : "";else if (b.dataset.qec !== undefined) q.ec = +b.dataset.qec;else return;
    kcApply();
  });
  [["kcQa", "accent"], ["kcQb", "accent2"], ["kcQp", "plate"]].forEach(function (a) {
    $(a[0]).addEventListener("input", function (e) {
      const id = kcTid();
      const o = KC.o[id] || (KC.o[id] = {});
      o[a[1]] = e.target.value;
      kcSave();
      kcQrRender();
    });
  });
  $("kcQe").addEventListener("input", function (e) {
    KC.q.ey = e.target.value;
    kcSave();
    kcQrRender();
  });
  $("kcQrMenu").parentNode.querySelector(":scope>.tb").addEventListener("click", kcQrThumbs);
}
export function kcInit() {
  function rng(v, a, b) {
    v = parseInt(v, 10);
    return v >= a && v <= b ? v : null;
  }
  try {
    const s = JSON.parse(storeGet(KCK) || "{}");
    if (s.type === "xhs" || s.type === "qr") KC.type = s.type;
    if (KC_THEMES[s.theme]) KC.theme = s.theme;
    if (KC_RATIOS[s.ratio] || s.ratio === "custom" || s.ratio === "long") KC.ratio = s.ratio;
    KC.cw = rng(s.cw, 200, 4000) || KC.cw;
    KC.ch = rng(s.ch, 200, 4000) || KC.ch;
    KC.lw = rng(s.lw, 480, 1600) || KC.lw;
    if (s.fs >= 0.7 && s.fs <= 2) KC.fs = s.fs;
    if (s.o && typeof s.o === "object") KC.o = s.o;
    if (s.al === "left" || s.al === "center") KC.align = s.al;
    const sq = s.q;
    if (sq && typeof sq === "object") {
      if (KC_QT[sq.s]) KC.q.s = sq.s;
      if (QR_DOTS[sq.d]) KC.q.d = sq.d;
      if (QR_EYES[sq.e]) KC.q.e = sq.e;
      if (sq.g === 0 || sq.g === 1) KC.q.g = sq.g;
      if (sq.ec >= 0 && sq.ec <= 3) KC.q.ec = sq.ec | 0;
      if (sq.ey === "" || /^#[0-9a-f]{6}$/i.test(sq.ey)) KC.q.ey = sq.ey;
      if (sq.rd >= 0 && sq.rd <= 100) KC.q.rd = sq.rd;
      if (sq.card === true) KC.q.card = true;
    }
    if (s.rd >= 0 && s.rd <= 100) KC.rd = s.rd;
    if (s.sh >= 0 && s.sh <= 100) KC.sh = s.sh;
    KC.dt = s.dt === true;
    if (s.ba >= 0 && s.ba <= 100) KC.ba = s.ba;
    if (s.bb >= 0 && s.bb <= 60) KC.bb = s.bb;
  } catch (e) {}
  const bg = storeGet(KCK + "-bg");
  KC.bg = bg && /^data:image\//.test(bg) ? bg : null;
  kcBuildThemeMenu();
  kcQrInit();
  Object.keys(KC_RATIOS).forEach(function (r) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dd-item";
    b.dataset.kcr = r;
    b.innerHTML = "<span>" + r + "</span><code>" + KC_RATIOS[r][0] + "×" + KC_RATIOS[r][1] + "</code>";
    kcRatioMenu.insertBefore(b, $("kcRatioSep"));
  });
  [["long", "长图", "高度自适应"], ["custom", "自定义", "宽 × 高"]].forEach(function (x) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dd-item";
    b.dataset.kcr = x[0];
    b.innerHTML = "<span>" + x[1] + "</span><code>" + x[2] + "</code>";
    kcRatioMenu.insertBefore(b, $("kcRatioSep"));
  });
  kcSyncUi();
  kcStyle();
  if (KC.bg) kcBgDecode(function () {
    kcStyle();
  });
  kcBtn.addEventListener("click", function () {
    togglePanel("kc");
  });
  $("kcTypeMenu").addEventListener("click", function (e) {
    const b = e.target.closest("[data-kcty]");
    if (!b) return;
    KC.type = b.dataset.kcty;
    KC.sel = 0;
    kcBuildThemeMenu();
    kcSave();
    kcSyncUi();
    kcRender();
    closeDropdowns();
  });
  kcStage.addEventListener("click", function (e) {
    if (KC.type !== "xhs") return;
    const c = e.target.closest(".kc-card");
    const i = c ? kcCards().indexOf(c) : -1;
    if (i >= 0 && i !== KC.sel) {
      KC.sel = i;
      kcStyle();
    }
  });
  kcThemeMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-kct]");
    if (!b) return;
    if (KC.type === "qr") {
      KC.q.s = b.dataset.kct;
      const t0 = KC_QT[KC.q.s];
      if (t0.pd) KC.q.d = t0.pd;
      if (t0.pe) KC.q.e = t0.pe;
    } else KC.theme = b.dataset.kct;
    kcSave();
    kcSyncUi();
    kcRender();
    closeDropdowns();
  });
  kcRatioMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-kcr]");
    if (!b) return;
    KC.ratio = b.dataset.kcr;
    KC.q.card = false;
    kcSave();
    kcSyncUi();
    kcRender();
    if (KC.ratio !== "custom" && KC.ratio !== "long") closeDropdowns();
  });
  [["kcCw", "cw"], ["kcCh", "ch"]].forEach(function (a) {
    const el = $(a[0]);
    el.addEventListener("input", function () {
      const v = parseInt(el.value, 10);
      if (v >= 200 && v <= 4000) {
        KC[a[1]] = v;
        kcSave();
        kcRender();
      }
    });
    el.addEventListener("change", function () {
      const v = Math.min(4000, Math.max(200, parseInt(el.value, 10) || KC[a[1]]));
      KC[a[1]] = v;
      el.value = v;
      kcSave();
      kcRender();
    });
  });
  $("kcLw").addEventListener("input", function (e) {
    KC.lw = parseInt(e.target.value, 10);
    $("kcLwV").textContent = KC.lw + "px";
    kcSave();
    kcRender();
  });
  Object.keys(KC_KEYS).forEach(function (k) {
    $(KC_KEYS[k]).addEventListener("input", function (e) {
      const id = kcTid();
      const o = KC.o[id] || (KC.o[id] = {});
      o[k] = e.target.value;
      kcSave();
      kcStyle();
    });
  });
  /* 事件委托：设置菜单里的对齐 / 日期按钮 */
  $("kcSetMenu").addEventListener("click", function (e) {
    const al = e.target.closest("[data-kca]");
    if (al) {
      KC.align = al.dataset.kca;
      kcSave();
      kcSyncUi();
      kcRender();
      return;
    }
    const dt = e.target.closest("[data-kcd]");
    if (dt) {
      KC.dt = dt.dataset.kcd === "1";
      kcSave();
      kcSyncUi();
      kcStyle();
    }
  });
  kcFs.addEventListener("input", function () {
    KC.fs = kcFs.value / 100;
    kcFsV.textContent = kcFs.value + "%";
    kcSave();
    kcRender();
  });
  Object.keys(KC_FONTS).forEach(function (k) {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = KC_FONTS[k][0];
    $("kcFf").appendChild(o);
  });
  $("kcFf").value = KC.ff;
  $("kcFf").addEventListener("change", function (e) {
    KC.ff = e.target.value;
    kcSyncUi();
    kcRender();
    if (KC.ff === "sys" && !$("kcSysList").children.length) kcLoadSysFonts();
  });
  function kcSysApply() {
    KC.sf = $("kcSysIn").value.trim();
    kcRender();
  }
  $("kcSysIn").addEventListener("change", kcSysApply);
  $("kcSysIn").addEventListener("input", function (e) {
    const v = e.target.value;
    if (Array.prototype.some.call($("kcSysList").options, function (o) {
      return o.value === v;
    })) kcSysApply();
  });
  $("kcRd").addEventListener("input", function (e) {
    const v = parseInt(e.target.value, 10);
    if (KC.type === "qr") KC.q.rd = v;else KC.rd = v;
    $("kcRdV").textContent = v;
    kcSave();
    kcStyle();
  });
  $("kcSh").addEventListener("input", function (e) {
    const v = parseInt(e.target.value, 10);
    KC.sh = v;
    $("kcShV").textContent = v;
    kcSave();
    kcStyle();
  });
  $("kcBgPick").addEventListener("click", function () {
    $("kcBgFile").click();
  });
  $("kcBgFile").addEventListener("change", function (e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\//.test(f.type)) {
      toast("请选择图片文件", "er");
      return;
    }
    kcBgLoad(f).then(function (d) {
      KC.bg = d;
      if (KC.ba === 100 && !KC.bb) {
        KC.ba = 70;
        KC.bb = 12;
      }
      kcBgDecode(function () {
        kcSaveBg();
        kcSave();
        kcSyncUi();
        kcRender();
      });
    }).catch(function () {
      toast("图片读取失败", "er");
    });
  });
  $("kcBgClr").addEventListener("click", function () {
    KC.bg = null;
    kcBgDecode();
    kcSaveBg();
    kcSyncUi();
    kcRender();
  });
  $("kcBa").addEventListener("input", function (e) {
    KC.ba = parseInt(e.target.value, 10);
    $("kcBaV").textContent = KC.ba + "%";
    kcSave();
    kcStyle();
  });
  $("kcBb").addEventListener("input", function (e) {
    KC.bb = parseInt(e.target.value, 10);
    $("kcBbV").textContent = KC.bb;
    kcSave();
    kcStyle();
  });
  $("kcReset").addEventListener("click", function () {
    if (KC.type === "qr") {
      delete KC.o[kcTid()];
      KC.align = null;
      KC.ff = "";
      KC.sf = "";
      KC.q.g = null;
      KC.q.ey = null;
      KC.q.rd = null;
      kcSave();
      kcSyncUi();
      kcRender();
      return;
    }
    delete KC.o[KC.theme];
    KC.align = null;
    KC.ba = 100;
    KC.bb = 0;
    KC.ff = "";
    KC.sf = "";
    KC.sh = 0;
    KC.dt = false;
    KC.rd = null;
    KC.bg = null;
    kcBgDecode();
    kcSaveBg();
    kcSave();
    kcSyncUi();
    kcRender();
  });
  kcSaveBtn.addEventListener("click", function () {
    kcExport(false);
  });
  kcCopyBtn.addEventListener("click", function () {
    kcExport(true);
  });
  if (window.ResizeObserver) new ResizeObserver(function () {
    if (panel === "kc") kcScale();
  }).observe(kcStage);
  window.addEventListener("resize", function () {
    if (panel === "kc") kcScale();
  });
}

/* ===== 初始化 ===== */
