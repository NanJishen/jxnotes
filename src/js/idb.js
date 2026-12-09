/**
 * IndexedDB 的 Promise 小封装（无依赖）。顶层只放声明，Node 里可安全导入。
 */
export function idbOpen(name, store, options) {
  return new Promise(function (res, rej) {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = function () {
      r.result.createObjectStore(store, options);
    };
    r.onsuccess = function () {
      res(r.result);
    };
    r.onerror = r.onblocked = function () {
      rej(r.error || new Error("indexedDB blocked"));
    };
  });
}
export function idbReq(req) {
  return new Promise(function (res, rej) {
    req.onsuccess = function () {
      res(req.result);
    };
    req.onerror = function () {
      rej(req.error);
    };
  });
}
export function idbDone(tx) {
  return new Promise(function (res, rej) {
    tx.oncomplete = function () {
      res();
    };
    tx.onerror = tx.onabort = function () {
      rej(tx.error);
    };
  });
}
