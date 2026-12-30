/** RFC 1.0.0 §3.3：相对包根、/ 分隔、无绝对路径、无空段/./.. 段、无反斜杠 */
export const normalizePackagePath = value => {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) {
    return null;
  }
  return value.split('/').some(segment => segment === '' || segment === '.' || segment === '..') ? null : value;
};

export const dirname = path => {
  const normalized = normalizePackagePath(path);
  if (!normalized) {
    return '';
  }
  const index = normalized.lastIndexOf('/');
  return index === -1 ? '' : normalized.slice(0, index);
};

export const resolveRelativePath = (fromFile, relativePath) => {
  const raw = String(relativePath || '').replace(/\\/g, '/');
  if (!raw || raw.startsWith('/') || raw.includes('://') || raw.startsWith('~') || raw.includes('node_modules')) {
    return null;
  }
  const base = dirname(fromFile);
  const parts = `${base ? `${base}/` : ''}${raw}`.split('/');
  const stack = [];
  for (const part of parts) {
    if (!part || part === '.') {
      continue;
    }
    if (part === '..') {
      if (!stack.length) {
        return null;
      }
      stack.pop();
      continue;
    }
    stack.push(part);
  }
  return stack.join('/');
};

/** 样式文件之间的相对引用路径 */
export const relativeImport = (fromFile, target) => {
  const from = fromFile.split('/').slice(0, -1);
  const to = target.split('/');
  while (from.length && to.length > 1 && from[0] === to[0]) {
    from.shift();
    to.shift();
  }
  return `${from.length ? '../'.repeat(from.length) : './'}${to.join('/')}`;
};

export const withStyleExtension = path => {
  if (/\.(css|scss)$/.test(path)) {
    return path;
  }
  return `${path}.scss`;
};
