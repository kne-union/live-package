import * as acorn from 'acorn';
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping';

const SWC_OPTIONS = {
  jsc: {
    parser: { syntax: 'ecmascript', jsx: true },
    transform: {
      react: {
        runtime: 'classic',
        pragma: 'React.createElement',
        pragmaFrag: 'React.Fragment'
      }
    },
    target: 'es2015'
  },
  module: { type: 'es6' },
  sourceMaps: true,
  minify: false
};

let swcModule = null;
let swcReadyPromise = null;

/** 加载并初始化 SWC wasm，只初始化一次；可传 wasm 地址/字节覆盖默认资源路径 */
export const ensureSwcReady = moduleOrPath => {
  if (!swcReadyPromise) {
    swcReadyPromise = import('@swc/wasm-web')
      .then(async module => {
        const init = module.default;
        if (typeof init === 'function') {
          await init(moduleOrPath === undefined ? undefined : { module_or_path: moduleOrPath });
        }
        swcModule = module;
        return module;
      })
      .catch(error => {
        swcReadyPromise = null;
        throw error;
      });
  }
  return swcReadyPromise;
};

export const getSwcModule = () => {
  if (!swcModule) {
    throw new Error('SWC 编译器尚未初始化，请先 await ensureSwcReady()');
  }
  return swcModule;
};

/** SWC 抛的是纯字符串（含 `-[file:line:col]` 与源码帧），整理成带 loc 的 Error 供错误面板使用 */
const normalizeSwcError = rawError => {
  const message = rawError instanceof Error ? rawError.message : String(rawError ?? '');
  const error = new Error(message);
  error.name = 'SyntaxError';
  const locMatch = message.match(/,-\[(.*?):(\d+):(\d+)\]/);
  if (locMatch) {
    error.loc = { line: Number(locMatch[2]), column: resolveCaretColumn(message) };
  }
  return error;
};

/** 从 SWC 源码帧的 `^` 指示行对齐算出 0 起始列 */
const resolveCaretColumn = message => {
  const lines = message.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const caretIndex = line.indexOf('^');
    if (caretIndex < 0) {
      continue;
    }
    const colonIndex = line.indexOf(':');
    if (colonIndex < 0) {
      continue;
    }
    const sourceLine = lines[index - 1] || '';
    const barIndex = sourceLine.indexOf('|');
    const base = barIndex >= 0 ? barIndex : colonIndex;
    return Math.max(0, caretIndex - base - 2);
  }
  return 0;
};

const isReactCreateElement = node =>
  node?.type === 'CallExpression' &&
  node.callee?.type === 'MemberExpression' &&
  !node.callee.computed &&
  node.callee.object?.name === 'React' &&
  node.callee.property?.name === 'createElement';

const getExistingPropNames = node => {
  const names = [];
  (node.properties || []).forEach(prop => {
    if (prop.computed || !prop.key) {
      return;
    }
    if (prop.key.type === 'Identifier') {
      names.push(prop.key.name);
    } else if (prop.key.type === 'Literal') {
      names.push(String(prop.key.value));
    }
  });
  return names;
};

const formatAttrEntries = attrs =>
  Object.entries(attrs)
    .map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(String(value))}`)
    .join(', ');

const formatEntries = entries =>
  entries.map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(String(value))}`).join(', ');

/** 把 data-live-* 注入 React.createElement 的 props 参数，替代原 Babel 插件对 JSXOpeningElement 的遍历 */
const createPropsReplacement = (code, node, attrs) => {
  const propsArg = node.arguments[1];
  const entries = [];
  if (propsArg?.type === 'ObjectExpression') {
    const existed = getExistingPropNames(propsArg);
    Object.keys(attrs).forEach(key => {
      if (!existed.includes(key)) {
        entries.push([key, attrs[key]]);
      }
    });
    if (!entries.length) {
      return null;
    }
    const original = code.slice(propsArg.start, propsArg.end);
    const withoutClose = original.slice(0, -1).replace(/\s+$/, '');
    const needsComma = !/\{\s*$/.test(withoutClose) && !/,$/.test(withoutClose);
    return {
      start: propsArg.start,
      end: propsArg.end,
      text: `${withoutClose}${needsComma ? ',' : ''} ${formatEntries(entries)} }`
    };
  }

  const attrObject = `{ ${formatAttrEntries(attrs)} }`;
  if (!propsArg) {
    return {
      start: node.arguments[0].end,
      end: node.arguments[0].end,
      text: `, ${attrObject}`
    };
  }
  if (propsArg.type === 'Literal' && propsArg.value == null) {
    return { start: propsArg.start, end: propsArg.end, text: attrObject };
  }
  if (propsArg.type === 'SpreadElement') {
    return null;
  }
  return {
    start: propsArg.start,
    end: propsArg.end,
    text: `Object.assign({}, ${code.slice(propsArg.start, propsArg.end)}, ${attrObject})`
  };
};

const injectSourceLocate = (code, map, options = {}) => {
  const { file, lineOffset = 0, wrapPrefix = '' } = options;
  let ast;
  try {
    ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  } catch (error) {
    return code;
  }

  const traceMap = new TraceMap(map);
  const edits = [];
  const visit = node => {
    if (!node || typeof node !== 'object') {
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (isReactCreateElement(node)) {
      const tag = node.arguments[0];
      if (tag?.loc) {
        const position = originalPositionFor(traceMap, {
          line: tag.loc.start.line,
          column: tag.loc.start.column
        });
        if (position.line != null) {
          const line = position.line - lineOffset;
          let column = position.column;
          if (position.line === 1 && wrapPrefix) {
            column = Math.max(1, column - wrapPrefix.length);
          }
          if (line >= 1) {
            const attrs = {
              'data-live-line': String(line),
              'data-live-column': String(column)
            };
            if (file) {
              attrs['data-live-file'] = String(file);
            }
            const edit = createPropsReplacement(code, node, attrs);
            if (edit) {
              edits.push(edit);
            }
          }
        }
      }
    }
    Object.keys(node).forEach(key => {
      if (key === 'loc' || key === 'start' || key === 'end' || key === 'range') {
        return;
      }
      visit(node[key]);
    });
  };
  visit(ast);

  if (!edits.length) {
    return code;
  }
  edits.sort((a, b) => b.start - a.start);
  return edits.reduce((result, edit) => `${result.slice(0, edit.start)}${edit.text}${result.slice(edit.end)}`, code);
};

/** 同步编译 JSX/ES2015+ 代码；调用前须 ensureSwcReady 已完成 */
export const compileJsxSync = (source, options = {}) => {
  const { filename, file, enableSourceLocate, lineOffset = 0, wrapPrefix } = options;
  const swc = getSwcModule();
  let output;
  try {
    output = swc.transformSync(String(source ?? ''), {
      ...SWC_OPTIONS,
      filename: filename || file || 'live.jsx'
    });
  } catch (error) {
    throw normalizeSwcError(error);
  }
  const code = enableSourceLocate && output.map ? injectSourceLocate(output.code, output.map, { file, lineOffset, wrapPrefix }) : output.code;
  return { code, map: output.map };
};

export const compileJsx = async (source, options = {}) => {
  await ensureSwcReady();
  return compileJsxSync(source, options);
};

export { injectSourceLocate };
