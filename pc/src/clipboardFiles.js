'use strict';
/* 读取「从桌面/资源管理器复制的文件」在系统剪贴板里的路径。
   Electron 渲染层的 clipboardData.files 在 Windows 上不总能拿到文件对象，
   因此由主进程直接读系统剪贴板格式兜底：
   - Windows: FileNameW（UTF-16LE、单个路径）或 CF_HDROP（多文件）
   - macOS:   public.file-url（file:// URL）
   - 兜底:    纯文本形式的绝对路径
   纯函数，方便单元测试；不读文件内容，也不做 IO。 */

function parseFileNameW(buf) {
  if (!buf || !buf.length) return [];
  return Buffer.from(buf)
    .toString('utf16le')
    .split('\0')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** CF_HDROP：20 字节 DROPFILES 头，之后是双 \0 结尾的路径列表 */
function parseHDrop(buf) {
  if (!buf || buf.length <= 20) return [];
  const b = Buffer.from(buf);
  const wide = b.readUInt32LE(16) === 1;
  const body = b.slice(20);
  const text = wide ? body.toString('utf16le') : body.toString('latin1');
  return text.split('\0').map((s) => s.trim()).filter(Boolean);
}

function parseFileUrl(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return [];
  const out = [];
  raw.split(/\r?\n/).forEach((line) => {
    const s = line.trim();
    if (!/^file:\/\//i.test(s)) return;
    try {
      const p = decodeURIComponent(new URL(s).pathname);
      if (p) out.push(p);
    } catch (e) { /* 忽略坏掉的 URL */ }
  });
  return out;
}

function parsePlainPaths(text) {
  const s = String(text == null ? '' : text).trim();
  if (!s) return [];
  // 只接受看起来像绝对路径的文本，普通一句话不能误判成文件
  if (/^[A-Za-z]:[\\/]/.test(s) || /^\/(Users|home|Volumes)\//.test(s)) return [s];
  return [];
}

function readClipboardPaths(clipboard, platform) {
  if (!clipboard || typeof clipboard.readBuffer !== 'function') return [];
  const read = (fmt) => {
    try { return clipboard.readBuffer(fmt); } catch (e) { return null; }
  };
  const text = () => {
    try { return clipboard.readText(); } catch (e) { return ''; }
  };
  if (platform === 'win32') {
    const one = parseFileNameW(read('FileNameW'));
    if (one.length) return one;
    const many = parseHDrop(read('CF_HDROP'));
    if (many.length) return many;
    return parsePlainPaths(text());
  }
  if (platform === 'darwin') {
    const b = read('public.file-url');
    const urls = b && b.length ? Buffer.from(b).toString('utf8') : '';
    const paths = parseFileUrl(urls);
    if (paths.length) return paths;
    return parsePlainPaths(text());
  }
  return parsePlainPaths(text());
}

module.exports = {
  parseFileNameW,
  parseHDrop,
  parseFileUrl,
  parsePlainPaths,
  readClipboardPaths
};
