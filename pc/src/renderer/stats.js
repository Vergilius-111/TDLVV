/* 成员待办统计的时效性：主进程、渲染进程、单元测试共用一份定义。
   UMD 写法：浏览器里挂到 window.TDLVV_STATS，Node 里可直接 require。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TDLVV_STATS = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 服务端：数值没变时，至少隔这么久才刷新一次 at（避免 rev 无限增长）
  const HEARTBEAT_MS = 60 * 1000;
  // 客户端：即使数值没变，最多隔这么久也补报一次，让 at 保持新鲜
  const REPORT_MS = 30 * 1000;
  // 界面：超过这么久没有新上报，就不再当作实时数字显示
  const STALE_MS = 90 * 1000;

  function isStale(at, now, threshold) {
    const stamp = Number(at) || 0;
    const current = Number(now) || Date.now();
    if (!stamp) return true;
    return current - stamp > (Number(threshold) || STALE_MS);
  }

  function clockText(at) {
    const d = new Date(Number(at) || 0);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /** 任务的指派成员：新数据用 assigneeIds，兼容旧的单值 assigneeId */
  function ownerIdsOf(t) {
    if (!t) return [];
    if (Array.isArray(t.assigneeIds)) return t.assigneeIds.filter(Boolean);
    return t.assigneeId ? [t.assigneeId] : [];
  }

  /** 统计口径：多选指派时每个被指派人都算，没有指派对象才退回创建者 */
  function ownsTask(t, memberId, idsOf) {
    if (!t || !memberId) return false;
    const ids = typeof idsOf === 'function' ? idsOf(t) : ownerIdsOf(t);
    if (ids && ids.length) return ids.includes(memberId);
    return t.creatorId === memberId;
  }

  return { HEARTBEAT_MS, REPORT_MS, STALE_MS, isStale, clockText, ownerIdsOf, ownsTask };
});
