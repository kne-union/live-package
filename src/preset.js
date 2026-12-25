import lodash from 'lodash';
import dayjs from 'dayjs';
import PureGlobal from './PureGlobal';
import FormInfo from './formInfo';

/** 默认注入的工具库，与 LiveComponentEditor / LiveComponentView 保持一致 */
export const globalParams = {
  libs: { lodash, dayjs },
  remotes: {},
  loadModule: null
};

const builtinModules = {
  PureGlobal,
  'components-core:Global@PureGlobal': PureGlobal,
  'components-core:FormInfo': FormInfo
};

export const getLibs = () => globalParams.libs;

export const getPreset = () => globalParams;

/** 解析模块：内置模块直接返回本地 npm 实现，其余通过 preset({ loadModule }) 注入的加载器获取 */
export const resolveModule = async (token, options = {}) => {
  if (Object.prototype.hasOwnProperty.call(builtinModules, token)) {
    return builtinModules[token];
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
  return globalParams;
};

export default preset;
