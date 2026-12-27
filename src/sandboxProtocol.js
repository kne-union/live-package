export const SANDBOX_CHANNEL = 'live-component-sandbox';

export const SANDBOX_MESSAGE_TYPES = {
  READY: 'ready',
  BOOT: 'boot',
  RENDER: 'render',
  RENDERED: 'rendered',
  HEIGHT: 'height',
  ERROR: 'error',
  LOCATE: 'locate'
};

export const DEFAULT_CSP = {
  'default-src': "'none'",
  // unsafe-eval 供 SWC 编译后的 new Function 使用；wasm-unsafe-eval 供 SWC wasm 使用
  'script-src': "'unsafe-eval' 'wasm-unsafe-eval'",
  'style-src': "'unsafe-inline'",
  // 包内资源会被改写成 data: URL；外链图片需经 allowedImageOrigins 显式放行
  'img-src': 'data: blob:',
  'font-src': 'data:',
  'connect-src': "'none'",
  'frame-src': "'none'",
  'object-src': "'none'",
  'base-uri': "'none'",
  'form-action': "'none'"
};

const escapeHtmlAttr = value =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** CSS 中把 < 转为十六进制转义，防止 </style> 提前闭合注入脚本 */
const escapeStyleText = value => String(value ?? '').replace(/</g, '\\3c ');

const safeOriginText = value => String(value || '').replace(/[;'"\r\n\s]/g, '');

const normalizeImageOrigin = value => {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) ? url.origin : '';
  } catch {
    return '';
  }
};

/** 生成 CSP nonce，仅依赖标准全局，不引入 Node 专有模块 */
export const createSandboxNonce = () => {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let nonce = '';
  for (let i = 0; i < bytes.length; i += 1) {
    nonce += bytes[i].toString(16).padStart(2, '0');
  }
  return nonce;
};

export const resolveSandboxScriptUrl = ({ origin = '', runtimeUrl = '/live-component-sandbox.js' } = {}) => {
  const url = String(runtimeUrl || '/live-component-sandbox.js');
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const safeOrigin = safeOriginText(origin).replace(/\/$/, '');
  return `${safeOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
};

/** 生成沙箱文档 CSP：仅放行精确运行时脚本与随机 nonce，外链图片按白名单放行 */
export const resolveSandboxCsp = ({ origin = '', runtimeUrl, allowedImageOrigins = [], nonce = '', csp = {} } = {}) => {
  const directives = Object.assign({}, DEFAULT_CSP);
  const scriptUrl = resolveSandboxScriptUrl({ origin, runtimeUrl });
  const cleanNonce = safeOriginText(nonce).replace(/[^A-Za-z0-9+/=_-]/g, '');
  const scriptSources = [directives['script-src']];
  if (cleanNonce) {
    scriptSources.push(`'nonce-${cleanNonce}'`);
  }
  // 只放行精确运行时脚本，不放行整个宿主 origin
  scriptSources.push(scriptUrl);
  directives['script-src'] = scriptSources.join(' ');

  const imageOrigins = (Array.isArray(allowedImageOrigins) ? allowedImageOrigins : [allowedImageOrigins]).map(normalizeImageOrigin).filter(Boolean);
  if (imageOrigins.length) {
    directives['img-src'] = `${directives['img-src']} ${Array.from(new Set(imageOrigins)).join(' ')}`;
  }

  const overrides = typeof csp === 'string' ? {} : csp || {};
  Object.keys(overrides).forEach(key => {
    directives[key] = String(overrides[key]);
  });
  const base = Object.keys(directives)
    .map(key => `${key} ${directives[key]}`)
    .join('; ');
  return typeof csp === 'string' && csp.trim() ? `${base}; ${csp.trim()}` : base;
};

/** 生成 iframe srcdoc：仅加载沙箱运行时，业务数据后续通过 postMessage 传入 */
export const buildSandboxDocument = ({ origin = '', runtimeUrl, csp = {}, css = '', instanceId = '', allowedImageOrigins = [], nonce } = {}) => {
  const scriptUrl = resolveSandboxScriptUrl({ origin, runtimeUrl });
  const scriptNonce = nonce || createSandboxNonce();
  const policy = resolveSandboxCsp({ origin, runtimeUrl, allowedImageOrigins, nonce: scriptNonce, csp });
  const rootAttrs = instanceId ? ` data-instance-id="${escapeHtmlAttr(instanceId)}"` : '';
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtmlAttr(policy)}">`,
    css ? `<style>${escapeStyleText(css)}</style>` : '',
    `</head><body><div id="live-sandbox-root"${rootAttrs}></div>`,
    `<script src="${escapeHtmlAttr(scriptUrl)}" nonce="${escapeHtmlAttr(scriptNonce)}"></script>`,
    '</body></html>'
  ].join('');
};

export const createSandboxMessage = (instanceId, type, payload = {}) => ({
  channel: SANDBOX_CHANNEL,
  instanceId,
  type,
  payload
});

/** 校验消息来源窗口与实例 ID；不透明源 iframe 的 event.origin 为 "null"，不能按 origin 校验 */
export const isSandboxMessage = (event, sourceWindow, instanceId) => {
  const data = event?.data;
  if (!data || typeof data !== 'object' || data.channel !== SANDBOX_CHANNEL) {
    return false;
  }
  if (instanceId != null && data.instanceId !== instanceId) {
    return false;
  }
  return sourceWindow != null && event.source === sourceWindow;
};
