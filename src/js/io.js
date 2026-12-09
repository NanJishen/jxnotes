/**
 * 导出 / 导入
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initIo() 里，由 main.js 按原顺序调用）
 */
import { renderToCanvas } from './screenshot.js';
import { closeDropdowns, closeModals, copyToClipboard, download, flashStatus, setStat, toast } from './common.js';
import { appEl, fi } from './core.js';
import { WX, WX_FONT, wxEditor, wxEnsure, wxOut } from './editor.js';
import { wxReplace } from './images.js';
import { h2m } from './xthread.js';

/* ===== 导出 / 导入 ===== */
function wxPage(html) {
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>极限玩家 笔记</title></head><body style="margin:0;background:#f4f4f5"><div style="max-width:677px;margin:0 auto;padding:24px 20px 40px;background:#fff;color:#334155;text-align:left;font-family:' + WX_FONT + '">' + html + "</div></body></html>";
}
async function exportPng() {
  closeModals();
  closeDropdowns();
  try {
    await new Promise(function (r) {
      setTimeout(r, 320);
    });
    const el = appEl;
    const canvas = await renderToCanvas(el, {
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      scale: 2,
      width: el.clientWidth,
      height: el.clientHeight,
      ignoreIds: ["toastBox"]
    });
    canvas.toBlob(function (blob) {
      if (!blob) {
        setStat("PNG 导出失败", "#ef4444");
        return;
      }
      download("notes.png", blob);
      flashStatus("PNG 已保存");
    }, "image/png");
  } catch (err) {
    setStat("PNG 导出失败", "#ef4444");
    console.error(err);
  }
}
export function doSave(type) {
  wxEnsure();
  const md = wxEditor.value;
  if (type === "copy") copyToClipboard(md);else if (type === "md") download("notes.md", md, "text/markdown");else if (type === "txt") download("notes.txt", (wxOut.innerText || wxOut.textContent || "").trim(), "text/plain");else if (type === "json") download("notes.json", JSON.stringify({
    markdown: md,
    theme: WX.theme,
    updated: new Date().toISOString()
  }, null, 2), "application/json");else if (type === "html") download("notes.html", wxPage(WX.html), "text/html");else if (type === "png") exportPng();
}
export function initIo() {
  fi.addEventListener("change", function () {
    const file = fi.files[0];
    if (!file) return;
    file.text().then(function (raw) {
      let md = null;
      if (/\.json$/i.test(file.name)) {
        try {
          const d = JSON.parse(raw);
          if (typeof d === "string") md = d;else if (d && typeof d.markdown === "string") md = d.markdown;else if (d && typeof d.html === "string") md = h2m(d.html);else if (d && typeof d.text === "string") md = d.text;
        } catch (e) {}
        if (md === null) toast("无效的 JSON 文件", "er");
      } else md = raw;
      if (md !== null) {
        wxReplace(md);
        wxEditor.setSelectionRange(0, 0);
        wxEditor.scrollTop = 0;
        toast("已导入", "su");
      }
      fi.value = "";
    });
  });

  /* ===== 左侧文件栏：新建 / 打开 / 链接本地目录（含子文件夹），实时保存 .md ===== */
}
