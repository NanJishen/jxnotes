/**
 * 插入图片：本地缓存 / 压缩
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initImages() 里，由 main.js 按原顺序调用）
 */
import { closeDropdowns, toast } from './common.js';
import { $ } from './core.js';
import { idbDone, idbOpen, idbReq } from './idb.js';
import { WX, WX_CHECK, wxCopyBtn, wxCopyIdle, wxEditor, wxEnsure, wxOut, wxRender } from './editor.js';
import { wxInsert } from './themes.js';
import { xCopyAll } from './xthread.js';
let wxCopyTimer = null;
/* ===== 插入图片：本地图片缓存在浏览器 IndexedDB 中（用于临时复制到公众号，避免误关页面丢失），网络图片直接引用链接 ===== */
const IMGS = {};
let IMG_GONE;
export function imgSrc(u) {
  const m = /^img:([\w-]+)$/.exec(u);
  return m ? IMGS[m[1]] ? IMGS[m[1]].u : IMG_GONE : u;
}
export function imgResolve(h, k) {
  return h.replace(/src="img:([\w-]+)"/g, function (x, id) {
    return 'src="' + (IMGS[id] ? IMGS[id][k] : IMG_GONE) + '"';
  });
}
/* 本地图片缓存：IndexedDB 直接存 Blob（不再是 base64 字符串）；打开页面时恢复仍被内容引用的图片，并清理不再引用的 */
let imgDB = null;
async function imgDbOpen() {
  if (!window.indexedDB) return null;
  try {
    return await idbOpen("bubble-modern-img", "imgs", { keyPath: "id" });
  } catch (e) {
    return null;
  }
}
async function imgDbPut(id, b) {
  if (!imgDB) return;
  try {
    const tx = imgDB.transaction("imgs", "readwrite");
    tx.objectStore("imgs").put({ id, b, t: Date.now() });
    await idbDone(tx);
  } catch (e) {
    toast("浏览器存储空间不足，这张图片关闭页面后会丢失", "er");
  }
}
/* Blob → data URL（复制到公众号需要内联图片）；Uint8Array.toBase64 在最新 Chrome 可用 */
export async function blobToDataUrl(blob) {
  const b64 = new Uint8Array(await blob.arrayBuffer()).toBase64();
  return "data:" + (blob.type || "application/octet-stream") + ";base64," + b64;
}
async function imgDbRestore() {
  imgDB = await imgDbOpen();
  if (!imgDB) return;
  let rows;
  try {
    rows = await idbReq(imgDB.transaction("imgs", "readonly").objectStore("imgs").getAll());
  } catch (e) {
    return;
  }
  const used = new Set((wxEditor.value.match(/img:[\w-]+/g) || []).map(function (x) {
    return x.slice(4);
  }));
  const drop = [];
  const migrate = [];
  let n = 0;
  for (const r of rows) {
    if (!used.has(r.id)) {
      drop.push(r.id);
      continue;
    }
    if (IMGS[r.id]) continue;
    try {
      let b = r.b;
      if (!b && r.d) {
        /* 旧版存的是 data URL 字符串：转成 Blob 并写回 */
        b = await (await fetch(r.d)).blob();
        migrate.push({ id: r.id, b, t: r.t || Date.now() });
      }
      if (!b) continue;
      IMGS[r.id] = { d: await blobToDataUrl(b), u: URL.createObjectURL(b) };
      n++;
    } catch (e) {}
  }
  if (drop.length || migrate.length) {
    try {
      const tx = imgDB.transaction("imgs", "readwrite");
      const os = tx.objectStore("imgs");
      drop.forEach(function (id) {
        os.delete(id);
      });
      migrate.forEach(function (m) {
        os.put(m);
      });
      await idbDone(tx);
    } catch (e) {}
  }
  if (n) wxRender();
}

/* 按需压缩：最长边不超过 1600px；GIF/SVG 与不大的原图保持原样。返回 Blob */
export async function imgBlobFromFile(file) {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 600 * 1024) return file;
    const w = Math.max(1, Math.round(bmp.width * k));
    const h = Math.max(1, Math.round(bmp.height * k));
    const c = new OffscreenCanvas(w, h);
    const cx = c.getContext("2d");
    const png = file.type === "image/png" || file.type === "image/webp";
    if (!png) {
      cx.fillStyle = "#fff";
      cx.fillRect(0, 0, w, h);
    }
    cx.drawImage(bmp, 0, 0, w, h);
    return await c.convertToBlob(png ? { type: "image/png" } : { type: "image/jpeg", quality: 0.88 });
  } finally {
    bmp.close();
  }
}
/* 图片单独成段插入到光标处；只插入一张且有选中文字时，选中文字作为图片说明 */
function imgInsertMd(srcs) {
  const a = wxEditor.selectionStart;
  const b = wxEditor.selectionEnd;
  const v = wxEditor.value;
  const alt = srcs.length === 1 ? v.substring(a, b).replace(/[[\]\n]/g, " ").trim() : "";
  const lead = a === 0 ? "" : /\n\n$/.test(v.slice(Math.max(0, a - 2), a)) ? "" : v[a - 1] === "\n" ? "\n" : "\n\n";
  wxInsert(lead + srcs.map(function (u, i) {
    return "![" + (i ? "" : alt) + "](" + u + ")";
  }).join("\n\n") + "\n\n", a, b);
}
async function imgInsertFiles(files) {
  const list = Array.from(files).filter(function (f) {
    return /^image\//.test(f.type);
  });
  if (!list.length) {
    toast("请选择图片文件", "er");
    return;
  }
  const srcs = [];
  for (let i = 0; i < list.length; i++) {
    try {
      const b = await imgBlobFromFile(list[i]);
      const id = "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      IMGS[id] = {
        d: await blobToDataUrl(b),
        u: URL.createObjectURL(b)
      };
      imgDbPut(id, b);
      srcs.push("img:" + id);
    } catch (e) {
      toast("图片读取失败：" + list[i].name, "er");
    }
  }
  if (srcs.length) {
    imgInsertMd(srcs);
    toast("已插入 " + srcs.length + " 张本地图片（已缓存在浏览器中）", "su");
  }
}
/* 整体替换编辑区内容（尽量保留撤销历史） */
export function wxReplace(text) {
  text = String(text).replace(/\r\n?/g, "\n");
  wxEditor.focus();
  wxEditor.select();
  let ok = false;
  try {
    ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete");
  } catch (e) {}
  if (!ok || wxEditor.value !== text) {
    wxEditor.value = text;
    wxRender();
  }
}
function wxLegacyCopy(html) {
  const box = document.createElement("div");
  box.contentEditable = "true";
  box.style.cssText = "position:fixed;left:-99999px;top:0;width:677px;pointer-events:none;background:#fff;color:#334155;text-align:left;";
  box.innerHTML = html;
  document.body.appendChild(box);
  const sl = window.getSelection();
  const r = document.createRange();
  r.selectNodeContents(box);
  sl.removeAllRanges();
  sl.addRange(r);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (e) {}
  sl.removeAllRanges();
  document.body.removeChild(box);
  return ok;
}
export async function wxCopy() {
  wxEnsure();
  if (WX.mode === "x") {
    xCopyAll();
    return;
  }
  const html = WX.html || wxOut.innerHTML;
  const text = wxOut.innerText || wxOut.textContent || "";
  if (!html) {
    toast("没有可复制的内容，请先输入 Markdown", "er");
    return;
  }
  let ok = false;
  if (navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], {
          type: "text/html"
        }),
        "text/plain": new Blob([text], {
          type: "text/plain"
        })
      })]);
      ok = true;
    } catch (e) {}
  }
  if (!ok) ok = wxLegacyCopy(html);
  if (ok) {
    wxCopyBtn.classList.add("copied");
    wxCopyBtn.innerHTML = WX_CHECK;
    clearTimeout(wxCopyTimer);
    wxCopyTimer = setTimeout(function () {
      wxCopyBtn.classList.remove("copied");
      wxCopyBtn.innerHTML = wxCopyIdle;
    }, 2400);
    toast("已复制，请到公众号后台粘贴", "su");
  } else toast("自动复制受限，请在预览区全选后手动复制", "er");
}

/* ===== X 推文模式：按 X 的计数规则（中日韩字符计 2、链接计 23）拆成推文串 ===== */

export function initImages() {
  IMG_GONE = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="160"><rect width="100%" height="100%" fill="#f4f4f5"/><text x="50%" y="50%" fill="#a1a1aa" font-size="22" font-family="sans-serif" text-anchor="middle" dominant-baseline="middle">本地图片已丢失（浏览器缓存被清除），请重新插入</text></svg>');
  $("imgBtn").addEventListener("click", function () {
    $("imgFile").click();
  });
  $("imgBtnM").addEventListener("click", function () {
    closeDropdowns();
    $("imgFile").click();
  });
  $("imgFile").addEventListener("change", function (e) {
    const fs = e.target.files;
    if (fs && fs.length) imgInsertFiles(fs);
    e.target.value = "";
  });
  wxEditor.addEventListener("paste", function (e) {
    const cd = e.clipboardData;
    if (!cd) return;
    const fs = Array.prototype.filter.call(cd.files || [], function (f) {
      return /^image\//.test(f.type);
    });
    if (!fs.length || cd.getData("text/plain")) return;
    e.preventDefault();
    imgInsertFiles(fs);
  });
  imgDbRestore();

  /* 整体替换编辑区内容（尽量保留撤销历史） */
}
