/** CRA 的 babel-jest 封装：把 ESM-only 依赖中的 import.meta.url 转成 CJS 可用形式 */
const baseTransform = require('@kne/react-scripts/config/jest/babelTransform');

module.exports = {
  ...baseTransform,
  process(src, filename, config, options) {
    const nextSrc =
      typeof src === 'string' && src.includes('import.meta.url')
        ? src.replace(/import\.meta\.url/g, "require('node:url').pathToFileURL(__filename).href")
        : src;
    return baseTransform.process(nextSrc, filename, config, options);
  }
};
