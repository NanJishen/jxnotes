/**
 * 左侧文件栏：目录树 / 实时保存 / 右键菜单 / 拖拽打开
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initFilebar() 里，由 main.js 按原顺序调用）
 */
import { openModal, toast } from './common.js';
import { idbDone, idbOpen, idbReq } from './idb.js';
import { $, coarse, fi, saveBtn, storeGet, storeSet } from './core.js';
import { wxEditor, wxView } from './editor.js';

/* ===== 左侧文件栏：新建 / 打开 / 链接本地目录（含子文件夹），实时保存 .md ===== */
let FS;
const FS_MAX = 4000;
let fsSide;
let fsBtn;
let fsList;
let fsCurEl;
let fsDirEl;
let fsDirName;
let fsCtx;
const FS_OPEN_K = "jxnotes-fs-open";
const FS_ICO = '<svg viewBox="0 0 24 24"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
const FS_FOLDER = '<svg viewBox="0 0 24 24"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>';
function fsSvg(p) {
  return '<svg viewBox="0 0 24 24">' + p + '</svg>';
}
let FS_I_NEWF;
let FS_I_NEWD;
let FS_I_MOVE;
let FS_I_REN;
let FS_I_DEL;
function fsChev(open) {
  return '<svg class="fs-chev' + (open ? ' open' : '') + '" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>';
}
let fsDbP = null;
function fsDb() {
  if (!fsDbP) fsDbP = idbOpen("jxnotes-fs", "kv").catch(function (e) {
    fsDbP = null;
    throw e;
  });
  return fsDbP;
}
async function fsKvGet(k) {
  try {
    const db = await fsDb();
    return await idbReq(db.transaction("kv").objectStore("kv").get(k));
  } catch (e) {
    return undefined;
  }
}
async function fsKvSet(k, v) {
  try {
    const db = await fsDb();
    const tx = db.transaction("kv", "readwrite");
    if (v === undefined) tx.objectStore("kv").delete(k);
    else tx.objectStore("kv").put(v, k);
    await idbDone(tx);
  } catch (e) {}
}
function fsNarrow() {
  return window.matchMedia("(max-width: 860px)").matches;
}
function fsMsg(e) {
  return e && e.message || String(e);
}
export function fsParentKey(key) {
  const i = key.lastIndexOf("/");
  return i < 0 ? "" : key.slice(0, i);
}
function fsParentHandle(key) {
  return (FS.dmap[fsParentKey(key)] || FS.root).handle;
}
export function fsIn(k, base) {
  return k === base || k.indexOf(base + "/") === 0;
}
async function fsPerm(h, ask) {
  const o = {
    mode: "readwrite"
  };
  try {
    if ((await h.queryPermission(o)) === "granted") return true;
    if (ask && (await h.requestPermission(o)) === "granted") return true;
  } catch (e) {}
  return false;
}
function fsApply(on) {
  wxView.classList.toggle("fs-open", on);
  if (on) fsSide.removeAttribute("inert");else fsSide.setAttribute("inert", "");
  fsBtn.classList.toggle("on", on);
  fsBtn.setAttribute("aria-pressed", on ? "true" : "false");
  fsBtn.title = on ? "收起文件栏" : "文件栏";
}
function fsToggle(on) {
  if (on === undefined) on = !wxView.classList.contains("fs-open");
  fsApply(on);
  storeSet(FS_OPEN_K, on ? "1" : "0");
}
function fsLoad(text, keep) {
  const a = wxEditor.selectionStart;
  const b = wxEditor.selectionEnd;
  const top = wxEditor.scrollTop;
  FS.loading = true;
  wxEditor.value = String(text).replace(/\r\n?/g, "\n");
  const n = wxEditor.value.length;
  if (keep) wxEditor.setSelectionRange(Math.min(a, n), Math.min(b, n));else wxEditor.setSelectionRange(0, 0);
  wxEditor.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  wxEditor.scrollTop = keep ? top : 0;
  FS.loading = false;
}
function fsUiCur() {
  const c = FS.cur;
  fsCurEl.textContent = c ? c.ro ? c.name + "（只读）" : c.name : "";
  fsCurEl.title = c && c.hold ? c.name + "（已暂停自动保存，按 Ctrl+S 重试）" : fsCurEl.textContent;
  fsCurEl.classList.toggle("dirty", !!c && FS.dirty);
  const on = fsList.querySelector(".fs-item.on");
  if (on) on.classList.toggle("dirty", !!c && FS.dirty);
}
function fsItem(name, on, fn, key) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "fs-item" + (on ? " on" : "");
  b.title = name;
  b.innerHTML = FS_ICO;
  if (key !== undefined) {
    b.dataset.ft = "file";
    b.dataset.fk = key;
  }
  const sp = document.createElement("span");
  sp.textContent = name;
  b.appendChild(sp);
  const d = document.createElement("i");
  d.className = "fs-dot";
  b.appendChild(d);
  b.addEventListener("click", fn);
  return b;
}
function fsEmpty(text, btnText, fn) {
  const d = document.createElement("div");
  d.className = "fs-empty";
  const p = document.createElement("p");
  p.textContent = text;
  d.appendChild(p);
  if (btnText) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = btnText;
    b.addEventListener("click", fn);
    d.appendChild(b);
  }
  return d;
}
function fsNewDone() {
  FS.newing = false;
  FS.newText = null;
  fsRender();
}
let fsFocusIp = null;
function fsNewRow(depth) {
  const w = document.createElement("div");
  w.className = "fs-new";
  w.style.paddingLeft = depth * 0.9 + "rem";
  const folder = FS.newKind === "folder";
  const ip = document.createElement("input");
  ip.type = "text";
  ip.placeholder = folder ? "文件夹名称，回车创建" : "文档名称，回车创建";
  ip.value = folder ? "新建文件夹" : "未命名";
  ip.maxLength = 100;
  ip.spellcheck = false;
  ip.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      const v = ip.value;
      const t = FS.newText;
      const tg = FS.newTarget;
      fsNewDone();
      if (folder) fsCreateFolder(v, tg);else fsCreateFile(v, t == null ? "" : t, tg);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      fsNewDone();
    }
  });
  ip.addEventListener("blur", function () {
    setTimeout(function () {
      if (FS.newing) fsNewDone();
    }, 150);
  });
  w.appendChild(ip);
  fsFocusIp = ip;
  return w;
}
function fsRenameRow(depth, name, kind, key) {
  const w = document.createElement("div");
  w.className = "fs-new";
  w.style.paddingLeft = depth * 0.9 + (kind === "file" ? 1.3 : 0) + "rem";
  const ip = document.createElement("input");
  ip.type = "text";
  ip.value = name;
  ip.maxLength = 120;
  ip.spellcheck = false;
  if (kind === "file") {
    const m = /\.(md|markdown)$/i.exec(name);
    ip._stem = m ? name.length - m[0].length : name.length;
  }
  function cancel() {
    if (FS.renaming === key) {
      FS.renaming = "";
      fsRender();
    }
  }
  ip.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      const v = ip.value;
      FS.renaming = "";
      fsRender();
      fsRename(kind, key, v);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      cancel();
    }
  });
  ip.addEventListener("blur", function () {
    setTimeout(cancel, 150);
  });
  w.appendChild(ip);
  fsFocusIp = ip;
  return w;
}
function fsRenderNode(node, depth) {
  const c = FS.cur;
  if (FS.newing && FS.newTarget === node.key) fsList.appendChild(fsNewRow(depth));
  node.dirs.forEach(function (d) {
    const open = !!FS.openDirs[d.key];
    if (FS.renaming === d.key && FS.renameKind === "dir") fsList.appendChild(fsRenameRow(depth, d.name, "dir", d.key));else {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fs-item fs-folder" + (FS.sel === d.key ? " sel" : "");
      b.title = d.name;
      b.dataset.ft = "dir";
      b.dataset.fk = d.key;
      b.style.paddingLeft = 0.6 + depth * 0.9 + "rem";
      b.innerHTML = fsChev(open) + FS_FOLDER;
      const sp = document.createElement("span");
      sp.textContent = d.name;
      b.appendChild(sp);
      b.addEventListener("click", function () {
        fsToggleDir(d);
      });
      fsList.appendChild(b);
    }
    if (open && d.loaded) fsRenderNode(d, depth + 1);
  });
  node.files.forEach(function (f) {
    if (FS.renaming === f.key && FS.renameKind === "file") {
      fsList.appendChild(fsRenameRow(depth, f.name, "file", f.key));
      return;
    }
    const b = fsItem(f.name, !!c && !c.standalone && c.key === f.key, function () {
      fsPick(f);
    }, f.key);
    b.style.paddingLeft = 0.6 + depth * 0.9 + 1.3 + "rem";
    fsList.appendChild(b);
  });
}
function fsRender() {
  fsList.textContent = "";
  fsFocusIp = null;
  fsDirEl.hidden = !FS.dir;
  fsDirName.textContent = FS.dir ? FS.dir.name : "";
  fsDirEl.classList.toggle("sel", !!FS.dir && FS.sel === "");
  const c = FS.cur;
  if (c && c.standalone) fsList.appendChild(fsItem(c.name, true, function () {}));
  if (!FS.dir) {
    if (!(c && c.standalone)) fsList.appendChild(fsEmpty("链接本地目录后，目录中的文件夹和 .md 文档会列在这里，编辑时实时保存。", "链接本地目录", fsLinkDir));
  } else if (FS.need) fsList.appendChild(fsEmpty("需要重新授权访问该目录", "恢复访问", fsRestore));else if (FS.root) {
    fsRenderNode(FS.root, 0);
    if (!FS.root.dirs.length && !FS.root.files.length && !FS.newing) fsList.appendChild(fsEmpty("目录中还没有 .md 文档或文件夹，点击上方按钮新建。"));
  }
  fsUiCur();
  const ip = fsFocusIp;
  if (ip) setTimeout(function () {
    ip.focus();
    if (ip._stem != null) ip.setSelectionRange(0, ip._stem);else ip.select();
  }, 0);
}
export function fsMkNode(name, handle, path) {
  return {
    name: name,
    handle: handle,
    path: path,
    key: path.join("/"),
    dirs: [],
    files: [],
    loaded: false
  };
}
async function fsScanNode(node, deep) {
  const ds = [];
  const fl = [];
  try {
    let cnt = 0;
    for await (const en of node.handle.entries()) {
      if (++cnt > FS_MAX) {
        if (!FS.capWarned) {
          FS.capWarned = true;
          toast("目录项过多，仅显示前 " + FS_MAX + " 项", "er");
        }
        break;
      }
      const nm = en[0];
      const h = en[1];
      if (h.kind === "directory") {
        if (nm.charAt(0) !== "." && nm !== "node_modules") ds.push(fsMkNode(nm, h, node.path.concat(nm)));
      } else if (/\.(md|markdown)$/i.test(nm)) {
        const p = node.path.concat(nm);
        fl.push({
          name: nm,
          handle: h,
          path: p,
          key: p.join("/")
        });
      }
    }
  } catch (e) {
    if (!node.path.length) toast("无法读取目录", "er");
    return;
  }
  const cmp = function (a, b) {
    return a.name.localeCompare(b.name, "zh-CN", {
      numeric: true
    });
  };
  ds.sort(cmp);
  fl.sort(cmp);
  node.dirs = ds;
  node.files = fl;
  node.loaded = true;
  FS.dmap[node.key] = node;
  fl.forEach(function (f) {
    FS.map[f.key] = f;
  });
  ds.forEach(function (d) {
    FS.dmap[d.key] = d;
  });
  if (deep) await Promise.all(ds.filter(function (d) {
    return FS.openDirs[d.key];
  }).map(function (d) {
    return fsScanNode(d, true);
  }));
}
async function fsScanTree() {
  if (!FS.dir) return;
  FS.map = {};
  FS.dmap = {};
  FS.root = fsMkNode(FS.dir.name, FS.dir, []);
  await fsScanNode(FS.root, true);
  FS.scanAt = Date.now();
}
export function fsSig(n) {
  return n.dirs.map(function (d) {
    return "d:" + d.name + (d.loaded ? "{" + fsSig(d) + "}" : "");
  }).join("|") + "/" + n.files.map(function (f) {
    return f.name;
  }).join("|");
}
/* 只在目录结构真的变了才重绘；节流 3 秒；输入框编辑中不打扰 */
async function fsRefresh(force) {
  if (!FS.dir || FS.need || FS.renaming || FS.newing) return;
  if (!force && Date.now() - FS.scanAt < 3000) return;
  const before = FS.root ? fsSig(FS.root) : "";
  await fsScanTree();
  if (!FS.root || fsSig(FS.root) !== before) fsRender();
}
function fsObserve() {
  fsUnobserve();
  if (!FS.dir || !window.FileSystemObserver) return;
  try {
    FS.obs = new window.FileSystemObserver(function () {
      clearTimeout(FS.obsT);
      FS.obsT = setTimeout(function () {
        fsRefresh(true);
      }, 400);
    });
    const r = FS.obs.observe(FS.dir, {
      recursive: true
    });
    if (r && r.catch) r.catch(function () {
      FS.obs = null;
    });
  } catch (e) {
    FS.obs = null;
  }
}
function fsUnobserve() {
  clearTimeout(FS.obsT);
  if (FS.obs) {
    try {
      FS.obs.disconnect();
    } catch (e) {}
    FS.obs = null;
  }
}
async function fsToggleDir(d) {
  FS.sel = d.key;
  if (FS.openDirs[d.key]) delete FS.openDirs[d.key];else {
    FS.openDirs[d.key] = true;
    await fsScanNode(d, true);
  }
  fsRender();
}
function fsTarget() {
  const s = FS.sel;
  if (!s || !FS.dmap[s]) return "";
  const p = s.split("/");
  for (let i = 1; i < p.length; i++) if (!FS.openDirs[p.slice(0, i).join("/")]) return "";
  return s;
}
/* ---------- 保存（含外部修改冲突检测） ---------- */
function fsAskConflict(name, canCopy) {
  const m = $("fsCfModal");
  $("fsCfTxt").textContent = "「" + name + "」在你编辑期间被其他程序修改了，请选择如何处理：";
  $("fsCfCopy").style.display = canCopy ? "" : "none";
  return new Promise(function (res) {
    m.returnValue = "";
    /* 点按钮 → close(值)；Esc / 点遮罩 / × → 返回值为空，视为「稍后处理」 */
    m.addEventListener("close", function () {
      res(m.returnValue || null);
    }, { once: true });
    m.querySelectorAll("[data-c]").forEach(function (b) {
      b.onclick = function () {
        m.close(b.dataset.c);
      };
    });
    openModal(m);
  });
}
async function fsExists(dir, name) {
  try {
    await dir.getFileHandle(name);
    return true;
  } catch (e) {}
  try {
    await dir.getDirectoryHandle(name);
    return true;
  } catch (e) {}
  return false;
}
async function fsSaveCopy(c, text) {
  const pk = fsParentKey(c.key);
  const pn = FS.dmap[pk] || FS.root;
  const base = c.name.replace(/\.(md|markdown)$/i, "");
  const ext = c.name.slice(base.length);
  let n = base + " (冲突副本)" + ext;
  let i = 1;
  while (await fsExists(pn.handle, n)) {
    i++;
    n = base + " (冲突副本 " + i + ")" + ext;
  }
  const h = await pn.handle.getFileHandle(n, {
    create: true
  });
  const w = await h.createWritable();
  await w.write(c.crlf ? text.replace(/\n/g, "\r\n") : text);
  await w.close();
  const key = (pk ? pk + "/" : "") + n;
  await fsScanTree();
  const e = FS.map[key];
  if (e) {
    const f = await e.handle.getFile();
    FS.cur = {
      name: n,
      key: key,
      handle: e.handle,
      lm: f.lastModified,
      disk: text,
      crlf: c.crlf,
      standalone: false,
      ro: false
    };
    FS.dirty = false;
    fsKvSet("last", key);
    fsRender();
    toast("已另存为副本：" + n, "su");
  }
}
async function fsWrite() {
  const c = FS.cur;
  if (!c || c.ro || !FS.dirty || c.hold) return;
  try {
    const f0 = await c.handle.getFile();
    if (f0.lastModified !== c.lm) {
      const ext = (await f0.text()).replace(/\r\n?/g, "\n");
      if (ext === wxEditor.value) {
        c.lm = f0.lastModified;
        c.disk = ext;
        FS.dirty = false;
        fsUiCur();
        return;
      }
      if (ext !== c.disk) {
        const ch = await fsAskConflict(c.name, !c.standalone);
        if (FS.cur !== c) return;
        if (ch === "load") {
          c.lm = f0.lastModified;
          c.disk = ext;
          FS.dirty = false;
          fsLoad(ext, true);
          fsUiCur();
          return;
        }
        if (ch === "copy") {
          await fsSaveCopy(c, wxEditor.value);
          return;
        }
        if (ch !== "over") {
          c.hold = true;
          fsUiCur();
          return;
        }
      }
    }
    const text = wxEditor.value;
    FS.dirty = false;
    const w = await c.handle.createWritable();
    await w.write(c.crlf ? text.replace(/\n/g, "\r\n") : text);
    await w.close();
    c.disk = text;
    c.lm = (await c.handle.getFile()).lastModified;
  } catch (e) {
    if (e && e.name === "NotFoundError") {
      FS.cur = null;
      FS.dirty = false;
      fsKvSet("last");
      fsRender();
      toast("文件已被移除或移动，内容仍保留在编辑区", "er");
      return;
    }
    FS.dirty = true;
    if (!FS.warned) {
      FS.warned = true;
      toast("保存失败：" + fsMsg(e), "er");
      setTimeout(function () {
        FS.warned = false;
      }, 5000);
    }
  }
  fsUiCur();
}
function fsFlush() {
  clearTimeout(FS.t);
  FS.t = 0;
  FS.q = FS.q.then(fsWrite);
  return FS.q;
}
function fsExclusive(fn) {
  clearTimeout(FS.t);
  FS.t = 0;
  const p = FS.q.then(fn);
  FS.q = p.then(function () {}, function () {});
  return p;
}
function fsMark() {
  const c = FS.cur;
  if (!c || c.ro || FS.loading) return;
  const was = FS.dirty;
  FS.dirty = true;
  if (!was) fsUiCur();
  if (c.hold) return;
  clearTimeout(FS.t);
  FS.t = setTimeout(fsFlush, 600);
}
async function fsLeaveOk() {
  await fsFlush();
  if (FS.cur && FS.dirty && !FS.cur.ro) return confirm("当前文档有未能保存的修改，继续操作将丢失这些修改，是否继续？");
  return true;
}
async function fsOpenEntry(ent, o) {
  o = o || {};
  if (!(await fsLeaveOk())) return;
  if (!FS.cur && wxEditor.value.trim() && !o.force && !confirm("当前内容尚未保存到文件，打开文档将替换它，是否继续？")) return;
  let f;
  let text;
  try {
    f = await ent.handle.getFile();
    text = await f.text();
  } catch (e) {
    toast("无法读取：" + ent.name, "er");
    return;
  }
  FS.cur = {
    name: ent.name,
    key: ent.key || "",
    handle: ent.handle,
    lm: f.lastModified,
    disk: text.replace(/\r\n?/g, "\n"),
    crlf: /\r\n/.test(text),
    standalone: !!ent.standalone,
    ro: !!o.ro
  };
  FS.dirty = false;
  fsLoad(text);
  if (ent.standalone) fsKvSet("last");else {
    fsKvSet("last", ent.key);
    FS.sel = ent.path.slice(0, -1).join("/");
  }
  fsRender();
  if (o.ro) toast("没有写入权限，仅可查看，修改不会保存", "er");
  if (!o.silent && fsNarrow()) fsToggle(false);
  if (!o.silent && !coarse) wxEditor.focus();
}
function fsPick(f) {
  const c = FS.cur;
  if (c && !c.standalone && c.key === f.key) {
    if (fsNarrow()) fsToggle(false);
    return;
  }
  fsOpenEntry(f);
}
export function fsSafeName(name, def) {
  name = String(name || "").replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "").trim().replace(/^\.+/, "");
  return name || def;
}
export function fsUnique(node, n, ext) {
  const used = {};
  node.dirs.concat(node.files).forEach(function (x) {
    used[x.name.toLowerCase()] = 1;
  });
  const base = n;
  let r = n + ext;
  let i = 1;
  while (used[r.toLowerCase()]) {
    i++;
    r = base + " " + i + ext;
  }
  return r;
}
async function fsCreateFile(name, text, tg) {
  name = fsSafeName(name, "未命名");
  if (!/\.(md|markdown)$/i.test(name)) name += ".md";
  try {
    await fsFlush();
    const node = FS.dmap[tg] || FS.root;
    await fsScanNode(node, true);
    const base = name.replace(/\.(md|markdown)$/i, "");
    const ext = name.slice(base.length);
    const n = fsUnique(node, base, ext);
    const h = await node.handle.getFileHandle(n, {
      create: true
    });
    const w = await h.createWritable();
    await w.write(text || "");
    await w.close();
    const key = node.path.concat(n).join("/");
    if (node.key) FS.openDirs[node.key] = true;
    await fsScanTree();
    await fsOpenEntry(FS.map[key] || {
      name: n,
      key: key,
      path: node.path.concat(n),
      handle: h
    }, {
      force: true
    });
  } catch (e) {
    toast("创建失败：" + fsMsg(e), "er");
  }
}
async function fsCreateFolder(name, tg) {
  name = fsSafeName(name, "新建文件夹");
  try {
    const node = FS.dmap[tg] || FS.root;
    await fsScanNode(node, true);
    const n = fsUnique(node, name, "");
    await node.handle.getDirectoryHandle(n, {
      create: true
    });
    const key = node.path.concat(n).join("/");
    if (node.key) FS.openDirs[node.key] = true;
    FS.openDirs[key] = true;
    FS.sel = key;
    await fsScanTree();
    fsRender();
    toast("已新建文件夹：" + n, "su");
  } catch (e) {
    toast("创建失败：" + fsMsg(e), "er");
  }
}
async function fsStartNew(kind, text) {
  const tg = fsTarget();
  if (tg && !FS.openDirs[tg]) {
    FS.openDirs[tg] = true;
    await fsScanNode(FS.dmap[tg], true);
  }
  if (!wxView.classList.contains("fs-open")) fsToggle(true);
  FS.newing = true;
  FS.newKind = kind;
  FS.newText = text == null ? null : text;
  FS.newTarget = tg;
  FS.renaming = "";
  fsRender();
}
async function fsNew() {
  if (!(await fsLeaveOk())) return;
  if (!FS.dir || FS.need) {
    if (!FS.cur && wxEditor.value.trim() && !confirm("当前内容尚未保存到文件，新建将清空编辑区，是否继续？")) return;
    FS.cur = null;
    FS.dirty = false;
    fsKvSet("last");
    fsLoad("");
    fsRender();
    if (!coarse) wxEditor.focus();
    toast("已新建空白文档");
    return;
  }
  if (!FS.cur && wxEditor.value.trim() && !confirm("当前内容尚未保存到文件，新建文档将替换它，是否继续？")) return;
  fsStartNew("file", null);
}
function fsNewFolder() {
  if (!FS.dir || FS.need) {
    toast("请先链接本地目录");
    return;
  }
  fsStartNew("folder", null);
}
/* ---------- 重命名 / 移动 / 删除 ---------- */
async function fsCopyDir(src, dst) {
  for await (const en of src.entries()) {
    if (en[1].kind === "directory") await fsCopyDir(en[1], await dst.getDirectoryHandle(en[0], {
      create: true
    }));else {
      const f = await en[1].getFile();
      const nh = await dst.getFileHandle(en[0], {
        create: true
      });
      const w = await nh.createWritable();
      await w.write(f);
      await w.close();
    }
  }
}
async function fsCopyRemove(kind, srcParent, name, destDir, newName) {
  let created = false;
  try {
    if (kind === "dir") {
      const h = await srcParent.getDirectoryHandle(name);
      const nd = await destDir.getDirectoryHandle(newName, {
        create: true
      });
      created = true;
      await fsCopyDir(h, nd);
      await srcParent.removeEntry(name, {
        recursive: true
      });
    } else {
      const fh = await srcParent.getFileHandle(name);
      const f = await fh.getFile();
      const nf = await destDir.getFileHandle(newName, {
        create: true
      });
      created = true;
      const w = await nf.createWritable();
      await w.write(f);
      await w.close();
      await srcParent.removeEntry(name);
    }
  } catch (e) {
    if (created) {
      try {
        await destDir.removeEntry(newName, {
          recursive: true
        });
      } catch (x) {}
    }
    throw e;
  }
}
async function fsMoveEntry(kind, srcKey, destDir, newName) {
  const name = srcKey.split("/").pop();
  const srcParent = fsParentHandle(srcKey);
  const h = kind === "dir" ? await srcParent.getDirectoryHandle(name) : await srcParent.getFileHandle(name);
  let same = false;
  try {
    same = await srcParent.isSameEntry(destDir);
  } catch (e) {}
  if (typeof h.move === "function") {
    try {
      if (same) await h.move(newName);else await h.move(destDir, newName);
      return;
    } catch (e) {}
  }
  if (same && name !== newName && name.toLowerCase() === newName.toLowerCase()) {
    const tmp = newName + ".__tmp" + Date.now();
    await fsCopyRemove(kind, srcParent, name, destDir, tmp);
    await fsCopyRemove(kind, srcParent, tmp, destDir, newName);
    return;
  }
  await fsCopyRemove(kind, srcParent, name, destDir, newName);
}
function fsRemapKeys(oldK, newK) {
  function map(k) {
    return fsIn(k, oldK) ? newK + k.slice(oldK.length) : k;
  }
  const od = {};
  Object.keys(FS.openDirs).forEach(function (k) {
    od[map(k)] = true;
  });
  FS.openDirs = od;
  FS.sel = map(FS.sel);
  const c = FS.cur;
  if (c && !c.standalone) {
    c.key = map(c.key);
    c.name = c.key.split("/").pop();
    fsKvSet("last", c.key);
  }
}
async function fsRebindCur() {
  const c = FS.cur;
  if (!c || c.standalone) return;
  const e = FS.map[c.key];
  if (e) {
    c.handle = e.handle;
    try {
      c.lm = (await e.handle.getFile()).lastModified;
    } catch (x) {}
  } else {
    FS.cur = null;
    FS.dirty = false;
    fsKvSet("last");
  }
}
function fsStartRename(kind, key) {
  FS.newing = false;
  FS.renaming = key;
  FS.renameKind = kind;
  fsRender();
}
async function fsRename(kind, key, newName) {
  const old = key.split("/").pop();
  newName = fsSafeName(newName, old);
  if (kind === "file" && !/\.(md|markdown)$/i.test(newName)) {
    const m = /\.(md|markdown)$/i.exec(old);
    newName += m ? m[0] : ".md";
  }
  if (newName === old) return;
  const pk = fsParentKey(key);
  const ph = fsParentHandle(key);
  await fsExclusive(async function () {
    try {
      await fsWrite();
      if (newName.toLowerCase() !== old.toLowerCase() && (await fsExists(ph, newName))) {
        toast("已存在同名项", "er");
        return;
      }
      await fsMoveEntry(kind, key, ph, newName);
      fsRemapKeys(key, (pk ? pk + "/" : "") + newName);
      await fsScanTree();
      await fsRebindCur();
      fsRender();
      toast("已重命名", "su");
    } catch (e) {
      toast("重命名失败：" + fsMsg(e), "er");
      try {
        await fsScanTree();
        fsRender();
      } catch (x) {}
    }
  });
}
async function fsWalkDirs(handle, path, depth, skipKey, out) {
  out.push({
    key: path.join("/"),
    handle: handle,
    path: path,
    name: path.length ? path[path.length - 1] : handle.name,
    depth: depth
  });
  if (out.length > 1500) return;
  const ds = [];
  try {
    for await (const en of handle.entries()) {
      if (en[1].kind === "directory" && en[0].charAt(0) !== "." && en[0] !== "node_modules") ds.push(en);
    }
  } catch (e) {
    return;
  }
  ds.sort(function (a, b) {
    return a[0].localeCompare(b[0], "zh-CN", {
      numeric: true
    });
  });
  for (let i = 0; i < ds.length; i++) {
    const p = path.concat(ds[i][0]);
    if (p.join("/") === skipKey) continue;
    await fsWalkDirs(ds[i][1], p, depth + 1, skipKey, out);
  }
}
async function fsPickDir(kind, key) {
  const modal = $("fsMvModal");
  const list = $("fsMvList");
  const { promise: result, resolve } = Promise.withResolvers();
  let done = false;
  function finish(v) {
    if (done) return;
    done = true;
    resolve(v);
    if (modal.open) modal.close();
  }
  /* Esc / 点遮罩 / × 关闭 = 取消 */
  modal.addEventListener("close", function () {
    finish(null);
  }, { once: true });
  $("fsMvTitle").textContent = (kind === "dir" ? "移动文件夹「" : "移动文件「") + key.split("/").pop() + "」到";
  list.textContent = "";
  list.appendChild(fsEmpty("正在读取文件夹…"));
  openModal(modal);
  const out = [];
  try {
    await fsWalkDirs(FS.dir, [], 0, kind === "dir" ? key : "", out);
  } catch (e) {}
  if (!done) {
    list.textContent = "";
    const cur = fsParentKey(key);
    out.forEach(function (d) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "fs-item";
      b.style.paddingLeft = 0.6 + d.depth * 0.9 + "rem";
      b.innerHTML = FS_FOLDER;
      const sp = document.createElement("span");
      sp.textContent = d.depth ? d.name : d.name + "（根目录）";
      b.appendChild(sp);
      if (d.key === cur) {
        b.disabled = true;
        sp.textContent += "（当前位置）";
      } else b.addEventListener("click", function () {
        finish(d);
      });
      list.appendChild(b);
    });
  }
  return result;
}
async function fsMove(kind, key) {
  const dest = await fsPickDir(kind, key);
  if (!dest) return;
  const name = key.split("/").pop();
  await fsExclusive(async function () {
    try {
      await fsWrite();
      if (await fsExists(dest.handle, name)) {
        toast("目标文件夹中已存在同名项", "er");
        return;
      }
      await fsMoveEntry(kind, key, dest.handle, name);
      const nk = (dest.key ? dest.key + "/" : "") + name;
      fsRemapKeys(key, nk);
      for (let i = 1; i <= dest.path.length; i++) FS.openDirs[dest.path.slice(0, i).join("/")] = true;
      await fsScanTree();
      await fsRebindCur();
      fsRender();
      toast("已移动到「" + (dest.key ? dest.name : dest.name + "（根目录）") + "」", "su");
    } catch (e) {
      toast("移动失败：" + fsMsg(e), "er");
      try {
        await fsScanTree();
        fsRender();
      } catch (x) {}
    }
  });
}
async function fsDelete(kind, key) {
  const name = key.split("/").pop();
  const ok = confirm(kind === "dir" ? "删除文件夹「" + name + "」及其中的所有内容（包括未在列表中显示的非 .md 文件）？此操作无法撤销。" : "删除文件「" + name + "」？此操作无法撤销。");
  if (!ok) return;
  await fsExclusive(async function () {
    try {
      await fsWrite();
      await fsParentHandle(key).removeEntry(name, {
        recursive: kind === "dir"
      });
      const c = FS.cur;
      const hit = c && !c.standalone && fsIn(c.key, key);
      Object.keys(FS.openDirs).forEach(function (k) {
        if (fsIn(k, key)) delete FS.openDirs[k];
      });
      if (fsIn(FS.sel, key)) FS.sel = fsParentKey(key);
      if (hit) {
        FS.cur = null;
        FS.dirty = false;
        fsKvSet("last");
      }
      await fsScanTree();
      fsRender();
      toast(hit ? "已删除；编辑区内容保留，当前未绑定文件" : "已删除", "su");
    } catch (e) {
      toast("删除失败：" + fsMsg(e), "er");
      try {
        await fsScanTree();
        fsRender();
      } catch (x) {}
    }
  });
}
/* ---------- 右键菜单（触屏长按同样可用） ---------- */
function fsCtxClose() {
  if (fsCtx.matches(":popover-open")) fsCtx.hidePopover();
  fsCtx.textContent = "";
}
function fsCtxOpen(x, y, items) {
  fsCtxClose();
  items.forEach(function (it) {
    if (it === "-") {
      const s = document.createElement("div");
      s.className = "dd-sep";
      fsCtx.appendChild(s);
      return;
    }
    const b = document.createElement("button");
    b.type = "button";
    b.className = "dd-item" + (it.danger ? " danger" : "");
    b.setAttribute("role", "menuitem");
    b.innerHTML = it.i;
    const sp = document.createElement("span");
    sp.textContent = it.t;
    b.appendChild(sp);
    b.addEventListener("click", function () {
      fsCtxClose();
      it.f();
    });
    fsCtx.appendChild(b);
  });
  fsCtx.showPopover();
  const r = fsCtx.getBoundingClientRect();
  fsCtx.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 8)) + "px";
  fsCtx.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) + "px";
}
function fsCtxNewFile(k) {
  FS.sel = k;
  fsNew();
}
function fsCtxNewDir(k) {
  FS.sel = k;
  fsNewFolder();
}
function fsCtxItems(kind, key) {
  const nf = {
    t: "新建文件",
    i: FS_I_NEWF,
    f: function () {
      fsCtxNewFile(kind === "file" ? fsParentKey(key) : key);
    }
  };
  const nd = {
    t: "新建文件夹",
    i: FS_I_NEWD,
    f: function () {
      fsCtxNewDir(key);
    }
  };
  if (kind === "root") {
    nf.f = function () {
      fsCtxNewFile("");
    };
    nd.f = function () {
      fsCtxNewDir("");
    };
    return [nf, nd];
  }
  const tail = [{
    t: kind === "dir" ? "移动文件夹" : "移动文件",
    i: FS_I_MOVE,
    f: function () {
      fsMove(kind, key);
    }
  }, {
    t: "重命名",
    i: FS_I_REN,
    f: function () {
      fsStartRename(kind, key);
    }
  }, {
    t: "删除",
    i: FS_I_DEL,
    danger: 1,
    f: function () {
      fsDelete(kind, key);
    }
  }];
  return kind === "dir" ? [nf, nd, "-"].concat(tail) : [nf, "-"].concat(tail);
}
function fsCtxFor(target, x, y) {
  const it = target && target.closest ? target.closest("[data-ft]") : null;
  fsCtxOpen(x, y, fsCtxItems(it ? it.dataset.ft : "root", it ? it.dataset.fk || "" : ""));
}
function fsOnCtx(e) {
  if (!FS.dir || FS.need) return;
  e.preventDefault();
  fsCtxFor(e.target, e.clientX, e.clientY);
}
let fsLp = 0;
let fsLpFired = false;
let fsLpX = 0;
let fsLpY = 0;
/* ---------- 打开 / 链接 / 同步 ---------- */
async function fsOpenHandle(h) {
  const ro = !(await fsPerm(h, true));
  let ent = null;
  if (FS.dir && !FS.need) {
    try {
      const p = await FS.dir.resolve(h);
      if (p && p.length) {
        for (let i = 1; i < p.length; i++) FS.openDirs[p.slice(0, i).join("/")] = true;
        await fsScanTree();
        ent = FS.map[p.join("/")] || null;
      }
    } catch (e) {}
  }
  await fsOpenEntry(ent || {
    name: h.name,
    handle: h,
    standalone: true
  }, {
    ro: ro
  });
}
async function fsOpenFile() {
  if (!window.showOpenFilePicker) {
    fi.click();
    return;
  }
  let hs;
  try {
    hs = await window.showOpenFilePicker({
      multiple: false,
      types: [{
        description: "Markdown / 文本",
        accept: {
          "text/markdown": [".md", ".markdown"],
          "text/plain": [".txt"]
        }
      }]
    });
  } catch (e) {
    return;
  }
  await fsOpenHandle(hs[0]);
}
async function fsLinkHandle(h) {
  if (!(await fsPerm(h, true))) {
    toast("未授予目录访问权限", "er");
    return;
  }
  await fsFlush();
  FS.dir = h;
  FS.need = false;
  FS.newing = false;
  FS.renaming = "";
  FS.openDirs = {};
  FS.sel = "";
  if (FS.cur && !FS.cur.standalone) {
    FS.cur = null;
    FS.dirty = false;
    fsKvSet("last");
  }
  fsKvSet("dir", h);
  await fsScanTree();
  fsRender();
  fsObserve();
  if (!wxView.classList.contains("fs-open")) fsToggle(true);
  toast("已链接目录：" + h.name, "su");
}
async function fsLinkDir() {
  if (!window.showDirectoryPicker) {
    toast(window.isSecureContext ? "当前浏览器不支持链接本地目录，请使用 Chrome / Edge" : "需要通过 https 或 localhost 访问才能链接本地目录", "er");
    return;
  }
  let h;
  try {
    h = await window.showDirectoryPicker({
      id: "jxnotes-md",
      mode: "readwrite"
    });
  } catch (e) {
    return;
  }
  await fsLinkHandle(h);
}
async function fsUnlink() {
  await fsFlush();
  fsUnobserve();
  FS.dir = null;
  FS.root = null;
  FS.map = {};
  FS.dmap = {};
  FS.openDirs = {};
  FS.sel = "";
  FS.need = false;
  FS.newing = false;
  FS.renaming = "";
  if (FS.cur && !FS.cur.standalone) {
    FS.cur = null;
    FS.dirty = false;
  }
  fsKvSet("dir");
  fsKvSet("last");
  fsRender();
  toast("已取消链接");
}
async function fsRestoreLast() {
  const k = await fsKvGet("last");
  if (!k) return;
  const p = k.split("/");
  for (let i = 1; i < p.length; i++) FS.openDirs[p.slice(0, i).join("/")] = true;
  await fsScanTree();
  const e = FS.map[k];
  if (e) await fsOpenEntry(e, {
    force: true,
    silent: true
  });else fsKvSet("last");
}
async function fsRestore() {
  if (!FS.dir) return;
  if (await fsPerm(FS.dir, true)) {
    FS.need = false;
    await fsScanTree();
    await fsRestoreLast();
    fsRender();
    fsObserve();
  } else toast("未授予访问权限", "er");
}
async function fsSync() {
  if (!FS.dir || FS.need) return;
  if (!FS.obs) await fsRefresh();
  const c = FS.cur;
  if (!c || FS.loading) return;
  try {
    const f = await c.handle.getFile();
    if (f.lastModified === c.lm) return;
    if (FS.dirty) {
      if (FS.lmWarn !== f.lastModified) {
        FS.lmWarn = f.lastModified;
        toast("该文件已被外部修改，保存时会让你选择如何处理");
      }
      return;
    }
    c.lm = f.lastModified;
    const t = (await f.text()).replace(/\r\n?/g, "\n");
    c.disk = t;
    if (t !== wxEditor.value && !FS.dirty) {
      fsLoad(t, true);
      toast("已同步文件的外部修改");
    }
  } catch (e) {
    if (e && e.name === "NotFoundError") {
      FS.cur = null;
      FS.dirty = false;
      fsKvSet("last");
      fsRender();
      toast("当前文件已被移除", "er");
    }
  }
}
/* ---------- 拖拽打开：拖入 .md / .markdown / .txt 打开，拖入文件夹则链接目录 ---------- */
let fsDropEl;
let fsDropN = 0;
function fsHasFiles(e) {
  const t = e.dataTransfer && e.dataTransfer.types;
  return !!t && Array.prototype.indexOf.call(t, "Files") >= 0;
}
async function fsHandleDrop(hp, files) {
  const hs = [];
  for (let i = 0; i < hp.length; i++) {
    if (hp[i]) {
      try {
        const h = await hp[i];
        if (h) hs.push(h);
      } catch (e) {}
    }
  }
  if (hs.length) {
    const dir = hs.filter(function (h) {
      return h.kind === "directory";
    })[0];
    const fl = hs.filter(function (h) {
      return h.kind === "file" && /\.(md|markdown|txt)$/i.test(h.name);
    });
    if (dir) {
      await fsLinkHandle(dir);
      return;
    }
    if (fl.length) {
      await fsOpenHandle(fl[0]);
      if (fl.length > 1) toast("一次只能打开一个文档，已打开第一个");
      return;
    }
    toast("仅支持拖入 .md / .markdown / .txt 文档或文件夹", "er");
    return;
  }
  const f = files.filter(function (x) {
    return /\.(md|markdown|txt)$/i.test(x.name);
  })[0];
  if (!f) {
    toast("仅支持拖入 .md / .markdown / .txt 文档", "er");
    return;
  }
  if (!(await fsLeaveOk())) return;
  if (!FS.cur && wxEditor.value.trim() && !confirm("当前内容尚未保存到文件，载入将替换它，是否继续？")) return;
  const text = await f.text();
  FS.cur = null;
  FS.dirty = false;
  fsKvSet("last");
  fsLoad(text);
  fsRender();
  toast("已载入内容（此浏览器无法写回原文件）");
}
export function initFilebar() {
  FS = {
    dir: null,
    root: null,
    map: {},
    dmap: {},
    openDirs: {},
    sel: "",
    cur: null,
    dirty: false,
    loading: false,
    t: 0,
    q: Promise.resolve(),
    need: false,
    newing: false,
    newKind: "file",
    newTarget: "",
    newText: null,
    renaming: "",
    renameKind: "file",
    warned: false,
    scanAt: 0,
    obs: null,
    obsT: 0,
    capWarned: false,
    lmWarn: 0
  };
  fsSide = $("fsSide");
  fsBtn = $("fsBtn");
  fsList = $("fsList");
  fsCurEl = $("fsCur");
  fsDirEl = $("fsDir");
  fsDirName = $("fsDirName");
  fsCtx = $("fsCtx");
  FS_I_NEWF = fsSvg('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="12" y1="18" x2="12" y2="12"></line><line x1="9" y1="15" x2="15" y2="15"></line>');
  FS_I_NEWD = fsSvg('<path d="M12 10v6"></path><path d="M9 13h6"></path><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path>');
  FS_I_MOVE = fsSvg('<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>');
  FS_I_REN = fsSvg('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"></path>');
  FS_I_DEL = fsSvg('<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>');
  fsList.addEventListener("contextmenu", fsOnCtx);
  fsDirEl.addEventListener("contextmenu", fsOnCtx);
  document.addEventListener("pointerdown", function (e) {
    if (fsCtx.matches(":popover-open") && !fsCtx.contains(e.target)) fsCtxClose();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && fsCtx.matches(":popover-open")) {
      e.stopPropagation();
      fsCtxClose();
    }
  }, true);
  window.addEventListener("blur", fsCtxClose);
  window.addEventListener("resize", fsCtxClose);
  fsList.addEventListener("scroll", fsCtxClose, {
    passive: true
  });
  fsList.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "touch" || !FS.dir || FS.need) return;
    clearTimeout(fsLp);
    fsLpX = e.clientX;
    fsLpY = e.clientY;
    const tg = e.target;
    fsLp = setTimeout(function () {
      fsLpFired = true;
      fsCtxFor(tg, fsLpX, fsLpY);
    }, 520);
  });
  fsList.addEventListener("pointermove", function (e) {
    if (fsLp && (Math.abs(e.clientX - fsLpX) > 8 || Math.abs(e.clientY - fsLpY) > 8)) {
      clearTimeout(fsLp);
      fsLp = 0;
    }
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) {
    fsList.addEventListener(t, function () {
      clearTimeout(fsLp);
      fsLp = 0;
    });
  });
  fsList.addEventListener("click", function (e) {
    if (fsLpFired) {
      fsLpFired = false;
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
  /* ---------- 打开 / 链接 / 同步 ---------- */
  fsDropEl = $("fsDrop");
  window.addEventListener("dragenter", function (e) {
    if (!fsHasFiles(e)) return;
    e.preventDefault();
    fsDropN++;
    fsDropEl.classList.add("on");
  });
  window.addEventListener("dragover", function (e) {
    if (!fsHasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });
  window.addEventListener("dragleave", function (e) {
    if (!fsHasFiles(e)) return;
    fsDropN = Math.max(0, fsDropN - 1);
    if (!fsDropN) fsDropEl.classList.remove("on");
  });
  window.addEventListener("drop", function (e) {
    if (!fsHasFiles(e)) return;
    e.preventDefault();
    fsDropN = 0;
    fsDropEl.classList.remove("on");
    const items = Array.from(e.dataTransfer.items || []).filter(function (i) {
      return i.kind === "file";
    });
    const files = Array.from(e.dataTransfer.files || []);
    const hp = items.map(function (i) {
      return typeof i.getAsFileSystemHandle === "function" ? i.getAsFileSystemHandle() : null;
    });
    fsHandleDrop(hp, files);
  });
  /* PWA：系统里双击 .md 用本应用打开（manifest file_handlers） */
  if (window.launchQueue && window.launchQueue.setConsumer) {
    window.launchQueue.setConsumer(function (lp) {
      if (lp && lp.files && lp.files.length) fsOpenHandle(lp.files[0]);
    });
  }
  fsBtn.addEventListener("click", function () {
    fsToggle();
  });
  $("fsBd").addEventListener("click", function () {
    fsToggle(false);
  });
  $("fsNew").addEventListener("click", fsNew);
  $("fsNewDir").addEventListener("click", fsNewFolder);
  $("fsOpen").addEventListener("click", fsOpenFile);
  $("fsLink").addEventListener("click", fsLinkDir);
  $("fsUnlink").addEventListener("click", function (e) {
    e.stopPropagation();
    fsUnlink();
  });
  fsDirEl.addEventListener("click", function () {
    FS.sel = "";
    fsRender();
  });
  $("fsRefresh").addEventListener("click", async function () {
    if (!FS.dir || FS.need) {
      toast("尚未链接目录");
      return;
    }
    await fsRefresh(true);
    fsRender();
    toast("已刷新", "su");
  });
  wxEditor.addEventListener("input", fsMark);
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      if (FS.cur) {
        if (FS.cur.ro) {
          toast("该文件为只读，无法保存", "er");
          return;
        }
        FS.cur.hold = false;
        FS.dirty = true;
        fsFlush().then(function () {
          if (!FS.dirty) toast("已保存", "su");
        });
      } else if (FS.dir && !FS.need) {
        if (!wxEditor.value.trim()) {
          toast("内容为空");
          return;
        }
        fsStartNew("file", wxEditor.value);
      } else if (!saveBtn.disabled) saveBtn.click();
    }
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) fsFlush();
  });
  window.addEventListener("pagehide", fsFlush);
  window.addEventListener("beforeunload", function (e) {
    if (FS.dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  window.addEventListener("focus", fsSync);
  fsApply(!fsNarrow() && storeGet(FS_OPEN_K) === "1");
  fsRender();
  if (window.showDirectoryPicker) {
    (async function () {
      const h = await fsKvGet("dir");
      if (!h) return;
      FS.dir = h;
      if (await fsPerm(h, false)) {
        await fsScanTree();
        await fsRestoreLast();
        fsObserve();
      } else FS.need = true;
      fsRender();
    })();
  }

  /* ===== 右侧面板：公众号预览 / 翻译 / 知识卡片，同一时间只开一个 ===== */
}
