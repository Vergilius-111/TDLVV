'use strict';
// 团队文件目录的「期望目录 / 实际目录」状态判定（纯逻辑，便于测试）。
// 期望目录 desired：用户配置的那一个（服务器共享、云盘、个人电脑目录均可）。
// 实际目录 actual：当前真正在用的那一个；期望目录不可用时回退到默认目录。
// 后台探测到期望目录恢复后，创建者切回期望目录并把回退期间的文件迁移过去。
const path = require('path');

function abs(p) {
  try { return p ? path.resolve(String(p)) : ''; } catch (e) { return ''; }
}

/** 启动时给团队定下期望目录：已有期望 > 已有实际 > 团队状态里记录的 > 默认目录 */
function desiredFor(t, defaultRoot) {
  const d = abs(t && t.desiredFilesRoot)
    || abs(t && t.filesRoot)
    || abs(t && t.state && t.state.filesRoot)
    || abs(defaultRoot);
  return d;
}

/** 团队是否处于「回退态」：期望目录和实际目录不是同一个 */
function isFallback(t, defaultRoot) {
  if (!t || t.kind !== 'host') return false;
  const desired = desiredFor(t, defaultRoot);
  const actual = abs(t.filesRoot) || abs(defaultRoot);
  return !!desired && !!actual && desired !== actual;
}

/** 生成「目录不可用」的提示文案（含期望目录，方便用户判断是哪一块盘） */
function unavailableMessage(desired, err) {
  const detail = err && err.message ? err.message : String(err || '未知错误');
  return `团队文件目录「${desired || '默认目录'}」暂时不可用，已改用默认目录；恢复后会自动切回。原因：${detail}`;
}

/** 生成「目录已恢复」的提示文案 */
function recoveredMessage(desired) {
  return `团队文件目录已恢复，已自动切回「${desired}」。`;
}

/** 判断一个错误文案是否为本模块产生的「目录不可用」类错误 */
function isUnavailableError(msg) {
  return typeof msg === 'string' && msg.indexOf('团队文件目录「') === 0 && msg.indexOf('暂时不可用') >= 0;
}

module.exports = {
  abs, desiredFor, isFallback, unavailableMessage, recoveredMessage, isUnavailableError
};
