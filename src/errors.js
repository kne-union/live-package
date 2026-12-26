import { getErrorText, normalizeError } from './errorContainment';

const safeRead = (target, key) => {
  try {
    return target[key];
  } catch (e) {
    return undefined;
  }
};

/** 给错误补充阶段、文件与源码片段；内层已标记的信息优先，便于定位到真正出错的子组件 */
export const markLiveError = (error, { stage, file, frame } = {}) => {
  let target = error;
  if (!(target instanceof Object)) {
    const text = getErrorText(error);
    target = new Error(text || '未知错误');
  }
  try {
    if (!target.liveStage) {
      target.liveStage = stage;
    }
    if (!target.liveFile) {
      target.liveFile = file;
    }
    if (!target.liveFrame) {
      target.liveFrame = frame;
    }
  } catch (e) {
    // 冻结对象 / 只读属性：包一层普通错误，保留原始文案与堆栈
    const normalized = normalizeError(target);
    const wrapper = new Error(normalized.message);
    wrapper.name = normalized.name || 'Error';
    if (normalized.stack) {
      wrapper.stack = normalized.stack;
    }
    try {
      wrapper.liveStage = stage;
      wrapper.liveFile = file;
      wrapper.liveFrame = frame;
    } catch (err) {
      // ignore
    }
    return wrapper;
  }
  return target;
};

/** 截取出错行前后各两行；line 从 1 开始，column 从 0 开始 */
export const createSourceFrame = (source, line, column) => {
  try {
    const lines = String(source || '').split('\n');
    if (!(line >= 1 && line <= lines.length)) {
      return undefined;
    }
    const start = Math.max(1, line - 2);
    return {
      line,
      column,
      lines: lines.slice(start - 1, line + 2).map((text, index) => ({ number: start + index, text }))
    };
  } catch (e) {
    return undefined;
  }
};

/** 整理成展示所需的结构，兼容字符串、普通 Error 与任意异常值，永不抛出 */
export const describeLiveError = error => {
  try {
    // 编译错误也可能带 details（对象），只有校验错误是数组
    const details = safeRead(error, 'details');
    if (Array.isArray(details)) {
      return {
        stage: 'validate',
        file: safeRead(error, 'liveFile') || 'manifest.json',
        details: details.map(item => getErrorText(item))
      };
    }
    if (!(error instanceof Object)) {
      return { stage: 'load', summary: getErrorText(error) };
    }
    const normalized = normalizeError(error);
    const rawMessage = getErrorText(safeRead(error, 'sassMessage')) || normalized.message || getErrorText(error);
    const message = String(rawMessage || '');
    const [firstLine, ...rest] = message.split('\n');
    const frame = safeRead(error, 'liveFrame');
    const hasFrame = !!(frame && Array.isArray(frame.lines));
    return {
      stage: safeRead(error, 'liveStage') || (normalized.name === 'SyntaxError' ? 'compile' : 'runtime'),
      file: safeRead(error, 'liveFile'),
      frame: hasFrame ? frame : undefined,
      // 兼容旧版 Babel 会在消息前加文件名（未传时为 unknown）的情况
      summary: (firstLine || '').replace(/^unknown: /, '').replace(hasFrame ? /\s*\(\d+:\d+\)$/ : '', '').trim(),
      extra: hasFrame ? '' : rest.join('\n').replace(/^\n+|\s+$/g, ''),
      stack: normalized.stack || undefined
    };
  } catch (e) {
    return { stage: 'load', summary: '未知错误' };
  }
};
