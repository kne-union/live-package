import { compileJsxSync } from '@kne/runtime-compiler/jsx';
import { createSourceFrame, markLiveError } from './errors';

const run = (source, bindings, receiver, options) => {
  const expression = String(source || '').replace(/;\s*$/, '');
  let code;
  try {
    // 源码独占若干行，SWC 报错行号减 1 即源文件行号
    code = compileJsxSync(`${receiver}(\n${expression}\n);`, {
      filename: options?.file || `${receiver}.jsx`,
      file: options?.file,
      enableSourceLocate: options?.enableSourceLocate,
      lineOffset: 1,
      wrapPrefix: `${receiver}(`,
      // 降到 es2016 让 async 编译为使用 Promise 标识符的 generator 辅助函数，
      // 从而命中运行时注入的 SafePromise（可归属原始值拒绝）；es2022 会保留原生 async，原始值拒绝无栈无法隔离
      target: 'es2016'
    }).code;
  } catch (error) {
    throw markLiveError(error, {
      stage: 'compile',
      frame: error.loc && createSourceFrame(expression, error.loc.line - 1, error.loc.column)
    });
  }
  const keys = Object.keys(bindings);
  // 追加 sourceURL 标记：异步回调/未捕获错误的堆栈与 ErrorEvent.filename 都能归属到当前预览实例
  const runnableCode = options?.marker ? `${code}\n//# sourceURL=${options.marker}` : code;
  let result;
  // eslint-disable-next-line no-new-func
  const runner = new Function(receiver, ...keys, runnableCode);
  runner(
    value => {
      result = value;
    },
    ...keys.map(key => bindings[key])
  );
  return result;
};

export const evaluateExpression = (source, bindings, options) => run(source, bindings, '__liveResult', options);

export const evaluateEntry = (source, bindings, options) => run(source, bindings, 'render', options);
