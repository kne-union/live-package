import { normalizePackagePath } from './path';
import { compileComponentStyles } from './styles';
import { createPreviewMarker, registerPreviewErrorHandler } from './errorContainment';

describe('live-package security', () => {
  test('normalizePackagePath follows RFC 3.3 strictly', () => {
    expect(normalizePackagePath('src/index.jsx')).toBe('src/index.jsx');
    expect(normalizePackagePath('src/a..b.js')).toBe('src/a..b.js');
    expect(normalizePackagePath('../secret.js')).toBeNull();
    expect(normalizePackagePath('/abs.js')).toBeNull();
    expect(normalizePackagePath('./src/index.jsx')).toBeNull();
    expect(normalizePackagePath('src\\index.jsx')).toBeNull();
    expect(normalizePackagePath('src//index.jsx')).toBeNull();
    expect(normalizePackagePath('src/./index.jsx')).toBeNull();
  });

  test('compileComponentStyles rejects imports outside the layer whitelist', async () => {
    const files = {
      'src/main.scss': '@use "sass:math";\n@use "./partial";\n.a { color: red; }',
      'src/_partial.scss': '.b { color: blue; }'
    };
    const definition = { styles: ['src/main.scss'], styleDependencies: [] };
    await expect(compileComponentStyles(definition, files)).rejects.toThrow(/白名单|sass:math/);
  });

  test('preview error registry stays bounded', () => {
    const cleanups = [];
    for (let i = 0; i < 250; i += 1) {
      cleanups.push(registerPreviewErrorHandler(createPreviewMarker('test'), () => {}));
    }
    const root = typeof globalThis !== 'undefined' ? globalThis : window;
    const registry = root[Symbol.for('kne.previewErrorRegistry')];
    expect(registry).toBeInstanceOf(Map);
    expect(registry.size).toBeLessThanOrEqual(200);
    cleanups.forEach(fn => fn());
  });
});
