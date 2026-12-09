/**
 * X 推文模式
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initXthread() 里，由 main.js 按原顺序调用）
 */
import { closeDropdowns, copyToClipboard, toast } from './common.js';
import { $, storeGet, storeSet } from './core.js';
import { WX, wxCopyBtn, wxEditor, wxPrev } from './editor.js';
import { panel } from './panels.js';

/* ===== X 推文模式：按 X 的计数规则（中日韩字符计 2、链接计 23）拆成推文串 ===== */
const PMK = "bubble-modern-pvmode";
const XNK = "bubble-modern-xnum";
let xThread;
let xNum;
let xTweets = [];
const X_LIMIT = 280;
const X_RESERVE = 10;
const X_URL = /https?:\/\/\S+/g;
const X_COPY = '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"></path></svg>';
function xW(c) {
  return c <= 0x10FF || c >= 0x2000 && c <= 0x200D || c >= 0x2010 && c <= 0x201F || c >= 0x2032 && c <= 0x2037 ? 1 : 2;
}
function xLen(s) {
  let n = 0;
  s = s.replace(X_URL, function () {
    n += 23;
    return "";
  });
  Array.from(s).forEach(function (ch) {
    n += xW(ch.codePointAt(0));
  });
  return n;
}
function xHard(s, lim) {
  const out = [];
  let b = "";
  let w = 0;
  Array.from(s).forEach(function (ch) {
    const cw = xW(ch.codePointAt(0));
    if (w + cw > lim) {
      out.push(b);
      b = "";
      w = 0;
    }
    b += ch;
    w += cw;
  });
  if (b) out.push(b);
  return out;
}
function xSentences(p) {
  const out = [];
  let b = "";
  const ch = Array.from(p);
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    let n = ch[i + 1];
    b += c;
    if ("。！？!?；;\n".indexOf(c) > -1 || c === "." && (n === undefined || /\s/.test(n))) {
      while (n !== undefined && n !== "\n" && /["”’」』）)\s]/.test(n)) {
        b += n;
        i++;
        n = ch[i + 1];
      }
      out.push(b);
      b = "";
    }
  }
  if (b) out.push(b);
  return out;
}
/* Markdown → 推文纯文本；单独一行 --- 记为手动分条标记 */
function xPlain(md) {
  const out = [];
  let fence = false;
  String(md).replace(/\r\n?/g, "\n").split("\n").forEach(function (l) {
    if (/^\s*(```|~~~)/.test(l)) {
      fence = !fence;
      return;
    }
    if (fence) {
      out.push(l);
      return;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push("\u0001");
      return;
    }
    let t = l.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*>\s?/, "").replace(/^\s*[-*+]\s+\[[ xX]\]\s+/, "• ").replace(/^\s*[-*+]\s+/, "• ");
    if (/^\[!\w+\]$/.test(t.trim())) return;
    t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\(\s*<?([^)\s>]+)[^)]*\)/g, function (m, a, u) {
      return a && a !== u ? a + " " + u : u;
    }).replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2").replace(/(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, "$1$2").replace(/~~([^~]+)~~/g, "$1").replace(/`([^`]+)`/g, "$1");
    out.push(t);
  });
  return out.join("\n");
}
function xSplit(text, lim) {
  const tweets = [];
  let cur = "";
  function push() {
    const t = cur.replace(/\s+$/, "");
    if (t) tweets.push(t);
    cur = "";
  }
  text.split("\u0001").forEach(function (blk, bi) {
    if (bi > 0) push();
    blk.split(/\n{2,}/).forEach(function (para) {
      para = para.replace(/^\n+|\n+$/g, "");
      if (!para.trim()) return;
      if (xLen(para) <= lim) {
        cur = cur.replace(/\s+$/, "");
        const cand = cur ? cur + "\n\n" + para : para;
        if (xLen(cand) <= lim) cur = cand;else {
          push();
          cur = para;
        }
        return;
      }
      push();
      xSentences(para).forEach(function (sn) {
        (xLen(sn) <= lim ? [sn] : xHard(sn, lim)).forEach(function (pc) {
          const nx = cur + pc;
          if (xLen(nx) <= lim) cur = nx;else {
            push();
            cur = pc;
          }
        });
      });
    });
  });
  push();
  return tweets;
}
export function xRender() {
  const plain = xPlain(wxEditor.value);
  const num = xNum.checked;
  const parts = plain.trim() ? xSplit(plain, X_LIMIT - (num ? X_RESERVE : 0)) : [];
  const n = parts.length;
  xTweets = parts.map(function (t, i) {
    return num && n > 1 ? t + "\n\n(" + (i + 1) + "/" + n + ")" : t;
  });
  xThread.textContent = "";
  const nm = $("xName").value.trim();
  xTweets.forEach(function (t, i) {
    const card = document.createElement("div");
    card.className = "x-tw";
    const col = document.createElement("div");
    col.className = "x-col";
    const no = document.createElement("div");
    no.className = "x-no";
    no.textContent = nm ? Array.from(nm)[0].toUpperCase() : String(i + 1);
    col.appendChild(no);
    if (i < xTweets.length - 1) {
      const ln = document.createElement("div");
      ln.className = "x-line";
      col.appendChild(ln);
    }
    const bd = document.createElement("div");
    bd.className = "x-bd";
    if (nm) {
      const hd = document.createElement("div");
      hd.className = "x-hd";
      const nb = document.createElement("span");
      nb.className = "x-nm";
      nb.textContent = nm;
      const hn = document.createElement("span");
      hn.className = "x-hn";
      hn.textContent = "@" + nm.replace(/\s+/g, "");
      hd.appendChild(nb);
      hd.appendChild(hn);
      bd.appendChild(hd);
    }
    const tx = document.createElement("div");
    tx.className = "x-tx";
    tx.textContent = t;
    const w = xLen(t);
    const foot = document.createElement("div");
    foot.className = "x-foot";
    const cnt = document.createElement("span");
    cnt.className = "x-cnt" + (w > X_LIMIT ? " bad" : w >= X_LIMIT - 10 ? " warn" : "");
    cnt.textContent = w + " / " + X_LIMIT;
    const cp = document.createElement("button");
    cp.type = "button";
    cp.className = "tb x-cp";
    cp.title = "复制这条";
    cp.dataset.i = String(i);
    cp.innerHTML = X_COPY;
    foot.appendChild(cnt);
    foot.appendChild(cp);
    bd.appendChild(tx);
    bd.appendChild(foot);
    card.appendChild(col);
    card.appendChild(bd);
    xThread.appendChild(card);
  });
}
export function xCopyAll() {
  if (!xTweets.length) {
    toast("没有可复制的内容，请先输入内容", "er");
    return;
  }
  copyToClipboard(xTweets.join("\n\n---\n\n"), function () {
    toast("已复制全部 " + xTweets.length + " 条推文", "su");
  });
}
function pvSetMode(m) {
  WX.mode = m === "x" ? "x" : "wx";
  storeSet(PMK, WX.mode);
  const x = WX.mode === "x";
  wxPrev.classList.toggle("xmode", x);
  $("pvTypeName").textContent = x ? "X 推文" : "微信公众号";
  $("pvTypeMenu").querySelectorAll("[data-pvt]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.pvt === WX.mode);
  });
  wxPrev.querySelectorAll(".pv-wx").forEach(function (e) {
    e.hidden = x;
  });
  wxPrev.querySelectorAll(".pv-x").forEach(function (e) {
    e.hidden = !x;
  });
  wxCopyBtn.title = x ? "复制全部推文" : "一键复制到公众号";
  if (x) xRender();
}
export function wxLinkScroll(from, to) {
  let owner = null;
  let rel = null;
  from.addEventListener("scroll", function () {
    if (!WX.sync || WX.mode === "x" || panel !== "pv" || owner && owner !== from) return;
    const fm = from.scrollHeight - from.clientHeight;
    const tm2 = to.scrollHeight - to.clientHeight;
    if (fm <= 0 || tm2 <= 0) return;
    owner = from;
    to.scrollTop = from.scrollTop / fm * tm2;
    clearTimeout(rel);
    rel = setTimeout(function () {
      owner = null;
    }, 80);
  }, {
    passive: true
  });
}

/* 旧版富文本笔记 → Markdown（仅用于一次性迁移 / 导入旧 JSON） */
export function h2m(html) {
  const box = document.createElement("div");
  box.innerHTML = html;
  const out = [];
  const BLK = /^(h[1-6]|p|div|ul|ol|blockquote|pre|hr|table)$/;
  function push(s) {
    if (s && s.trim()) out.push(s.trim());
  }
  function inl(nodes) {
    let s = "";
    Array.prototype.forEach.call(nodes, function (c) {
      if (c.nodeType === 3) {
        s += c.textContent;
        return;
      }
      if (c.nodeType !== 1) return;
      const t = c.nodeName.toLowerCase();
      if (t === "br") {
        s += "\n";
        return;
      }
      if (c.classList.contains("task-del") || c.classList.contains("task-check")) return;
      const i = inl(c.childNodes);
      if (t === "strong" || t === "b" || t === "mark") s += i.trim() ? "**" + i + "**" : i;else if (t === "em" || t === "i") s += i.trim() ? "*" + i + "*" : i;else if (t === "s" || t === "strike" || t === "del") s += i.trim() ? "~~" + i + "~~" : i;else if (t === "code") s += "`" + i + "`";else if (t === "a" && c.getAttribute("href")) s += "[" + i + "](" + c.getAttribute("href") + ")";else s += i;
    });
    return s;
  }
  function list(el, ord, d) {
    let n = 0;
    const res = [];
    Array.prototype.forEach.call(el.children, function (li) {
      if (li.nodeName !== "LI") return;
      n++;
      const own = [];
      const subs = [];
      Array.prototype.forEach.call(li.childNodes, function (c) {
        if (c.nodeType === 1 && /^(UL|OL)$/.test(c.nodeName)) subs.push(c);else own.push(c);
      });
      res.push("  ".repeat(d) + (ord ? n + ". " : "- ") + inl(own).trim().replace(/\n+/g, " "));
      subs.forEach(function (s) {
        res.push(list(s, s.nodeName === "OL", d + 1));
      });
    });
    return res.join("\n");
  }
  function walk(parent) {
    let buf = "";
    function flush() {
      push(buf.replace(/\n+/g, "\n\n"));
      buf = "";
    }
    Array.prototype.forEach.call(parent.childNodes, function (c) {
      if (c.nodeType === 3) {
        buf += c.textContent;
        return;
      }
      if (c.nodeType !== 1) return;
      const t = c.nodeName.toLowerCase();
      if (c.classList.contains("task")) {
        flush();
        push("- [" + (c.classList.contains("done") ? "x" : " ") + "] " + inl([c.querySelector(".task-body") || c]).trim());
        return;
      }
      if (!BLK.test(t)) {
        buf += inl([c]);
        return;
      }
      flush();
      if (/^h[1-6]$/.test(t)) push("#".repeat(Math.min(+t.charAt(1), 3)) + " " + inl(c.childNodes).trim());else if (t === "ul" || t === "ol") push(list(c, t === "ol", 0));else if (t === "blockquote") push(inl(c.childNodes).trim().split("\n").map(function (l) {
        return "> " + l;
      }).join("\n"));else if (t === "pre") push("```\n" + c.textContent.replace(/\n$/, "") + "\n```");else if (t === "hr") push("---");else if (c.querySelector("ul,ol,h1,h2,h3,pre,blockquote,.task,hr,p,div")) walk(c);else push(inl(c.childNodes).replace(/\n+/g, "\n\n"));
    });
    flush();
  }
  walk(box);
  return out.join("\n\n");
}

/* ===== 导出 / 导入 ===== */

export function initXthread() {
  xThread = $("xThread");
  xNum = $("xNum");
  $("pvTypeMenu").addEventListener("click", function (e) {
    const b = e.target.closest("[data-pvt]");
    if (!b) return;
    pvSetMode(b.dataset.pvt);
    closeDropdowns();
  });
  xThread.addEventListener("click", function (e) {
    const b = e.target.closest(".x-cp");
    if (b && xTweets[b.dataset.i]) copyToClipboard(xTweets[b.dataset.i], function () {
      toast("已复制第 " + (+b.dataset.i + 1) + " 条", "su");
    });
  });
  xNum.checked = storeGet(XNK) !== "false";
  xNum.addEventListener("change", function () {
    storeSet(XNK, String(xNum.checked));
    xRender();
  });
  $("xName").value = storeGet("bubble-modern-xname") || "";
  $("xName").addEventListener("input", function (e) {
    storeSet("bubble-modern-xname", e.target.value);
    xRender();
  });
  pvSetMode(storeGet(PMK));
}
