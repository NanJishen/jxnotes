/**
 * 导出图片：基于 modern-screenshot（SVG foreignObject 渲染，由浏览器自己排版，
 * 比 html2canvas 重新实现一遍 CSS 更准确，也不再依赖外部 CDN，离线可用）。
 */

/** 预加载（多文件开发模式下会拆成独立 chunk，单文件构建里等于无操作） */
export function warmScreenshot() {
  import('modern-screenshot').catch(() => {});
}

/**
 * 把 DOM 节点渲染成 canvas。
 * @param {HTMLElement} el
 * @param {{scale?:number, backgroundColor?:string|null, width?:number, height?:number, ignoreIds?:string[]}} opts
 */
export async function renderToCanvas(el, opts = {}) {
  const { domToCanvas } = await import('modern-screenshot');
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch (e) {}
  }
  const { scale = 1, backgroundColor = null, width, height, ignoreIds = [] } = opts;
  /* textarea 的内容是 value 而不是子节点，克隆后会丢失：先给原节点打上序号，克隆时按序号补回文字 */
  const live = Array.from(el.querySelectorAll('textarea'));
  live.forEach((ta, i) => ta.setAttribute('data-shot-i', String(i)));
  try {
    return await domToCanvas(el, {
      scale,
      backgroundColor,
      width,
      height,
      timeout: 20000,
      filter: (node) => !(node.id && ignoreIds.includes(node.id)),
      onCloneEachNode: (node) => {
        if (node.tagName !== 'TEXTAREA') return;
        const src = live[Number(node.getAttribute('data-shot-i'))];
        if (src) node.textContent = src.value;
        node.removeAttribute('data-shot-i');
      },
    });
  } finally {
    live.forEach((ta) => ta.removeAttribute('data-shot-i'));
  }
}
