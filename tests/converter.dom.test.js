// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const win = {};
new Function('window', readFileSync(resolve(process.cwd(), 'src/vendor/converter.js'), 'utf8'))(win);
const { convert, validateSpec } = win.WeChatConverter;

function render(md) {
  const box = document.createElement('div');
  box.innerHTML = convert(md).html;
  return box;
}

describe('微信规范校验', () => {
  it('普通文章通过校验', () => {
    const r = validateSpec(render('# 标题\n\n正文 **加粗**\n\n- 一\n- 二\n'));
    expect(r.isValid).toBe(true);
  });

  it('手写 <pre> / !important 会被指出', () => {
    const box = document.createElement('div');
    box.innerHTML = '<pre style="color:#333 !important">x</pre>';
    const r = validateSpec(box);
    expect(r.isValid).toBe(false);
    expect(r.violations.map((v) => v.rule).join(',')).toMatch(/pre/);
  });

  it('空节点视为通过', () => {
    expect(validateSpec(null).isValid).toBe(true);
  });
});
