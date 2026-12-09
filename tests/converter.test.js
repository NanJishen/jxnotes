import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 转换器是挂在 window 上的 IIFE，这里给它一个假的 window 加载
const win = {};
new Function('window', readFileSync(new URL('../src/vendor/converter.js', import.meta.url), 'utf8'))(win);
const { convert } = win.WeChatConverter;

describe('Markdown → 公众号 HTML', () => {
  it('标题、加粗、列表会被转换，并全部使用内联样式', () => {
    const { html } = convert('# 标题\n\n**粗体** 与 *斜体*\n\n- 一\n- 二\n');
    expect(html).toContain('<h1');
    expect(html).toContain('标题');
    expect(html).toMatch(/font-weight:\s*(700|bold)/);
    expect(html).not.toContain('<style');
    expect(html).not.toContain('class=');
  });

  it('外部链接会变成脚注并计数', () => {
    const { footnotesCount } = convert('[甲](https://a.com) 和 [乙](https://b.com)，重复 [甲](https://a.com)');
    expect(footnotesCount).toBe(2);
  });

  it('原始 HTML 会被转义，不会产生可执行内容', () => {
    const { html } = convert('<img src=x onerror="alert(1)"> <script>alert(1)</script>');
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/<img[^>]*onerror/i);
  });

  it('同一输入输出稳定（纯函数）', () => {
    const md = '## 小标题\n\n> 引用\n\n```js\nconst a = 1;\n```\n';
    expect(convert(md).html).toBe(convert(md).html);
  });

  it('可以切换主题', () => {
    const ids = Object.keys(win.WeChatThemes);
    expect(ids.length).toBeGreaterThan(1);
    const a = convert('# t', { themeId: ids[0] }).html;
    const b = convert('# t', { themeId: ids[3] }).html;
    expect(a).not.toBe(b);
  });

  it('空输入不会抛错', () => {
    expect(() => convert('')).not.toThrow();
  });
});
