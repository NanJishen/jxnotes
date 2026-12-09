/** 注册 Service Worker（仅 http(s) 下；file:// 打开时跳过） */
export function initPwa() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
