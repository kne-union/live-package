/** Jest 27 不识别 antd v6 依赖的 @rc-component/* exports 子路径，按 lib/ 目录兜底解析 */
const fs = require('fs');
const path = require('path');

const tryFiles = candidates => {
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
};

module.exports = (request, options) => {
  try {
    return options.defaultResolver(request, options);
  } catch (error) {
    const match = request.match(/^(@[^/]+\/[^/]+)\/(.+)$/);
    if (!match) {
      throw error;
    }
    const [, pkgName, subPath] = match;
    let pkgRoot;
    try {
      pkgRoot = path.dirname(options.defaultResolver(`${pkgName}/package.json`, options));
    } catch {
      throw error;
    }
    const resolved =
      tryFiles([
        path.join(pkgRoot, 'dist', `${subPath}.js`),
        path.join(pkgRoot, 'dist', subPath, 'index.js'),
        path.join(pkgRoot, 'lib', `${subPath}.js`),
        path.join(pkgRoot, 'lib', subPath, 'index.js'),
        path.join(pkgRoot, 'es', `${subPath}.js`),
        path.join(pkgRoot, 'es', subPath, 'index.js'),
        path.join(pkgRoot, `${subPath}.js`)
      ]) || options.defaultResolver(request, options);
    return resolved;
  }
};
