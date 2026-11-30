'use strict';
const assert = require('assert');
const S = require('../src/renderer/stats');
const store = require('../src/store');

function makeState(members) {
  return {
    kind: 'team', rev: 0, boardId: 'b', boardName: 'T', inviteCode: '',
    tasks: [], members: members || [{ id: 'm1', name: 'A', role: 'member' }],
    leftMembers: [], notices: [], templates: []
  };
}

/* --- A: 统计时效性 --- */
const now = 1796000000000;
assert.strictEqual(S.isStale(now - 1000, now, S.STALE_MS), false, '刚上报不应算过期');
assert.strictEqual(S.isStale(now - S.STALE_MS - 1, now), true, '超过阈值应算过期');
assert.strictEqual(S.isStale(0, now), true, '没有 at 的旧数据应算过期');
assert.strictEqual(S.clockText(now).length, 5, 'clockText 应返回 hh:mm');
assert.ok(S.REPORT_MS < S.HEARTBEAT_MS, '补报间隔应小于服务端心跳间隔');
assert.ok(S.HEARTBEAT_MS < S.STALE_MS, '过期阈值应大于心跳间隔');

/* --- A: setMemberStats 低频心跳 --- */
const st = makeState();
assert.strictEqual(store.apply(st, { type: 'setMemberStats', total: 3, open: 2 }, 'm1'), true);
assert.strictEqual(st.members[0].stats.total, 3);
const rev1 = st.rev;
const at1 = st.members[0].stats.at;
assert.strictEqual(store.apply(st, { type: 'setMemberStats', total: 3, open: 2 }, 'm1'), false, '同值且间隔内应忽略');
assert.strictEqual(st.rev, rev1, '不应无谓递增 rev');
st.members[0].stats.at = Date.now() - S.HEARTBEAT_MS - 1;
assert.strictEqual(store.apply(st, { type: 'setMemberStats', total: 3, open: 2 }, 'm1'), true, '超过心跳间隔应刷新 at');
assert.ok(st.members[0].stats.at > at1 - S.HEARTBEAT_MS, 'at 应被刷新');
assert.strictEqual(st.members[0].stats.open, 2, '数值不应被改动');
assert.strictEqual(store.apply(st, { type: 'setMemberStats', total: 4, open: 1 }, 'm1'), true, '数值变化应立即生效');
assert.strictEqual(st.members[0].stats.open, 1);

/* --- B: 多选指派统计口径 --- */
const multi = { assigneeIds: ['a', 'b', 'c'], assigneeId: 'a', creatorId: 'x' };
assert.strictEqual(S.ownsTask(multi, 'a'), true);
assert.strictEqual(S.ownsTask(multi, 'b'), true, '第 2 个被指派人也应计入');
assert.strictEqual(S.ownsTask(multi, 'c'), true, '第 3 个被指派人也应计入');
assert.strictEqual(S.ownsTask(multi, 'x'), false, '有指派时创建者不重复计入');
assert.strictEqual(S.ownsTask({ assigneeId: 'a', creatorId: 'x' }, 'a'), true, '旧单值数据应兼容');
assert.strictEqual(S.ownsTask({ assigneeIds: [], creatorId: 'x' }, 'x'), true, '无指派时退回创建者');
assert.deepStrictEqual(S.ownerIdsOf(multi), store.assigneeIdsOf(multi), '两端数组口径应一致');

/* --- C: 成员合并 / 复活时迁移 stats --- */
const st2 = makeState([
  { id: 'old', name: 'A', clientId: 'c1', stats: { total: 5, open: 3, at: 200 } },
  { id: 'keep', name: 'A', clientId: 'c1', stats: { total: 1, open: 1, at: 100 } }
]);
store.remapMemberRefs(st2, 'old', 'keep');
assert.strictEqual(st2.members[1].stats.open, 3, '应保留 at 较新的一份 stats');
const st2b = makeState([
  { id: 'old', name: 'A', stats: { total: 5, open: 3, at: 100 } },
  { id: 'keep', name: 'A', stats: { total: 1, open: 1, at: 200 } }
]);
store.remapMemberRefs(st2b, 'old', 'keep');
assert.strictEqual(st2b.members[1].stats.open, 1, '保留成员更新时不该被旧值覆盖');
const st2c = makeState([
  { id: 'old', name: 'A', stats: { total: 5, open: 3, at: 200 } },
  { id: 'keep', name: 'A' }
]);
store.remapMemberRefs(st2c, 'old', 'keep');
assert.strictEqual(st2c.members[1].stats.open, 3, '保留成员没有 stats 时应补上');

const st3 = makeState([]);
st3.leftMembers = [{ id: 'left', name: 'B', stats: { total: 2, open: 2, at: 300 } }];
const revived = store.reviveMember(st3, { id: 'left', name: 'B' });
assert.strictEqual(revived.stats.open, 2, '复活时应带回退出记录里的 stats');

console.log('member-stats.test.js OK');
