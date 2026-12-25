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
      wrapPrefix: `${receiver}(`
    }).code;
  } catch (error) {
    throw markLiveError(error, {
      stage: 'compile',
      frame: error.loc && createSourceFrame(expression, error.loc.line - 1, error.loc.column)
    });
  }
  const keys = Object.keys(bindings);
  let result;
  // eslint-disable-next-line no-new-func
  const runner = new Function(receiver, ...keys, code);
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
