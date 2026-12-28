import lodash from 'lodash';
import dayjs from 'dayjs';
import PureGlobal from './PureGlobal';
import FormInfo from './formInfo';

/** 默认注入的工具库，与 LiveComponentEditor / LiveComponentView 保持一致 */
export const globalParams = {
  libs: { lodash, dayjs },
  remotes: {},
  loadModule: null,
  // 改由 loadModule 加载的内置模块 token，如 ['components-core:FormInfo', 'components-core:Global@PureGlobal']
  externalModules: [],
  // 沙箱模式：禁止包清单注入外部脚本与远程模块
  sandboxMode: false,
  sandbox: {
    // 沙箱运行时 IIFE 脚本地址（同源静态资源）
    runtimeUrl: '/live-component-sandbox.js',
    // 可选：宿主预取 SWC wasm 字节并通过 postMessage 传给沙箱，规避不透明源的 CORS 限制；
    // 留空时自动按 runtimeUrl 同目录推导 .wasm
    swcWasmUrl: '',
    timeout: 8000,
    // 可选：使用独立托管的 sandbox.html 替代默认 srcdoc
    src: '',
    // 沙箱 CSP img-src 允许的外链图片域名白名单（包内资源已转为 data: URL）
    allowedImageOrigins: [],
    // 预热 iframe 池：number 或 { size } 指定数量，false 关闭；预热文档仅由运行时预热，组件仍独占独立 iframe
    pool: { size: 1 },
    csp: {}
  }
};

const builtinModules = {
  PureGlobal,
  'components-core:Global@PureGlobal': PureGlobal,
  'components-core:FormInfo': FormInfo
};

export const getLibs = () => globalParams.libs;

export const getPreset = () => globalParams;

/** 解析模块：内置模块直接返回本地 npm 实现（列入 externalModules 的除外），其余通过 preset({ loadModule }) 注入的加载器获取 */
export const resolveModule = async (token, options = {}) => {
  if (Object.prototype.hasOwnProperty.call(builtinModules, token)) {
    if (globalParams.sandboxMode || !globalParams.externalModules.includes(token)) {
      return builtinModules[token];
    }
  }
  if (globalParams.sandboxMode) {
    throw new Error(`沙箱模式禁止加载外部模块: ${token}`);
  }
  const loader = globalParams.loadModule || options.loadModule;
  if (typeof loader === 'function') {
    const result = await loader(token, options);
    return result && Object.prototype.hasOwnProperty.call(result, 'default') ? result.default : result;
  }
  throw new Error(`未找到模块 ${token}，请通过 preset({ loadModule }) 注入模块加载器`);
};

/**
 * 全局预设，用法同 @kne/react-fetch 的 preset。
 * @example
 * import { preset } from '@kne/live-package';
 * preset({ libs: { lodash, dayjs }, loadModule: async token => myModuleMap[token] });
 */
const preset = newOptions => {
  if (!newOptions) {
    return globalParams;
  }
  if (newOptions.libs && typeof newOptions.libs === 'object') {
    globalParams.libs = Object.assign({}, globalParams.libs, newOptions.libs);
  }
  if (newOptions.remotes && typeof newOptions.remotes === 'object') {
    globalParams.remotes = Object.assign({}, globalParams.remotes, newOptions.remotes);
  }
  if (typeof newOptions.loadModule === 'function') {
    globalParams.loadModule = newOptions.loadModule;
  }
  if (Array.isArray(newOptions.externalModules)) {
    globalParams.externalModules = newOptions.externalModules.slice();
  }
  if (typeof newOptions.sandboxMode === 'boolean') {
    globalParams.sandboxMode = newOptions.sandboxMode;
  }
  if (newOptions.sandbox && typeof newOptions.sandbox === 'object') {
    globalParams.sandbox = Object.assign({}, globalParams.sandbox, newOptions.sandbox, {
      csp: Object.assign({}, globalParams.sandbox.csp, newOptions.sandbox.csp)
    });
  }
  return globalParams;
};

export default preset;
