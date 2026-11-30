'use strict';
// 文件目录自动恢复：期望目录/实际目录状态判定
const assert = require('assert');
const path = require('path');
const w = require('../src/filesRootWatch');

function main() {
  const DEFAULT = path.resolve('D:/default/task-files');

  // 1. 期望目录优先级：desiredFilesRoot > filesRoot > state.filesRoot > 默认
  {
    const t = { kind: 'host', desiredFilesRoot: '\\\\server\\share', filesRoot: DEFAULT, state: { filesRoot: 'D:/old' } };
    assert.strictEqual(w.desiredFor(t, DEFAULT), path.resolve('\\\\server\\share'));
    console.log('✓ 期望目录优先用 desiredFilesRoot');
  }
  {
    const t = { kind: 'host', filesRoot: '\\\\server\\share', state: {} };
    assert.strictEqual(w.desiredFor(t, DEFAULT), path.resolve('\\\\server\\share'));
    console.log('✓ 无 desiredFilesRoot 时用 filesRoot（兼容旧数据）');
  }
  {
    const t = { kind: 'host', state: { filesRoot: '\\\\server\\share' } };
    assert.strictEqual(w.desiredFor(t, DEFAULT), path.resolve('\\\\server\\share'));
    console.log('✓ 无 filesRoot 时用 state.filesRoot');
  }
  {
    const t = { kind: 'host', state: {} };
    assert.strictEqual(w.desiredFor(t, DEFAULT), DEFAULT);
    console.log('✓ 都没有时用默认目录');
  }

  // 2. 回退态判定：期望目录 ≠ 实际目录
  {
    const t = { kind: 'host', desiredFilesRoot: '\\\\server\\share', filesRoot: DEFAULT, state: {} };
    assert.strictEqual(w.isFallback(t, DEFAULT), true);
    console.log('✓ 期望与实际不同 → 回退态');
  }
  {
    const t = { kind: 'host', desiredFilesRoot: '\\\\server\\share', filesRoot: '\\\\server\\share', state: {} };
    assert.strictEqual(w.isFallback(t, DEFAULT), false);
    console.log('✓ 期望与实际相同 → 正常态');
  }
  {
    const t = { kind: 'client', desiredFilesRoot: '\\\\server\\share', filesRoot: DEFAULT, state: {} };
    assert.strictEqual(w.isFallback(t, DEFAULT), false);
    console.log('✓ 成员端团队不参与目录恢复');
  }
  {
    const t = { kind: 'local', desiredFilesRoot: '\\\\server\\share', filesRoot: DEFAULT, state: {} };
    assert.strictEqual(w.isFallback(t, DEFAULT), false);
    console.log('✓ 个人任务不参与目录恢复');
  }

  // 3. 错误文案与识别
  {
    const msg = w.unavailableMessage('\\\\server\\share', new Error('UNKNOWN: unknown error'));
    assert.ok(msg.includes('\\\\server\\share'), '文案含期望目录');
    assert.ok(msg.includes('恢复后会自动切回'), '文案告知会自动恢复');
    assert.strictEqual(w.isUnavailableError(msg), true);
    console.log('✓ 不可用提示文案含目录与自动恢复说明，且可被识别');
  }
  {
    const msg = w.recoveredMessage('\\\\server\\share');
    assert.ok(msg.includes('已自动切回'));
    assert.strictEqual(w.isUnavailableError(msg), false, '恢复文案不会被误判为不可用');
    console.log('✓ 恢复提示文案不会被误判');
  }
  {
    assert.strictEqual(w.isUnavailableError('共享服务启动失败：xxx'), false);
    assert.strictEqual(w.isUnavailableError(''), false);
    assert.strictEqual(w.isUnavailableError(null), false);
    console.log('✓ 其他错误不会被误清');
  }

  // 4. 云盘/个人电脑/Windows 盘符等不同路径形式一视同仁
  {
    const roots = ['C:\\Users\\me\\OneDrive\\团队文件', '\\\\NAS\\team\\files', '/Volumes/Cloud/team', 'D:\\我的文件'];
    for (const root of roots) {
      const t = { kind: 'host', desiredFilesRoot: root, filesRoot: DEFAULT, state: {} };
      assert.strictEqual(w.isFallback(t, DEFAULT), true, `应识别为回退态: ${root}`);
      assert.ok(w.unavailableMessage(root, new Error('x')).includes(root));
    }
    console.log('✓ 云盘 / NAS / 个人电脑 / 本地盘符路径均通用');
  }

  console.log('\nfiles-root-watch: 全部通过');
}

main();
