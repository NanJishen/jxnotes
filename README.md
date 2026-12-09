# 极限笔记（jxnotes）

Markdown 笔记：公众号排版、知识卡片、二维码卡片、数据图表、配置生成、翻译；
左侧文件栏可链接本地目录（含子文件夹），实时保存 `.md`。

产物是**单个 `index.html`**（JS / CSS 全部内联），另附 PWA 所需的 `manifest.webmanifest`、`sw.js`、`icons/`。

## 命令

```bash
npm install
npm run dev       # 开发（Vite 热更新）
npm run build     # 构建 → dist/index.html + manifest + sw.js + icons/
npm run lint      # ESLint（no-var / prefer-const / no-undef）
npm test          # Vitest
```

## 目录

```
index.html            页面骨架（标记 + 主题防闪烁脚本）
src/
  main.js             入口：按固定顺序调用各模块的 initXxx()
  pwa.js              注册 Service Worker
  css/                样式（按板块拆分，index.css 按原顺序 @import；filebar.css 用原生嵌套）
  vendor/converter.js 公众号转换器（Markdown → 内联样式 HTML，纯函数）
  js/
    core.js           存储、全局状态、DOM 引用
    common.js         提示 / 下载 / 状态栏等通用工具
    editor.js         公众号 Markdown 编辑器（唯一编辑器）
    themes.js         主题 / 版式 / 配色
    images.js         插入图片（IndexedDB 存 Blob、createImageBitmap 压缩）
    idb.js            IndexedDB 的 Promise 小封装
    xthread.js        X 推文模式
    io.js             导出 / 导入
    screenshot.js     导出图片（modern-screenshot）
    filebar.js        左侧文件栏：目录树、实时保存、右键菜单（popover）、拖拽打开、冲突处理
    panels.js         右侧面板切换
    cfg.js / chart.js / kcard.js / qrenc.js / qrcard.js / translate.js
    ui.js             顶栏菜单、快捷短语（可增删改，存 localStorage）、预览类型
    linenum.js        编辑区行号
    init.js           其余初始化
    boot.js           视口高度同步（仅 iOS）
public/               原样复制到产物根目录：manifest.webmanifest、sw.js、icons/
tests/                Vitest
```

## 模块约定（重要）

1. **模块顶层只放声明**（函数、常量、对象字面量、`let x;` 占位）。
   任何有副作用的语句（读 DOM、`addEventListener`、读写存储、调用函数）都放进该模块的 `initXxx()`。
2. `src/main.js` 按固定顺序调用各 `initXxx()`，顺序与拆分前的单文件脚本一致，**不要随意调整**。
3. 被别的模块赋值的状态，只能由「声明它的模块」赋值（ES 模块的导入绑定是只读的）；
   需要跨模块修改时，导出一个 setter 函数。
4. `tests/modules.test.js` 会在没有 DOM 的 Node 里逐个导入 `src/js/*.js`，违反第 1 条会直接报错。
5. `src/vendor/` 不参与 lint。

## 部署 PWA

- 必须通过 **https 或 localhost** 访问（Service Worker、文件系统访问都要求安全上下文）。
- 把 `index.html`、`manifest.webmanifest`、`sw.js`、`icons/` 放在**同一目录**（例如服务器的 `jxnotes/`），访问 `https://域名/jxnotes/`。
- 如果把 `index.html` 改名，需同步修改 `manifest.webmanifest` 里的 `id` / `start_url` / `file_handlers[].action`，
  以及 `sw.js` 里的回退页（`./`）。
- 访问地址请固定为目录形式（`/jxnotes/`）；service worker 按完整网址缓存，`/jxnotes/` 与 `/jxnotes/index.html` 会各存一份。
- `sw.js` 对页面使用「网络优先」：有网总能拿到最新版，断网回退到缓存。改了缓存策略时，把 `VERSION` 加一。
- 安装为应用后，系统里右键 `.md` →「打开方式」可选「极限笔记」（`file_handlers`，桌面 Chrome / Edge）。

## 浏览器支持

只面向**最新版 Chrome / Edge**（构建目标 `esnext`，不做语法降级和前缀补全）。用到的较新特性：

| 能力 | 用在哪 |
| --- | --- |
| `<dialog>` + `closedby` + `command="close"` | 所有弹窗（Esc、点遮罩、焦点管理由浏览器处理） |
| Popover API | 文件栏右键菜单、toast 容器（进入顶层，不再靠 z-index） |
| Sanitizer API（`setHTML`） | 预览区渲染，保留内联样式、剔除脚本 / 事件属性 |
| File System Access API / `FileSystemObserver` | 链接本地目录、实时保存与监听 |
| `createImageBitmap` / `OffscreenCanvas` / `Uint8Array.toBase64` | 图片压缩与复制到公众号 |
| `Translator`（可选） | 设置 API 里可开启「浏览器内置翻译」，默认关闭 |
| `color-scheme`、`dvh`、`prefers-reduced-motion` | 深色主题原生控件、移动端高度、减少动画 |

字体使用系统字体栈，不依赖任何外部站点。

## 许可证

[MIT](./LICENSE)
