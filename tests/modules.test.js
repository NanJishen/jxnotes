import { describe, expect, it } from 'vitest';

// 约定：模块顶层只放声明，副作用都在 initXxx() 里。
// 这个测试守住这条约定——任何一个模块在没有 DOM 的 Node 里导入就报错，说明有人在顶层偷偷访问了浏览器全局。
// 用 import.meta.glob 枚举模块（Vite 能静态分析，不会再出现动态导入的警告）。
const modules = import.meta.glob('../src/js/*.js');

describe('模块可在无 DOM 环境安全导入', () => {
  for (const [path, load] of Object.entries(modules)) {
    it(path.split('/').pop(), async () => {
      const mod = await load();
      const inits = Object.keys(mod).filter((k) => /^init[A-Z]/.test(k));
      for (const k of inits) expect(typeof mod[k]).toBe('function');
    });
  }

  it('确实找到了模块文件（防止 glob 写错后测试空跑）', () => {
    expect(Object.keys(modules).length).toBeGreaterThanOrEqual(15);
  });
});
