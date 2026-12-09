/**
 * 翻译模式
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initTranslate() 里，由 main.js 按原顺序调用）
 */
import { closeModals, restoreStatus, setStat, toast } from './common.js';
import { CFG_K, HIS_K, TC, TS, TU0, cc, histClear, histList, storeGet, storeSet, trClear, trCopy, trIn, trOut, trSpin } from './core.js';

/* ===== 翻译模式 ===== */
export function trLoadCfg() {
  try {
    const r = storeGet(CFG_K);
    if (r) {
      const o = JSON.parse(r);
      if (o && typeof o.u === "string") TC.cu = o.u.trim();
      /* 旧版保存的自定义地址若还指向已下线的旧翻译服务，清掉，改用默认的 MTranServer */
      if (/\bltrans\./i.test(TC.cu)) TC.cu = "";
      if (o && o.l === true && typeof Translator !== "undefined") TC.l = true;
    }
  } catch (e) {}
}
export function trSaveCfg() {
  storeSet(CFG_K, JSON.stringify({
    u: TC.cu,
    l: TC.l
  }));
}
export function trLoadHist() {
  try {
    const r = storeGet(HIS_K);
    if (r) {
      const a = JSON.parse(r);
      if (Array.isArray(a)) TS.h = a;
    }
  } catch (e) {
    TS.h = [];
  }
}
export function trSaveHist() {
  storeSet(HIS_K, JSON.stringify(TS.h.slice(0, TC.m)));
}
function trDetect(t) {
  if (!t || !t.trim()) return "auto";
  if (/[\u3040-\u309f\u30a0-\u30ff]/.test(t)) return "ja";
  if (/[\uac00-\ud7af]/.test(t)) return "ko";
  if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(t)) return "zh";
  if (/[\u0400-\u04ff]/.test(t)) return "ru";
  if (/[\u0600-\u06ff]/.test(t)) return "ar";
  return "en";
}
function trOpp(l) {
  return l === "zh" ? "en" : l === "en" ? "zh" : "zh";
}
export function trCount() {
  const v = trIn.value;
  const n = v.length;
  cc.textContent = n + " / " + TC.x + " 字";
  cc.style.color = n > TC.x ? "#ef4444" : "";
  trCopy.disabled = !trOut.textContent.trim();
  trClear.disabled = !n && !trOut.textContent;
}
export function trCancel() {
  clearTimeout(TS.timer);
  if (TS.a) {
    TS.a.abort();
    TS.a = null;
  }
  trSpin.classList.remove("on");
}
/* 浏览器内置（端侧）翻译：仅在用户开启、且模型已下载时使用；否则返回 null，回落到服务器接口 */
async function trLocal(text, s, t, signal) {
  if (!TC.l || typeof Translator === "undefined") return null;
  try {
    if ((await Translator.availability({ sourceLanguage: s, targetLanguage: t })) !== "available") return null;
    const tr = await Translator.create({ sourceLanguage: s, targetLanguage: t });
    try {
      return await tr.translate(text, { signal });
    } finally {
      tr.destroy();
    }
  } catch (e) {
    if (e.name === "AbortError") throw e;
    return null;
  }
}
/* 开启开关时（有用户手势）预先下载中↔英模型；返回是否就绪 */
export async function trLocalPrepare() {
  setStat("正在准备本地翻译模型…", "var(--muted)");
  try {
    await Promise.all([["zh", "en"], ["en", "zh"]].map(async function ([a, b]) {
      const tr = await Translator.create({ sourceLanguage: a, targetLanguage: b });
      tr.destroy();
    }));
    toast("本地翻译已就绪", "su");
    return true;
  } catch (e) {
    toast("本地翻译不可用：" + (e.message || e.name), "er");
    return false;
  } finally {
    restoreStatus();
  }
}
export async function trRun() {
  const tx = trIn.value.trim();
  if (!tx) {
    trCancel();
    trOut.textContent = "";
    TS.l = "";
    trCount();
    restoreStatus();
    return;
  }
  if (tx === TS.l && trOut.textContent) return;
  if (tx.length > TC.x) {
    toast("文本过长，限制 " + TC.x + " 字符", "er");
    return;
  }
  trCancel();
  const ac = new AbortController();
  TS.a = ac;
  trSpin.classList.add("on");
  setStat("翻译中…", "var(--muted)");
  let s = trDetect(tx);
  if (s === "auto") s = "en";
  const t = trOpp(s);
  try {
    let out = await trLocal(tx, s, t, ac.signal);
    if (out === null) {
      const rs = await fetch(TC.cu || TU0, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: s,
          to: t,
          text: tx,
          html: false
        }),
        signal: ac.signal
      });
      if (!rs.ok) throw new Error("HTTP " + rs.status + "：翻译服务异常");
      const dt = await rs.json();
      if (typeof dt.result !== "string") throw new Error("翻译服务返回格式异常");
      out = dt.result;
    }
    trOut.textContent = out;
    TS.l = tx;
    trAdd(tx, out, s, t);
    setStat("翻译完成", "var(--ok)");
  } catch (er) {
    if (er.name === "AbortError") return;
    console.error(er);
    trOut.textContent = "";
    TS.l = "";
    toast(er instanceof TypeError ? "无法连接翻译服务，请检查网络或 API 地址" : er.message || "翻译失败", "er");
    setStat("翻译失败", "#ef4444");
  } finally {
    if (TS.a === ac) {
      TS.a = null;
      trSpin.classList.remove("on");
    }
    trCount();
  }
}
export function trSchedule() {
  trCount();
  clearTimeout(TS.timer);
  TS.timer = setTimeout(trRun, TC.d);
}
function trAdd(s, t, sl, tl) {
  if (!s || !t) return;
  if (TS.h.length && TS.h[0].s === s) return;
  TS.h.unshift({
    s: s,
    t: t,
    sl: sl,
    tl: tl
  });
  if (TS.h.length > TC.m) TS.h = TS.h.slice(0, TC.m);
  trSaveHist();
  trRenderHist();
}
export function trRenderHist() {
  histList.textContent = "";
  if (!TS.h.length) {
    const e = document.createElement("div");
    e.className = "hist-empty";
    e.textContent = "暂无";
    histList.appendChild(e);
    histClear.disabled = true;
    return;
  }
  histClear.disabled = false;
  TS.h.forEach(function (it) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "hist-item";
    const a = document.createElement("div");
    a.className = "hist-s";
    a.textContent = it.s;
    const b = document.createElement("div");
    b.className = "hist-t";
    b.textContent = it.t;
    el.appendChild(a);
    el.appendChild(b);
    el.addEventListener("click", function () {
      trCancel();
      trIn.value = it.s;
      trOut.textContent = it.t;
      TS.l = it.s;
      trCount();
      restoreStatus();
      closeModals();
    });
    histList.appendChild(el);
  });
}

/* ===== 公众号 Markdown 编辑器（唯一编辑器） ===== */
