'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../src/clipboardFiles');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', 'src', rel), 'utf8');

/* --- 剪贴板路径解析 --- */
const winPath = 'C:\\Users\\SU\\Desktop\\报价.xlsx';
const nameW = Buffer.from(winPath + '\0', 'utf16le');
assert.deepStrictEqual(C.parseFileNameW(nameW), [winPath], 'FileNameW 应解出单个路径');
assert.deepStrictEqual(C.parseFileNameW(Buffer.alloc(0)), []);

const dropPaths = ['C:\\a.txt', 'C:\\b.txt'];
const dropHead = Buffer.alloc(20);
dropHead.writeUInt32LE(1, 16); // fWide = 1
const dropBody = Buffer.from(dropPaths.join('\0') + '\0\0', 'utf16le');
assert.deepStrictEqual(C.parseHDrop(Buffer.concat([dropHead, dropBody])), dropPaths, 'CF_HDROP 应解出多个路径');
assert.deepStrictEqual(C.parseHDrop(Buffer.alloc(10)), []);

assert.deepStrictEqual(C.parseFileUrl('file:///Users/su/Desktop/a%20b.txt'), ['/Users/su/Desktop/a b.txt']);
assert.deepStrictEqual(C.parseFileUrl('https://example.com/a'), []);
assert.deepStrictEqual(C.parsePlainPaths('这是一段普通文字'), [], '普通文字不能误判成文件');
assert.deepStrictEqual(C.parsePlainPaths('C:\\Users\\a.txt'), ['C:\\Users\\a.txt']);

const clipWin = {
  readBuffer: (fmt) => (fmt === 'FileNameW' ? nameW : null),
  readText: () => '普通文字'
};
assert.deepStrictEqual(C.readClipboardPaths(clipWin, 'win32'), [winPath], 'Windows 应优先用 FileNameW');
const clipText = { readBuffer: () => null, readText: () => '随便一句话' };
assert.deepStrictEqual(C.readClipboardPaths(clipText, 'win32'), [], '没有文件时不应返回文本');
const clipMac = {
  readBuffer: (fmt) => (fmt === 'public.file-url' ? Buffer.from('file:///Users/su/a.txt', 'utf8') : null),
  readText: () => ''
};
assert.deepStrictEqual(C.readClipboardPaths(clipMac, 'darwin'), ['/Users/su/a.txt']);

/* --- D: 迷你条按钮在右上角、且只有一处 --- */
const html = read('renderer/index.html');
assert.strictEqual((html.match(/id="btnMiniNow"/g) || []).length, 1, '按钮不能重复');
assert.ok(/<div class="ctrls">[\s\S]*?id="btnMiniNow"[\s\S]*?id="btnAddTeam"/.test(html), '按钮应位于右上角控件区 + 之前');
assert.ok(!/class="addTaskBtn miniNowBtn"/.test(html), '底部输入栏里的旧按钮应已移除');
assert.ok(/<script src="stats.js"><\/script>/.test(html), '应引入统计时效模块');

/* --- E/F: 粘贴与拖入的接线 --- */
const app = read('renderer/app.js');
assert.ok(/el\.newTask\.addEventListener\('paste'/.test(app), '输入框应有粘贴监听');
assert.ok(/document\.addEventListener\('drop'/.test(app), '应有窗口级拖放监听');
assert.ok(/document\.addEventListener\('dragover'/.test(app), '应有窗口级 dragover 拦截');
assert.ok(/function attachPendingFile/.test(app), '粘贴与拖入应共用同一入口');
assert.ok(/readClipboardFiles/.test(app), '应调用主进程剪贴板接口');
assert.ok(read('preload.js').includes('readClipboardFiles'), 'preload 应暴露该接口');
const main = read('main.js');
assert.ok(main.includes("clipboard:readFilePaths"), '主进程应注册剪贴板读取 IPC');
assert.ok(main.includes("will-navigate"), '应阻止拖入文件触发 file:// 导航');
assert.ok(read('renderer/style.css').includes('.addBar.dropActive'), '应有拖入落点提示样式');

console.log('quick-attach.test.js OK');
