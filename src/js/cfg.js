/**
 * 配置文件生成模式
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initCfg() 里，由 main.js 按原顺序调用）
 */
import { $, storeGet, storeSet } from './core.js';
import { closeDropdowns, copyToClipboard } from './common.js';
import { wxEditor } from './editor.js';
import { togglePanel } from './panels.js';

/* ===== 配置文件生成模式：把编辑器里的 Markdown 转成配置条目 ===== */
let cfgOut;
let cfgCopyBtn;
let cfgMenu;
let cfgSelName;
const CFG_KEY = "wx_md_studio_cfg_type_v1";
export let cfgPanel;
export let cfgBtn;
function cfgParse(text) {
  const items = [];
  let cur = null;
  let fence = null;
  text.split(/\r?\n/).forEach(function (raw) {
    const line = raw.trim();
    const fm = line.match(/^(`{3,}|~{3,})/);
    if (fence) {
      if (fm && fm[1][0] === fence.ch && fm[1].length >= fence.len && line.replace(/[`~]/g, "") === "") {
        fence = null;
        return;
      }
      if (fence.target) fence.target.push(raw);
      return;
    }
    if (fm) {
      fence = {
        ch: fm[1][0],
        len: fm[1].length,
        target: cur ? cur.detail : null
      };
      return;
    }
    if (!line) return;
    const m = line.match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (m) {
      let nm = m[1].trim();
      let cg = "";
      const hb = nm.match(/^(.*?)\s*\{([^{}]*)\}$/);
      if (hb && hb[1]) {
        nm = hb[1].trim();
        cg = hb[2].trim();
      }
      cur = {
        name: nm,
        desc: "",
        links: [],
        category: cg,
        tags: [],
        detail: []
      };
      items.push(cur);
      return;
    }
    if (!cur) return;
    const cb = line.match(/^\{\s*([^{}]*?)\s*\}$/);
    if (cb) {
      cur.category = cb[1];
      return;
    }
    let lb = line.match(/^(?:分类|category)\s*[:：]\s*(.*)$/i);
    if (lb) {
      cur.category = lb[1].trim();
      return;
    }
    lb = line.match(/^(?:标签|tags?)\s*[:：]\s*(.*)$/i);
    if (lb) {
      lb[1].split(/[\s,，、;；]+/).forEach(function (t) {
        t = t.replace(/^#+/, "");
        if (t) cur.tags.push(t);
      });
      return;
    }
    if (/^(?:#[^\s#]+\s*)+$/.test(line)) {
      line.split(/\s+/).forEach(function (t) {
        t = t.replace(/^#+/, "");
        if (t) cur.tags.push(t);
      });
      return;
    }
    const re = /\[([^\]]*)\]\(\s*<?([^)\s>]+)[^)]*\)/g;
    let lk;
    let found = false;
    while (lk = re.exec(line)) {
      found = true;
      cur.links.push({
        href: lk[2],
        text: lk[1].trim()
      });
    }
    if (found) return;
    const bare = line.match(/^<?(https?:\/\/[^\s>]+)>?$/);
    if (bare) {
      cur.links.push({
        href: bare[1],
        text: ""
      });
      return;
    }
    const em = line.match(/^(?:\*(?!\*)|_(?!_))(.+?)(?:\*|_)$/);
    if (em) {
      if (!cur.desc) cur.desc = em[1].trim();
      return;
    }
    if (!cur.desc) cur.desc = line;
  });
  return items;
}
const CFG_TYPES = {
  nav: {
    name: "导航条目",
    gen: function (text, one) {
      return cfgParse(text).map(function (it) {
        const u = it.links.length ? it.links[0].href : "";
        const q = JSON.stringify;
        if (one) return "{ \"name\": " + q(it.name) + ", \"url\": " + q(u) + ", \"desc\": " + q(it.desc) + " },";
        return "{\n  \"name\": " + q(it.name) + ",\n  \"url\": " + q(u) + ",\n  \"desc\": " + q(it.desc) + "\n},";
      }).join("\n");
    }
  },
  soft: {
    name: "软件条目",
    gen: function (text, one) {
      const q = JSON.stringify;
      return cfgParse(text).map(function (it) {
        const ls = it.links.map(function (l) {
          return "{ href: " + q(l.href) + (l.text ? ", emoji: " + q(l.text) : "") + " }";
        });
        if (one) return "{ name: " + q(it.name) + ", desc: " + q(it.desc) + ", links: [" + ls.join(", ") + "] },";
        let o = "{\n  name: " + q(it.name) + ",\n  desc: " + q(it.desc) + ",\n  links: [";
        if (ls.length) o += "\n" + ls.map(function (l) {
          return "    " + l + ",";
        }).join("\n") + "\n  ";
        return o + "],\n},";
      }).join("\n");
    }
  },
  prompt: {
    name: "提示词条目",
    gen: function (text, one) {
      const q = JSON.stringify;
      return cfgParse(text).map(function (it) {
        const d = it.detail;
        const tg = "[" + it.tags.map(function (t) {
          return q(t);
        }).join(", ") + "]";
        if (one) return "{ \"name\": " + q(it.name) + ", \"category\": " + q(it.category) + ", \"tags\": " + tg + ", \"description\": " + q(it.desc) + ", \"detail\": [" + d.map(function (l) {
          return q(l);
        }).join(", ") + "] },";
        let o = "{\n  \"name\": " + q(it.name) + ",\n  \"category\": " + q(it.category) + ",\n  \"tags\": " + tg + ",\n  \"description\": " + q(it.desc) + ",\n  \"detail\": [";
        if (d.length) o += "\n" + d.map(function (l) {
          return "    " + q(l);
        }).join(",\n") + "\n  ";
        return o + "]\n},";
      }).join("\n");
    }
  }
};
const CFG_ONE = "wx_md_studio_cfg_oneline_v1";
let cfgOne;
let cfgLineBtn;
let cfgType;
export function cfgRender() {
  const t = CFG_TYPES[cfgType];
  cfgSelName.textContent = t.name;
  cfgMenu.querySelectorAll("[data-cfg]").forEach(function (b) {
    b.classList.toggle("on", b.dataset.cfg === cfgType);
  });
  cfgLineBtn.classList.toggle("on", cfgOne);
  cfgLineBtn.setAttribute("aria-pressed", cfgOne ? "true" : "false");
  cfgLineBtn.title = cfgOne ? "单行输出（点击切换为多行）" : "多行输出（点击切换为单行）";
  const out = t.gen(wxEditor.value, cfgOne);
  cfgOut.textContent = out;
  cfgCopyBtn.disabled = !out;
}
export function initCfg() {
  cfgPanel = $("cfgPanel");
  cfgBtn = $("cfgBtn");
  cfgOut = $("cfgOut");
  cfgCopyBtn = $("cfgCopy");
  cfgMenu = $("cfgMenu");
  cfgSelName = $("cfgSelName");
  cfgOne = storeGet(CFG_ONE) === "true";
  cfgLineBtn = $("cfgLine");
  cfgType = storeGet(CFG_KEY);
  if (!CFG_TYPES[cfgType]) cfgType = "nav";
  cfgBtn.addEventListener("click", function () {
    togglePanel("cfg");
  });
  cfgLineBtn.addEventListener("click", function () {
    cfgOne = !cfgOne;
    storeSet(CFG_ONE, String(cfgOne));
    cfgRender();
  });
  cfgMenu.addEventListener("click", function (e) {
    const b = e.target.closest("[data-cfg]");
    if (!b || !CFG_TYPES[b.dataset.cfg]) return;
    cfgType = b.dataset.cfg;
    storeSet(CFG_KEY, cfgType);
    cfgRender();
    closeDropdowns();
  });
  cfgCopyBtn.addEventListener("click", function () {
    const tx = cfgOut.textContent;
    if (!tx) return;
    copyToClipboard(tx, function () {
      cfgCopyBtn.classList.add("copied");
      setTimeout(function () {
        cfgCopyBtn.classList.remove("copied");
      }, 1200);
    });
  });

  /* ===== 数据图表模式：Markdown 表格 / 「名称：数值」→ SVG 图表（纯本地渲染，可复制/保存 PNG） ===== */
}
