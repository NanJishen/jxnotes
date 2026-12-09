import { describe, expect, it } from 'vitest';
import { fsIn, fsMkNode, fsParentKey, fsSafeName, fsSig, fsUnique } from '../src/js/filebar.js';

describe('文件栏：路径与命名工具', () => {
  it('fsSafeName 去掉非法字符、前导点和首尾空白', () => {
    expect(fsSafeName('  a/b:c*?.md ', 'x')).toBe('abc.md');
    expect(fsSafeName('..隐藏', 'x')).toBe('隐藏');
    expect(fsSafeName('///', '未命名')).toBe('未命名');
    expect(fsSafeName(null, 'd')).toBe('d');
  });

  it('fsParentKey / fsIn 处理多级路径', () => {
    expect(fsParentKey('a/b/c.md')).toBe('a/b');
    expect(fsParentKey('c.md')).toBe('');
    expect(fsIn('a/b/c.md', 'a/b')).toBe(true);
    expect(fsIn('a/bc/c.md', 'a/b')).toBe(false); // 前缀相同但不是子路径
    expect(fsIn('a/b', 'a/b')).toBe(true);
  });

  it('fsUnique 遇到同名（忽略大小写，含文件夹）自动加序号', () => {
    const node = fsMkNode('root', null, []);
    node.files = [{ name: '未命名.md' }, { name: '未命名 2.md' }];
    node.dirs = [{ name: 'Notes' }];
    expect(fsUnique(node, '未命名', '.md')).toBe('未命名 3.md');
    expect(fsUnique(node, '新文件', '.md')).toBe('新文件.md');
    expect(fsUnique(node, 'notes', '')).toBe('notes 2');
  });

  it('fsSig 在目录结构变化时才改变（用于避免无意义重绘）', () => {
    const root = fsMkNode('r', null, []);
    root.files = [{ name: 'a.md' }];
    const s1 = fsSig(root);
    expect(fsSig(root)).toBe(s1);
    root.files.push({ name: 'b.md' });
    expect(fsSig(root)).not.toBe(s1);
  });
});
