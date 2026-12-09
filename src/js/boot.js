/**
 * 视口高度同步
 * （由单文件版本自动拆分；顶层只放声明，有副作用的语句都在 initBoot() 里，由 main.js 按原顺序调用）
 */

/* iOS Safari 弹出键盘时只缩小 visualViewport、不改变布局视口，100dvh 跟不上，所以仅在 iOS 上用 JS 同步高度 */
function needsViewportSync() {
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function initBoot() {
  if (!needsViewportSync()) return;
  const vv = window.visualViewport;
  function sync() {
    const h = vv ? vv.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-h", h + "px");
    if (vv) window.scrollTo(0, 0);
  }
  sync();
  if (vv) {
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
  }
  window.addEventListener("orientationchange", sync);
}
