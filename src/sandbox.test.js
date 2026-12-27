import { SANDBOX_CHANNEL, SANDBOX_MESSAGE_TYPES, createSandboxMessage, isSandboxMessage, buildSandboxDocument, resolveSandboxCsp, resolveSandboxScriptUrl } from './sandboxProtocol';
import { ensureFormInfoFormWrapper } from './formWrapper';
import { packLiveZip, unpackLiveZip } from './zip';
import { LIVE_MAX_UNPACKED_BYTES, LIVE_MAX_ZIP_ENTRIES } from './constants';

describe('sandbox protocol', () => {
  test('creates and validates messages by channel, source and instance', () => {
    const source = { id: 'iframe' };
    const message = createSandboxMessage('inst-1', SANDBOX_MESSAGE_TYPES.RENDERED, { height: 120 });
    expect(message).toEqual({
      channel: SANDBOX_CHANNEL,
      instanceId: 'inst-1',
      type: 'rendered',
      payload: { height: 120 }
    });
    expect(isSandboxMessage({ data: message, source }, source, 'inst-1')).toBe(true);
    expect(isSandboxMessage({ data: message, source }, source, 'inst-2')).toBe(false);
    expect(isSandboxMessage({ data: message, source }, { id: 'other' }, 'inst-1')).toBe(false);
    expect(isSandboxMessage({ data: { ...message, channel: 'other' }, source }, source, 'inst-1')).toBe(false);
    expect(isSandboxMessage({ data: message })).toBe(false);
    expect(isSandboxMessage({ data: message, source }, undefined, 'inst-1')).toBe(false);
  });

  test('builds strict CSP with nonce, exact script url and image whitelist', () => {
    const csp = resolveSandboxCsp({
      origin: 'http://localhost:3000',
      runtimeUrl: '/live-component-sandbox.js',
      nonce: 'abc123',
      allowedImageOrigins: ['https://cdn.example.com/images/a.png', 'not-a-url', 'file:///etc/passwd'],
      csp: { 'img-src': "'none'" }
    });
    expect(csp).toContain("script-src 'unsafe-eval' 'wasm-unsafe-eval' 'nonce-abc123' http://localhost:3000/live-component-sandbox.js");
    expect(csp).not.toContain("script-src 'unsafe-inline'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("img-src 'none'");

    const withWhitelist = resolveSandboxCsp({
      origin: 'http://localhost:3000',
      allowedImageOrigins: ['https://cdn.example.com/images/a.png', 'not-a-url', 'file:///etc/passwd']
    });
    expect(withWhitelist).toContain('img-src data: blob: https://cdn.example.com');
    expect(withWhitelist).not.toContain('file:');
  });

  test('resolves runtime script url for relative and absolute paths', () => {
    expect(resolveSandboxScriptUrl({ origin: 'http://localhost:3000' })).toBe('http://localhost:3000/live-component-sandbox.js');
    expect(resolveSandboxScriptUrl({ origin: 'http://localhost:3000', runtimeUrl: 'sandbox.js' })).toBe('http://localhost:3000/sandbox.js');
    expect(resolveSandboxScriptUrl({ runtimeUrl: 'https://cdn.example.com/sandbox.js' })).toBe('https://cdn.example.com/sandbox.js');
  });

  test('builds srcdoc with escaped CSP, nonce and injected css', () => {
    const doc = buildSandboxDocument({
      origin: 'http://localhost:3000',
      runtimeUrl: '/sandbox.js',
      csp: { 'img-src': 'data:' },
      css: '.a{color:red}',
      nonce: 'fixednonce'
    });
    expect(doc).toContain('<meta http-equiv="Content-Security-Policy" content="');
    expect(doc).toContain('<style>.a{color:red}</style>');
    expect(doc).toContain("'nonce-fixednonce'");
    const escaped = buildSandboxDocument({ origin: 'http://localhost:3000', csp: 'img-src "evil"' });
    expect(escaped).toContain('&quot;evil&quot;');
    expect(doc).toContain('<script src="http://localhost:3000/sandbox.js" nonce="fixednonce"></script>');
    expect(doc).toContain('<div id="live-sandbox-root"></div>');

    const injected = buildSandboxDocument({
      origin: 'http://localhost:3000',
      css: '</style><script>window.parent.postMessage({},"*")</script>'
    });
    expect(injected).not.toContain('</style><script>');
    expect(injected).toContain('\\3c /style>');
  });
});

describe('sandbox hardening', () => {
  test('wraps FormInfo content only when needed', () => {
    expect(ensureFormInfoFormWrapper('<FormInfo.Form data={{}}><div /></FormInfo.Form>', {}).lineOffset).toBe(0);
    const wrapped = ensureFormInfoFormWrapper('<div>hi</div>', { FormInfo: 'components-core:FormInfo' });
    expect(wrapped.content).toContain('<FormInfo.Form data={{}}>');
    expect(wrapped.lineOffset).toBe(1);
  });

  test('rejects zip with too many entries', async () => {
    const files = {};
    for (let i = 0; i < LIVE_MAX_ZIP_ENTRIES + 1; i += 1) {
      files[`f${i}.txt`] = 'x';
    }
    await expect(unpackLiveZip(packLiveZip(files))).rejects.toThrow('ZIP 文件数量超过上限');
  });

  test('rejects zip whose declared unpacked size exceeds limit', async () => {
    const bytes = packLiveZip({ 'a.txt': 'hello' });
    // 中央目录首条记录的未压缩尺寸位于偏移 +24
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= 0; i -= 1) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    view.setUint32(view.getUint32(eocd + 16, true) + 24, LIVE_MAX_UNPACKED_BYTES + 1, true);
    await expect(unpackLiveZip(bytes)).rejects.toThrow('ZIP 解压总大小超过上限');
  });

  test('rejects zip whose central directory understates actual unpacked size', async () => {
    // 每条实际 120KB，中央目录谎报 1 字节；100 条共 12MB，超过 10MB 上限
    const files = {};
    const chunk = 'A'.repeat(120 * 1024);
    for (let i = 0; i < 100; i += 1) {
      files[`f${i}.txt`] = chunk;
    }
    const bytes = packLiveZip(files);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= 0; i -= 1) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    let cursor = view.getUint32(eocd + 16, true);
    for (let i = 0; i < 100; i += 1) {
      view.setUint32(cursor + 24, 1, true);
      cursor += 46 + view.getUint16(cursor + 28, true) + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
    }
    await expect(unpackLiveZip(bytes)).rejects.toThrow('ZIP 解压总大小超过上限');
  });
});
