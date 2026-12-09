/**
 * 数据图表模式
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initChart() 里，由 main.js 按原顺序调用）
 */
import { closeDropdowns, copyToClipboard, download, flashStatus, openModal, restoreStatus, toast } from './common.js';
import { $, TC, TS, apiModal, apiUrl, coarse, histClear, histModal, storeGet, storeSet, trApi, trClear, trCopy, trHist, trIn, trOut, trPaste, trSwap } from './core.js';
import { wxEditor } from './editor.js';
import { trCancel, trCount, trLoadCfg, trLoadHist, trLocalPrepare, trRenderHist, trRun, trSaveCfg, trSaveHist, trSchedule } from './translate.js';
import { togglePanel } from './panels.js';

/* ===== 数据图表模式：Markdown 表格 / 「名称：数值」→ SVG 图表（纯本地渲染，可复制/保存 PNG） ===== */
let chStage;
let chMenu;
let chThemeMenu;
let chName;
let chCopyBtn;
let chSaveBtn;
const CH_KEY = "nb_chart_v1";
let chCur = null;
export let chPanel;
export let chBtn;
const CH_FF = "system-ui,-apple-system,'PingFang SC','Microsoft YaHei','Noto Sans CJK SC',sans-serif";
const CH_TYPES = [["auto", "自动"], ["bar", "柱状图"], ["hbar", "条形图"], ["line", "折线图"], ["area", "面积图"], ["stack", "堆叠柱状图"], ["pie", "饼图"], ["donut", "环形图"], ["radar", "雷达图"]];
const CH_ALIAS = [[/堆叠|stack/i, "stack"], [/条形|横向|hbar|barh/i, "hbar"], [/柱|bar|column/i, "bar"], [/面积|area/i, "area"], [/折线|line/i, "line"], [/环|donut|ring/i, "donut"], [/饼|pie/i, "pie"], [/雷达|radar/i, "radar"]];
const CH_THEMES = {
  biz: {
    n: "商务蓝",
    bg: "#ffffff",
    tx: "#0f172a",
    sb: "#64748b",
    gr: "#e2e8f0",
    pal: ["#2563eb", "#0ea5e9", "#14b8a6", "#f59e0b", "#8b5cf6", "#ef4444"],
    grad: 1
  },
  night: {
    n: "暗夜科技",
    bg: ["#0b1020", "#16213f"],
    tx: "#e6edf7",
    sb: "#8aa0c0",
    gr: "#ffffff1f",
    pal: ["#22d3ee", "#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#60a5fa"],
    grad: 1,
    glow: 1
  },
  mag: {
    n: "财经杂志",
    bg: "#fbf6ec",
    tx: "#1c1917",
    sb: "#78716c",
    gr: "#d9d1bf",
    pal: ["#b91c1c", "#1e3a5f", "#b08d57", "#4d7c6f", "#6b7280", "#92400e"],
    ff: "Georgia,'Songti SC','Noto Serif CJK SC','SimSun',serif",
    rule: 1
  },
  mor: {
    n: "莫兰迪",
    bg: "#f3efe9",
    tx: "#3f3a36",
    sb: "#8c837a",
    gr: "#e0d9cf",
    pal: ["#8fa39a", "#c4a69a", "#8e9aaf", "#d6b98c", "#a98f9d", "#7d8f87"]
  },
  mono: {
    n: "极简黑白",
    bg: "#ffffff",
    tx: "#111111",
    sb: "#777777",
    gr: "#ececec",
    pal: ["#111111", "#555555", "#8a8a8a", "#b5b5b5", "#d4d4d4", "#2f2f2f"]
  },
  mint: {
    n: "清新薄荷",
    bg: ["#ecfdf5", "#f0f9ff"],
    tx: "#134e4a",
    sb: "#5f8a85",
    gr: "#c4e6df",
    pal: ["#10b981", "#06b6d4", "#6366f1", "#f59e0b", "#f43f5e", "#84cc16"],
    grad: 1
  }
};
const CH = {
  type: "auto",
  theme: "biz"
};
function chEsc(s) {
  return String(s).replace(/[&<>"]/g, function (c) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;"
    }[c];
  });
}
function chTw(s, z) {
  let w = 0;
  for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? z : z * 0.56;
  return w;
}
function chCut(s, z, max) {
  if (chTw(s, z) <= max) return s;
  while (s.length > 1 && chTw(s + "…", z) > max) s = s.slice(0, -1);
  return s + "…";
}
function chNum(x) {
  const v = parseFloat(String(x).replace(/[,，\s%％]/g, "").replace(/[^\d.\-eE]/g, ""));
  return isFinite(v) ? v : 0;
}
function chFmt(v) {
  return (+v.toFixed(2)).toLocaleString("en-US", {
    maximumFractionDigits: 2
  });
}
function chInk(c) {
  let h = c.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, "$&$&");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#111111" : "#ffffff";
}
function chFlag(v) {
  if (v == null) return null;
  return /关|off|否|无|false|hide|隐藏|no/i.test(v) ? false : /开|on|显示|是|true|show|yes/i.test(v) ? true : null;
}
function chParse(text) {
  const d = {
    title: "",
    sub: "",
    type: "",
    unit: "",
    labels: null,
    legend: null,
    note: "",
    cats: [],
    series: []
  };
  const rows = [];
  const simple = [];
  let fence = false;
  text.split(/\r?\n/).forEach(function (raw) {
    const s = raw.trim();
    let m;
    if (!s) return;
    if (/^(`{3,}|~{3,})/.test(s)) {
      fence = !fence;
      return;
    }
    if (fence) return;
    if (m = s.match(/^#\s+(.+?)\s*#*$/)) {
      d.title = m[1];
      return;
    }
    if (m = s.match(/^#{2,6}\s+(.+?)\s*#*$/)) {
      d.sub = m[1];
      return;
    }
    if (s[0] === "|") {
      const c = s.replace(/^\||\|$/g, "").split("|").map(function (x) {
        return x.trim();
      });
      if (c.every(function (x) {
        return /^:?-{2,}:?$/.test(x);
      })) return;
      rows.push(c);
      return;
    }
    if (m = s.match(/^(类型|图表|type|单位|unit|标签|数值|labels|图例|legend)\s*[:：]\s*(.+)$/i)) {
      const k = m[1].toLowerCase();
      const v = m[2].trim();
      if (/^(类型|图表|type)$/.test(k)) {
        CH_ALIAS.some(function (a) {
          if (a[0].test(v)) {
            d.type = a[1];
            return true;
          }
        });
      } else if (/^(单位|unit)$/.test(k)) d.unit = v;else if (/^(图例|legend)$/.test(k)) d.legend = chFlag(v);else d.labels = chFlag(v);
      return;
    }
    if ((m = s.match(/^(?:\*|>)\s*(.+?)\s*\*?$/)) && !/^\*\s/.test(s)) {
      d.note = m[1];
      return;
    }
    if (m = s.replace(/^[-*+]\s+/, "").match(/^(.+?)\s*[:：]\s*(-?[\d,，]*\.?\d+)\s*(%|％)?\s*\S{0,4}$/)) simple.push([m[1], chNum(m[2])]);
  });
  if (rows.length >= 2) {
    const hd = rows[0];
    d.cats = rows.slice(1).map(function (r) {
      return r[0] || "";
    });
    for (let j = 1; j < hd.length; j++) d.series.push({
      name: hd[j] || "系列" + j,
      v: rows.slice(1).map(function (r) {
        return chNum(r[j]);
      })
    });
  } else if (simple.length) {
    d.cats = simple.map(function (x) {
      return x[0];
    });
    d.series = [{
      name: d.unit || "数值",
      v: simple.map(function (x) {
        return x[1];
      })
    }];
  }
  if (!d.series.length || !d.cats.length) return null;
  return d;
}
function chNice(min, max, cnt) {
  if (max === min) max = min + 1;
  const span = max - min;
  const raw = span / cnt;
  const mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
  const er = raw / mag;
  const step = mag * (er >= 7.5 ? 10 : er >= 3.5 ? 5 : er >= 1.5 ? 2 : 1);
  const lo = Math.floor(min / step + 1e-9) * step;
  const hi = Math.ceil(max / step - 1e-9) * step;
  const t = [];
  for (let v = lo; v <= hi + step / 2; v += step) t.push(+v.toFixed(10));
  return t;
}
function chSmooth(p) {
  let s = "M" + p[0][0] + "," + p[0][1];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i];
    const b = p[i];
    const c = p[i + 1];
    const e = p[i + 2] || c;
    s += "C" + (b[0] + (c[0] - a[0]) / 6).toFixed(1) + "," + (b[1] + (c[1] - a[1]) / 6).toFixed(1) + "," + (c[0] - (e[0] - b[0]) / 6).toFixed(1) + "," + (c[1] - (e[1] - b[1]) / 6).toFixed(1) + "," + c[0].toFixed(1) + "," + c[1].toFixed(1);
  }
  return s;
}
function chBuild(d, ty, th) {
  const W = 800;
  let H = 520;
  const n = d.cats.length;
  const ns = d.series.length;
  const pal = th.pal;
  const ff = th.ff || CH_FF;
  const o = [];
  const L = 40;
  const R = W - 40;
  const pieLike = ty === "pie" || ty === "donut";
  if (ty === "radar" && n < 3) ty = "bar";
  if (ty === "hbar") H = Math.max(H, 170 + n * ns * (ns > 1 ? 22 : 34));
  function col(i) {
    return pal[i % pal.length];
  }
  function T(x, y, s, z, fill, extra) {
    o.push('<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-size="' + z + '" fill="' + fill + '" ' + (extra || "") + '>' + chEsc(s) + '</text>');
  }
  const bg0 = Array.isArray(th.bg) ? th.bg[0] : th.bg;
  const bgFill = Array.isArray(th.bg) ? "url(#chbg)" : th.bg;
  let defs = '';
  if (Array.isArray(th.bg)) defs += '<linearGradient id="chbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + th.bg[0] + '"/><stop offset="1" stop-color="' + th.bg[1] + '"/></linearGradient>';
  pal.forEach(function (c, i) {
    defs += '<linearGradient id="chg' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="' + (th.grad ? 0.55 : 1) + '"/></linearGradient>' + '<linearGradient id="cha' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity="0.38"/><stop offset="1" stop-color="' + c + '" stop-opacity="0.02"/></linearGradient>';
  });
  if (th.glow) defs += '<filter id="chglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  const gl = th.glow ? ' filter="url(#chglow)"' : "";
  function fillOf(i) {
    return th.grad ? "url(#chg" + i % pal.length + ")" : col(i);
  }
  let top = 34;
  if (th.rule) {
    o.push('<rect x="0" y="0" width="' + W + '" height="8" fill="' + pal[0] + '"/>');
    top = 44;
  }
  if (d.title) {
    top += 28;
    T(L, top, d.title, 26, th.tx, 'font-weight="700"');
    top += 8;
  }
  if (d.sub) {
    top += 22;
    T(L, top, d.sub, 14, th.sb);
    top += 4;
  }
  const rowY = top + 22;
  const multi = !pieLike && (d.legend === true || ns > 1 && d.legend !== false);
  if (multi) {
    let lx = L;
    d.series.forEach(function (s, i) {
      o.push('<rect x="' + lx + '" y="' + (rowY - 10) + '" width="12" height="12" rx="6" fill="' + col(i) + '"/>');
      T(lx + 18, rowY, s.name, 13, th.tx);
      lx += 18 + chTw(s.name, 13) + 26;
    });
    top += 34;
  } else top += 12;
  if (d.unit && !pieLike) T(R, rowY, "单位：" + d.unit, 12, th.sb, 'text-anchor="end"');
  const bot = H - (d.note ? 46 : 28);
  if (d.note) T(L, H - 18, d.note, 12, th.sb);
  const showLb = d.labels != null ? d.labels : ty === "line" || ty === "area" ? n <= 14 : n * (ty === "stack" ? 1 : ns) <= 20;
  let all = [];
  d.series.forEach(function (s) {
    all = all.concat(s.v);
  });
  if (ty === "pie" || ty === "donut") {
    const vals = d.series[0].v.map(function (v) {
      return Math.max(0, v);
    });
    const tot = vals.reduce(function (a, b) {
      return a + b;
    }, 0) || 1;
    const ph = bot - top;
    const r = Math.min(ph / 2 - 4, 170);
    const cx = L + r + 24;
    const cy = top + ph / 2;
    const ri = ty === "donut" ? r * 0.6 : 0;
    let a0 = -Math.PI / 2;
    vals.forEach(function (v, i) {
      const f = v / tot;
      if (f <= 0) return;
      const a1 = a0 + f * Math.PI * 2;
      const c = col(i);
      let p;
      function pt(rr, a) {
        return (cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1);
      }
      if (f >= 0.9999) {
        p = ri ? 'M' + pt(r, 0) + 'A' + r + "," + r + ' 0 1 1 ' + pt(r, Math.PI) + 'A' + r + "," + r + ' 0 1 1 ' + pt(r, 0) + 'M' + pt(ri, 0) + 'A' + ri + "," + ri + ' 0 1 0 ' + pt(ri, Math.PI) + 'A' + ri + "," + ri + ' 0 1 0 ' + pt(ri, 0) + 'Z' : 'M' + pt(r, 0) + 'A' + r + "," + r + ' 0 1 1 ' + pt(r, Math.PI) + 'A' + r + "," + r + ' 0 1 1 ' + pt(r, 0) + 'Z';
      } else {
        const lg = f > 0.5 ? 1 : 0;
        p = ri ? 'M' + pt(r, a0) + 'A' + r + "," + r + ' 0 ' + lg + ' 1 ' + pt(r, a1) + 'L' + pt(ri, a1) + 'A' + ri + "," + ri + ' 0 ' + lg + ' 0 ' + pt(ri, a0) + 'Z' : 'M' + cx + "," + cy + 'L' + pt(r, a0) + 'A' + r + "," + r + ' 0 ' + lg + ' 1 ' + pt(r, a1) + 'Z';
      }
      o.push('<path d="' + p + '" fill-rule="evenodd" fill="' + c + '" stroke="' + bg0 + '" stroke-width="2"' + gl + '/>');
      if (f >= 0.06 && showLb) {
        const am = (a0 + a1) / 2;
        const rl = ri ? (r + ri) / 2 : r * 0.66;
        T(cx + rl * Math.cos(am), cy + rl * Math.sin(am) + 4, (f * 100).toFixed(f >= 0.1 ? 0 : 1) + "%", 13, chInk(c), 'text-anchor="middle" font-weight="600"');
      }
      a0 = a1;
    });
    if (ri) {
      T(cx, cy + 2, chFmt(tot), 28, th.tx, 'text-anchor="middle" font-weight="700"');
      T(cx, cy + 24, d.unit ? d.unit : "合计", 12, th.sb, 'text-anchor="middle"');
    }
    const lx0 = cx + r + 56;
    const rh = Math.min(30, ph / Math.max(n, 1));
    const ly = cy - n * rh / 2 + rh / 2;
    d.cats.forEach(function (c, i) {
      const y = ly + i * rh;
      o.push('<rect x="' + lx0 + '" y="' + (y - 6) + '" width="12" height="12" rx="6" fill="' + col(i) + '"/>');
      T(lx0 + 20, y + 4, chCut(c, 14, R - lx0 - 150), 14, th.tx);
      T(R, y + 4, chFmt(vals[i]) + (d.unit && !ri ? " " + d.unit : "") + "  " + (vals[i] / tot * 100).toFixed(1) + "%", 13, th.sb, 'text-anchor="end"');
    });
  } else if (ty === "radar") {
    const mx = chNice(0, Math.max.apply(null, all), 4);
    const top2 = mx[mx.length - 1];
    const ph2 = bot - top;
    const rr = Math.min(ph2 / 2 - 30, 190);
    const cx2 = W / 2;
    const cy2 = top + ph2 / 2 + 4;
    function rp(i, k) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n;
      return [cx2 + rr * k * Math.cos(a), cy2 + rr * k * Math.sin(a), a];
    }
    for (let g = 1; g <= 4; g++) {
      o.push('<polygon points="' + d.cats.map(function (_, i) {
        return rp(i, g / 4).slice(0, 2).map(function (x) {
          return x.toFixed(1);
        }).join(",");
      }).join(" ") + '" fill="none" stroke="' + th.gr + '"/>');
    }
    d.cats.forEach(function (c, i) {
      const p = rp(i, 1);
      o.push('<line x1="' + cx2 + '" y1="' + cy2 + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="' + th.gr + '"/>');
      const cs = Math.cos(p[2]);
      T(p[0] + cs * 14, p[1] + Math.sin(p[2]) * 14 + 4, chCut(c, 13, 110), 13, th.tx, 'text-anchor="' + (Math.abs(cs) < 0.2 ? "middle" : cs > 0 ? "start" : "end") + '"');
    });
    d.series.forEach(function (s, k) {
      const pts = s.v.map(function (v, i) {
        return rp(i, Math.max(0, v) / top2);
      });
      o.push('<polygon points="' + pts.map(function (p) {
        return p[0].toFixed(1) + "," + p[1].toFixed(1);
      }).join(" ") + '" fill="' + col(k) + '" fill-opacity="0.2" stroke="' + col(k) + '" stroke-width="2.4" stroke-linejoin="round"' + gl + '/>');
      pts.forEach(function (p) {
        o.push('<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.6" fill="' + col(k) + '"/>');
      });
    });
  } else {
    const hb = ty === "hbar";
    const st = ty === "stack";
    let mn = 0;
    let mxv;
    if (st) {
      const sums = d.cats.map(function (_, i) {
        return d.series.reduce(function (a, s) {
          return a + Math.max(0, s.v[i]);
        }, 0);
      });
      mxv = Math.max.apply(null, sums);
    } else {
      mxv = Math.max.apply(null, all);
      mn = Math.min(0, Math.min.apply(null, all));
    }
    const tk = chNice(mn, Math.max(mxv, 0), 5);
    const lo = tk[0];
    const hi = tk[tk.length - 1];
    let pl;
    const pr = R;
    const pt2 = top + 8;
    let pb;
    if (hb) {
      pl = L + Math.min(150, Math.max.apply(null, d.cats.map(function (c) {
        return chTw(c, 13);
      })) + 12);
      pb = bot - 22;
    } else {
      pl = L + Math.max.apply(null, tk.map(function (t) {
        return chTw(chFmt(t), 12);
      })) + 12;
      pb = bot - 26;
    }
    function Y(v) {
      return pb - (v - lo) / (hi - lo) * (pb - pt2);
    }
    function X(v) {
      return pl + (v - lo) / (hi - lo) * (pr - pl);
    }
    tk.forEach(function (t) {
      if (hb) {
        const x = X(t);
        o.push('<line x1="' + x.toFixed(1) + '" y1="' + pt2 + '" x2="' + x.toFixed(1) + '" y2="' + pb + '" stroke="' + th.gr + '"/>');
        T(x, pb + 18, chFmt(t), 12, th.sb, 'text-anchor="middle"');
      } else {
        const y = Y(t);
        o.push('<line x1="' + pl + '" y1="' + y.toFixed(1) + '" x2="' + pr + '" y2="' + y.toFixed(1) + '" stroke="' + th.gr + '"' + (t === 0 ? '' : ' stroke-dasharray="3 4"') + '/>');
        T(pl - 8, y + 4, chFmt(t), 12, th.sb, 'text-anchor="end"');
      }
    });
    const slot = (hb ? pb - pt2 : pr - pl) / n;
    const inner = Math.min(slot * 0.66, ns * (ns > 1 ? 44 : 60));
    const k0 = st ? 1 : ns;
    const bw = Math.min(hb ? 30 : 60, inner / k0 - (k0 > 1 ? 3 : 0));
    d.cats.forEach(function (c, i) {
      const cxs = hb ? pt2 + slot * (i + 0.5) : pl + slot * (i + 0.5);
      const x0 = cxs - (k0 * bw + (k0 - 1) * 3) / 2;
      if (hb) T(pl - 10, cxs + 4, chCut(c, 13, pl - L - 4), 13, th.tx, 'text-anchor="end"');else T(cxs, pb + 20, chCut(c, 13, slot - 4), 13, th.tx, 'text-anchor="middle"');
      if (st) {
        let acc = 0;
        d.series.forEach(function (s, k) {
          const v = Math.max(0, s.v[i]);
          if (!v) return;
          const a = hb ? X(acc) : Y(acc);
          const b = hb ? X(acc + v) : Y(acc + v);
          o.push(hb ? '<rect x="' + a.toFixed(1) + '" y="' + (cxs - bw / 2).toFixed(1) + '" width="' + (b - a).toFixed(1) + '" height="' + bw + '" fill="' + fillOf(k) + '"' + gl + '/>' : '<rect x="' + x0.toFixed(1) + '" y="' + b.toFixed(1) + '" width="' + bw + '" height="' + (a - b).toFixed(1) + '" fill="' + fillOf(k) + '"' + gl + '/>');
          acc += v;
        });
        if (showLb) hb ? T(X(acc) + 6, cxs + 4, chFmt(acc), 11, th.tx) : T(x0 + bw / 2, Y(acc) - 6, chFmt(acc), 11, th.tx, 'text-anchor="middle"');
        return;
      }
      if (ty === "bar" || hb) {
        d.series.forEach(function (s, k) {
          const v = s.v[i];
          const bx = x0 + k * (bw + 3);
          if (hb) {
            const yy = cxs - (ns * bw + (ns - 1) * 3) / 2 + k * (bw + 3);
            const a = X(0);
            const b = X(v);
            o.push('<rect x="' + Math.min(a, b).toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + Math.abs(b - a).toFixed(1) + '" height="' + bw + '" rx="3" fill="' + fillOf(k) + '"' + gl + '/>');
            if (showLb) T(v >= 0 ? b + 6 : b - 6, yy + bw / 2 + 4, chFmt(v), 11, th.tx, v >= 0 ? "" : 'text-anchor="end"');
          } else {
            const a2 = Y(0);
            const b2 = Y(v);
            o.push('<rect x="' + bx.toFixed(1) + '" y="' + Math.min(a2, b2).toFixed(1) + '" width="' + bw + '" height="' + Math.max(1, Math.abs(a2 - b2)).toFixed(1) + '" rx="' + Math.min(4, bw / 2) + '" fill="' + fillOf(k) + '"' + gl + '/>');
            if (showLb) T(bx + bw / 2, v >= 0 ? b2 - 6 : b2 + 14, chFmt(v), 11, th.tx, 'text-anchor="middle"');
          }
        });
      }
    });
    if (ty === "line" || ty === "area") {
      d.series.forEach(function (s, k) {
        const p = s.v.map(function (v, i) {
          return [pl + slot * (i + 0.5), Y(v)];
        });
        const dd = n > 1 ? chSmooth(p) : "M" + p[0][0] + "," + p[0][1];
        if (ty === "area" && n > 1) o.push('<path d="' + dd + 'L' + p[n - 1][0].toFixed(1) + "," + Y(Math.max(lo, 0)).toFixed(1) + 'L' + p[0][0].toFixed(1) + "," + Y(Math.max(lo, 0)).toFixed(1) + 'Z" fill="url(#cha' + k % pal.length + ')"/>');
        if (n > 1) o.push('<path d="' + dd + '" fill="none" stroke="' + col(k) + '" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"' + gl + '/>');
        p.forEach(function (q, i) {
          o.push('<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="4" fill="' + bg0 + '" stroke="' + col(k) + '" stroke-width="2.4"/>');
          if (showLb) T(q[0], q[1] - 11, chFmt(s.v[i]), 11, th.tx, 'text-anchor="middle"');
        });
      });
    }
    if (!hb) o.push('<line x1="' + pl + '" y1="' + Y(0).toFixed(1) + '" x2="' + pr + '" y2="' + Y(0).toFixed(1) + '" stroke="' + th.sb + '" stroke-opacity="0.5"/>');
  }
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" font-family="' + ff.replace(/"/g, "'") + '"><defs>' + defs + '</defs><rect width="' + W + '" height="' + H + '" fill="' + bgFill + '"/>' + o.join("") + '</svg>';
  return {
    svg: svg,
    W: W,
    H: H
  };
}
export function chRender() {
  const cur = CH_TYPES.filter(function (t) {
    return t[0] === CH.type;
  })[0];
  chName.textContent = cur[1];
  chMenu.querySelectorAll("[data-cht]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.cht === CH.type);
  });
  chThemeMenu.querySelectorAll("[data-chth]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.chth === CH.theme);
  });
  const d = chParse(wxEditor.value);
  if (!d) {
    chCur = null;
    chStage.replaceChildren();
    chCopyBtn.disabled = chSaveBtn.disabled = true;
    return;
  }
  const ty = CH.type !== "auto" ? CH.type : d.type || (d.series.length === 1 && /占比|比例|份额|构成/.test(d.series[0].name + d.sub + d.title) ? "donut" : "bar");
  chCur = chBuild(d, ty, CH_THEMES[CH.theme]);
  chStage.innerHTML = chCur.svg.replace("<svg ", '<svg style="width:100%;height:auto;display:block" ');
  chCopyBtn.disabled = chSaveBtn.disabled = false;
}
function chSaveState() {
  storeSet(CH_KEY, JSON.stringify(CH));
}
function chBlob(cb) {
  if (!chCur) return;
  const img = new Image();
  const c = chCur;
  img.onload = function () {
    const cv = document.createElement("canvas");
    cv.width = c.W * 2;
    cv.height = c.H * 2;
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    cv.toBlob(cb, "image/png");
  };
  img.onerror = function () {
    toast("图片生成失败", "er");
  };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(c.svg.replace("<svg ", '<svg width="' + c.W + '" height="' + c.H + '" '));
}
function apiAuto() {
  const u = apiUrl.value.trim();
  const bad = u && !/^https?:\/\//i.test(u);
  apiUrl.classList.toggle("bad", !!bad);
  if (bad) return;
  TC.cu = u;
  TS.l = "";
  trSaveCfg();
}
export function initChart() {
  chPanel = $("chPanel");
  chBtn = $("chBtn");
  chStage = $("chStage");
  chMenu = $("chTypeMenu");
  chThemeMenu = $("chThemeMenu");
  chName = $("chTypeName");
  chCopyBtn = $("chCopy");
  chSaveBtn = $("chSave");
  try {
    const _c = JSON.parse(storeGet(CH_KEY) || "{}");
    if (_c.type && CH_TYPES.some(function (t) {
      return t[0] === _c.type;
    })) CH.type = _c.type;
    if (CH_THEMES[_c.theme]) CH.theme = _c.theme;
  } catch (e) {}
  (function () {
    chMenu.innerHTML = CH_TYPES.map(function (t) {
      return '<button type="button" class="dd-item" data-cht="' + t[0] + '"><span>' + t[1] + '</span></button>';
    }).join("");
    chThemeMenu.innerHTML = Object.keys(CH_THEMES).map(function (k) {
      const t = CH_THEMES[k];
      return '<button type="button" class="dd-item" data-chth="' + k + '"><span class="ch-sw">' + t.pal.slice(0, 3).map(function (c) {
        return '<i style="background:' + c + '"></i>';
      }).join("") + '</span><span>' + t.n + '</span></button>';
    }).join("");
  })();
  chBtn.addEventListener("click", function () {
    togglePanel("ch");
  });
  chMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-cht]");
    if (!b) return;
    CH.type = b.dataset.cht;
    chSaveState();
    chRender();
    closeDropdowns();
  });
  chThemeMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-chth]");
    if (!b) return;
    CH.theme = b.dataset.chth;
    chSaveState();
    chRender();
    closeDropdowns();
  });
  chSaveBtn.addEventListener("click", function () {
    chBlob(function (b) {
      download("chart-" + CH.theme + ".png", b);
      flashStatus("图表已保存");
    });
  });
  chCopyBtn.addEventListener("click", function () {
    chBlob(function (b) {
      if (!(navigator.clipboard && window.ClipboardItem)) {
        toast("当前浏览器不支持复制图片，请使用保存", "er");
        return;
      }
      navigator.clipboard.write([new ClipboardItem({
        "image/png": b
      })]).then(function () {
        chCopyBtn.classList.add("copied");
        setTimeout(function () {
          chCopyBtn.classList.remove("copied");
        }, 1200);
        flashStatus("图表已复制");
      }).catch(function () {
        toast("复制失败，请使用保存", "er");
      });
    });
  });
  trIn.addEventListener("input", trSchedule);
  trIn.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      clearTimeout(TS.timer);
      trRun();
    }
  });
  trCopy.addEventListener("click", function () {
    const t = trOut.textContent;
    if (!t.trim()) return;
    copyToClipboard(t, function () {
      toast("译文已复制", "su");
    });
  });
  trPaste.addEventListener("click", async function () {
    try {
      const tx = await navigator.clipboard.readText();
      trIn.value = tx;
      trSchedule();
      trIn.focus();
    } catch (e) {
      toast("无法读取剪贴板，请手动粘贴", "er");
    }
  });
  trClear.addEventListener("click", function () {
    trCancel();
    trIn.value = "";
    trOut.textContent = "";
    TS.l = "";
    trCount();
    restoreStatus();
    trIn.focus();
  });
  trSwap.addEventListener("click", function () {
    const s = trIn.value.trim();
    const t = trOut.textContent.trim();
    if (!s && !t) return;
    trCancel();
    trIn.value = t;
    trOut.textContent = s;
    TS.l = "";
    trCount();
    if (t) TS.timer = setTimeout(trRun, 300);
  });
  trHist.addEventListener("click", function () {
    trRenderHist();
    openModal(histModal);
  });
  histClear.addEventListener("click", function () {
    if (!TS.h.length) return;
    if (confirm("确定要清空所有翻译历史吗？")) {
      TS.h = [];
      trSaveHist();
      trRenderHist();
      toast("历史记录已清空", "su");
    }
  });
  trApi.addEventListener("click", function () {
    apiUrl.value = TC.cu;
    apiUrl.classList.remove("bad");
    $("apiLocal").checked = TC.l;
    openModal(apiModal);
    if (!coarse) setTimeout(function () {
      apiUrl.focus();
    }, 60);
  });
  apiUrl.addEventListener("input", apiAuto);
  if (typeof Translator !== "undefined") {
    $("apiLocalRow").hidden = false;
    $("apiLocal").addEventListener("change", async function (e) {
      const box = e.target;
      TC.l = box.checked;
      if (TC.l && !(await trLocalPrepare())) {
        TC.l = false;
        box.checked = false;
      }
      TS.l = "";
      trSaveCfg();
    });
  }
  trLoadCfg();
  trLoadHist();
  trRenderHist();

  /* ===== 快捷短语 ===== */
}
