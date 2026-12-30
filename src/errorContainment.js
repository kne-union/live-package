import React, {Component, useEffect, useRef} from 'react';

const REGISTRY_KEY = Symbol.for('kne.previewErrorRegistry');
const INSTALLED_KEY = Symbol.for('kne.previewErrorTrapInstalled');
export const PREVIEW_PROMISE_MARKER = Symbol.for('kne.previewErrorPromiseMarker');

const safeGet = (target, key) => {
  try {
    return target[key];
  } catch (e) {
    return undefined;
  }
};

const safeString = (value, fallback = '') => {
  try {
    if (typeof value === 'string') {
      return value;
    }
    if (value == null) {
      return fallback;
    }
    if (typeof value === 'symbol') {
      return value.toString();
    }
    return String(value);
  } catch (e) {
    return fallback;
  }
};

/** 把任意抛出值整理成不会再次抛错的展示对象 */
export const normalizeError = (value) => {
  const result = {name: 'Error', message: '未知错误', stack: ''};
  try {
    if (typeof value === 'string') {
      result.message = value;
      return result;
    }
    if (value == null) {
      result.message = value === null ? 'null' : 'undefined';
      return result;
    }
    const type = typeof value;
    if (type === 'object' || type === 'function') {
      const name = safeGet(value, 'name');
      const message = safeGet(value, 'message');
      const stack = safeGet(value, 'stack');
      result.name = typeof name === 'string' && name ? name : 'Error';
      let text = '';
      if (typeof message === 'string') {
        text = message;
      } else if (message != null) {
        text = safeString(message, '');
      }
      if (!text) {
        const fallbackText = safeString(value, '');
        if (fallbackText && fallbackText !== '[object Object]') {
          text = fallbackText;
        }
      }
      result.message = text || '未知错误';
      result.stack = typeof stack === 'string' ? stack : safeString(stack, '');
      return result;
    }
    result.message = safeString(value, '未知错误') || '未知错误';
  } catch (e) {
    // keep defaults
  }
  return result;
};

/** 安全提取错误文案，绝不抛出 */
export const getErrorText = (error) => {
  try {
    if (typeof error === 'string') {
      return error;
    }
    if (error == null) {
      return '';
    }
    const type = typeof error;
    if (type === 'object' || type === 'function') {
      const message = safeGet(error, 'message');
      if (typeof message === 'string' && message) {
        return message;
      }
      if (message != null) {
        const text = safeString(message, '');
        if (text && text !== '[object Object]') {
          return text;
        }
      }
      const normalized = normalizeError(error);
      return normalized.message || normalized.stack || '';
    }
    return safeString(error, '');
  } catch (e) {
    return '未知错误';
  }
};

/** 最小兜底 UI：不依赖 antd / intl / 业务组件，自身也不会抛错 */
export const MinimalError = ({error}) => {
  let text = '未知错误';
  try {
    text = getErrorText(error) || text;
  } catch (e) {
    // ignore
  }
  return (
    <div className="kne-live-error-fallback" role="alert">
      <pre>{text}</pre>
    </div>
  );
};

/** 错误展示组件自身再次抛错时降级到 MinimalError */
class FallbackGuard extends Component {
  state = {failed: false, resetKey: this.props.resetKey, errorRef: this.props.error};

  static getDerivedStateFromError() {
    return {failed: true};
  }

  static getDerivedStateFromProps(props, state) {
    if (
      !Object.is(props.resetKey, state.resetKey) ||
      !Object.is(props.error, state.errorRef)
    ) {
      return {failed: false, resetKey: props.resetKey, errorRef: props.error};
    }
    return null;
  }

  render() {
    if (this.state.failed) {
      return <MinimalError error={this.props.error}/>;
    }
    return this.props.children;
  }
}

/**
 * 可靠错误边界：
 * - 显式 hasError 标记，throw null / undefined 也能进入错误态
 * - resetKey 变化时自动清空错误态，便于内容更新后恢复预览
 * - 展示组件失败时降级到 MinimalError
 */
export class ErrorBoundary extends Component {
  state = {hasError: false, error: null, resetKey: this.props.resetKey};

  static getDerivedStateFromError(error) {
    return {hasError: true, error};
  }

  static getDerivedStateFromProps(props, state) {
    if (!Object.is(props.resetKey, state.resetKey)) {
      return {hasError: false, error: null, resetKey: props.resetKey};
    }
    return null;
  }

  render() {
    if (this.state.hasError) {
      const ErrorComponent = this.props.errorComponent || MinimalError;
      return (
        <FallbackGuard resetKey={this.props.resetKey} error={this.state.error}>
          <ErrorComponent error={this.state.error}/>
        </FallbackGuard>
      );
    }
    return this.props.children;
  }
}

const isThenable = (value) => {
  try {
    return !!value && typeof value.then === 'function';
  } catch (e) {
    return false;
  }
};

const reportTo = (onError, error) => {
  try {
    if (typeof onError === 'function') {
      onError(error);
    }
  } catch (e) {
    // ignore handler errors
  }
};

/**
 * 给用户代码注入的 React 代理：
 * 包装 JSX 上的 on* 事件处理器，同步异常和返回 Promise 的拒绝都会转交 onError，
 * 避免事件回调里的错误绕过 React ErrorBoundary 直接抛到全局。
 */
export const createSafeReact = (ReactNs, onError) => {
  if (!ReactNs || typeof Proxy !== 'function') {
    return ReactNs;
  }

  const wrapperCache = new WeakMap();

  const wrapHandler = (handler) => {
    if (typeof handler !== 'function') {
      return handler;
    }
    const cached = wrapperCache.get(handler);
    if (cached) {
      return cached;
    }
    const wrapped = function (...args) {
      let result;
      try {
        result = handler.apply(this, args);
      } catch (error) {
        reportTo(onError, error);
        return undefined;
      }
      if (isThenable(result)) {
        try {
          result.then(undefined, (error) => reportTo(onError, error));
        } catch (e) {
          reportTo(onError, e);
        }
      }
      return result;
    };
    wrapperCache.set(handler, wrapped);
    return wrapped;
  };

  const wrapConfig = (config) => {
    if (!config || typeof config !== 'object') {
      return config;
    }
    try {
      const keys = Object.keys(config);
      let next = config;
      for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        if (!/^on[A-Z]/.test(key)) {
          continue;
        }
        let value;
        try {
          value = config[key];
        } catch (e) {
          continue;
        }
        if (typeof value !== 'function') {
          continue;
        }
        if (next === config) {
          next = Object.assign({}, config);
        }
        next[key] = wrapHandler(value);
      }
      return next;
    } catch (e) {
      return config;
    }
  };

  const createElement = (type, config, ...children) => {
    return ReactNs.createElement(type, wrapConfig(config), ...children);
  };

  const cloneElement = (element, config, ...children) => {
    return ReactNs.cloneElement(element, wrapConfig(config), ...children);
  };

  return new Proxy(ReactNs, {
    get(target, prop) {
      if (prop === 'createElement') {
        return createElement;
      }
      if (prop === 'cloneElement') {
        return cloneElement;
      }
      return Reflect.get(target, prop);
    }
  });
};

/** 给用户代码注入的 Promise：实例带当前预览 marker，便于把无栈的原始值拒绝归属到实例 */
export const createSafePromise = (marker, NativePromise = Promise) => {
  if (typeof NativePromise !== 'function') {
    return NativePromise;
  }
  class SafePromise extends NativePromise {}
  try {
    Object.defineProperty(SafePromise.prototype, PREVIEW_PROMISE_MARKER, {
      value: marker,
      configurable: true,
      writable: true
    });
  } catch (e) {
    // ignore
  }
  return SafePromise;
};

const wrapAsyncCallback = (callback, onError) => {
  return function (...args) {
    try {
      const result = callback.apply(this, args);
      if (isThenable(result)) {
        result.then(undefined, (error) => reportTo(onError, error));
      }
      return result;
    } catch (error) {
      reportTo(onError, error);
      return undefined;
    }
  };
};

/** 给用户代码注入的异步调度器：回调里抛任何值都转交 onError，不冒泡到全局 */
export const createSafeAsyncBindings = (onError) => {
  const root = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : undefined);
  const bindings = {};
  if (!root) {
    return bindings;
  }
  ['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask'].forEach((name) => {
    const nativeFn = safeGet(root, name);
    if (typeof nativeFn !== 'function') {
      return;
    }
    bindings[name] = function (callback, ...args) {
      if (typeof callback !== 'function') {
        return nativeFn.call(root, callback, ...args);
      }
      return nativeFn.call(root, wrapAsyncCallback(callback, onError), ...args);
    };
  });
  return bindings;
};

let markerSeed = 0;

/** 为每次预览生成唯一 sourceURL 标记，用于把异步/未捕获错误归属到当前预览实例 */
export const createPreviewMarker = (prefix = 'live-preview') => {
  markerSeed += 1;
  return `kne-${prefix}-${Date.now().toString(36)}-${markerSeed}-${Math.random().toString(36).slice(2, 8)}.js`;
};

const getRegistry = () => {
  if (typeof window === 'undefined') {
    return null;
  }
  const root = typeof globalThis !== 'undefined' ? globalThis : window;
  if (!root[REGISTRY_KEY] || typeof root[REGISTRY_KEY].get !== 'function') {
    root[REGISTRY_KEY] = new Map();
  }
  return root[REGISTRY_KEY];
};

const MAX_REGISTRY_ENTRIES = 200;

/** 控制占位数量：优先回收已卸载实例的 null 占位，其次淘汰最早注册的 marker */
const pruneRegistry = (registry) => {
  if (registry.size <= MAX_REGISTRY_ENTRIES) {
    return;
  }
  for (const [key, handler] of registry) {
    if (handler === null) {
      registry.delete(key);
      if (registry.size <= MAX_REGISTRY_ENTRIES) {
        return;
      }
    }
  }
  for (const key of registry.keys()) {
    registry.delete(key);
    if (registry.size <= MAX_REGISTRY_ENTRIES) {
      return;
    }
  }
};

const getStackText = (value) => {
  const stack = safeGet(value, 'stack');
  return typeof stack === 'string' ? stack : '';
};

const findMarker = (registry, text) => {
  if (!text || typeof text !== 'string') {
    return null;
  }
  for (const marker of registry.keys()) {
    if (text.includes(marker)) {
      return marker;
    }
  }
  return null;
};

const dispatchToMarker = (registry, marker, value) => {
  const handler = registry.get(marker);
  if (typeof handler === 'function') {
    try {
      handler(normalizeError(value));
    } catch (e) {
      // ignore
    }
  }
};

const blockEvent = (event) => {
  try {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
  } catch (e) {
    // ignore
  }
  try {
    if (event && typeof event.stopImmediatePropagation === 'function') {
      event.stopImmediatePropagation();
    }
  } catch (e) {
    // ignore
  }
};

const handleWindowError = (event) => {
  const registry = getRegistry();
  if (!registry || registry.size === 0) {
    return;
  }
  let marker = null;
  try {
    const filename = event && event.filename ? String(event.filename) : '';
    marker = findMarker(registry, filename) || findMarker(registry, getStackText(event && event.error));
  } catch (e) {
    marker = null;
  }
  if (!marker) {
    return;
  }
  blockEvent(event);
  dispatchToMarker(registry, marker, event && event.error !== undefined ? event.error : event && event.message);
};

const handleUnhandledRejection = (event) => {
  const registry = getRegistry();
  if (!registry || registry.size === 0) {
    return;
  }
  let marker = null;
  try {
    const reason = event && event.reason;
    const promise = event && event.promise;
    marker = findMarker(registry, getStackText(reason));
    if (!marker && promise) {
      const tagged = safeGet(promise, PREVIEW_PROMISE_MARKER);
      if (typeof tagged === 'string' && registry.has(tagged)) {
        marker = tagged;
      }
    }
  } catch (e) {
    marker = null;
  }
  if (!marker) {
    return;
  }
  blockEvent(event);
  dispatchToMarker(registry, marker, event && event.reason);
};

/** 安装全局错误陷阱（页面级只装一次，跨包副本通过全局 registry 共享） */
export const ensurePreviewErrorTrap = () => {
  if (typeof window === 'undefined') {
    return;
  }
  const root = typeof globalThis !== 'undefined' ? globalThis : window;
  if (root[INSTALLED_KEY]) {
    return;
  }
  root[INSTALLED_KEY] = true;
  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);
};

export const registerPreviewErrorHandler = (marker, onError) => {
  const registry = getRegistry();
  if (!registry || !marker) {
    return () => {};
  }
  ensurePreviewErrorTrap();
  const stored = typeof onError === 'function' ? onError : null;
  registry.set(marker, stored);
  pruneRegistry(registry);
  return () => {
    if (registry.get(marker) === stored) {
      // 保留占位：组件卸载后迟到的异步错误仍需被吞掉，避免漏到宿主页面
      registry.set(marker, null);
      pruneRegistry(registry);
    }
  };
};

export const usePreviewErrorTrap = (marker, onError) => {
  const handlerRef = useRef(onError);
  handlerRef.current = onError;
  useEffect(() => {
    if (!marker) {
      return undefined;
    }
    const dispatch = (error) => {
      try {
        if (typeof handlerRef.current === 'function') {
          handlerRef.current(error);
        }
      } catch (e) {
        // ignore
      }
    };
    return registerPreviewErrorHandler(marker, dispatch);
  }, [marker]);
};

if (typeof window !== 'undefined') {
  ensurePreviewErrorTrap();
}
