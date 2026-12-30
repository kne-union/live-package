import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flex, Spin } from 'antd';
import { getLibs } from './preset';
import { parseLivePackage } from './parse';
import { prepareLivePackage } from './runtime';
import { injectLiveStyles } from './styles';
import { markLiveError } from './errors';
import { createPreviewMarker, ErrorBoundary, normalizeError, usePreviewErrorTrap } from './errorContainment';
import LiveError from './LiveError';

const getResetKey = propBag => {
  try {
    if (propBag.pkg != null) {
      return propBag.pkg;
    }
    if (propBag.file != null) {
      return propBag.file;
    }
    return propBag.content;
  } catch (e) {
    return '';
  }
};

const LivePackageViewContent = ({ propBag }) => {
  const {
    pkg,
    file,
    content,
    props: runtimeProps,
    libs,
    onOpenFile,
    enableSourceLocate = false,
    onRendered
  } = propBag || {};
  const [state, setState] = useState({ loading: true, error: null, node: null, rootId: '' });
  const removeStylesRef = useRef(null);
  const mountedRef = useRef(true);
  const markerRef = useRef(null);
  const runIdRef = useRef(0);
  const fatalErrorRef = useRef(null);
  if (!markerRef.current) {
    markerRef.current = createPreviewMarker('live-package');
  }
  const marker = markerRef.current;
  const hostLibs = useMemo(() => Object.assign({}, getLibs(), libs), [libs]);
  const propsKey = JSON.stringify(runtimeProps || {});
  // 以值签名而非键名签名，避免 libs 值更新但键未变时预览不刷新
  const libsKey = useMemo(() => {
    try {
      return JSON.stringify(hostLibs, (_, value) => (typeof value === 'function' ? `fn:${value.name || 'anonymous'}` : value));
    } catch {
      return JSON.stringify(Object.keys(hostLibs).sort());
    }
  }, [hostLibs]);

  const handleRuntimeError = useCallback(error => {
    if (!mountedRef.current) {
      return;
    }
    const liveError = markLiveError(normalizeError(error), { stage: 'runtime' });
    fatalErrorRef.current = { runId: runIdRef.current, error: liveError };
    removeStylesRef.current?.();
    removeStylesRef.current = null;
    setState(prevState => ({
      ...prevState,
      loading: false,
      node: null,
      rootId: '',
      error: liveError
    }));
  }, []);

  usePreviewErrorTrap(marker, handleRuntimeError);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const runId = ++runIdRef.current;
    fatalErrorRef.current = null;

    // 重新加载期间保留上一次结果，避免编辑时预览反复闪烁
    const run = async () => {
      try {
        const parsed = await parseLivePackage(pkg || file || content);
        if (!parsed) {
          throw new Error('无法解析 .live 包');
        }
        const prepared = await prepareLivePackage(parsed, {
          libs: hostLibs,
          enableSourceLocate,
          marker,
          onError: handleRuntimeError
        });
        if (cancelled || fatalErrorRef.current?.runId === runId) {
          return;
        }
        const rootId = `${prepared.manifest.name}@${prepared.manifest.version}`;
        const node = prepared.layer.renderRoot(runtimeProps || {});
        if (cancelled || fatalErrorRef.current?.runId === runId) {
          return;
        }
        removeStylesRef.current?.();
        removeStylesRef.current = injectLiveStyles(rootId, prepared.layer.cssText);
        setState({ loading: false, error: null, node, rootId });
      } catch (error) {
        if (!cancelled && fatalErrorRef.current?.runId !== runId) {
          removeStylesRef.current?.();
          removeStylesRef.current = null;
          setState({
            loading: false,
            error: markLiveError(error, { stage: 'load' }),
            node: null,
            rootId: ''
          });
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // propsKey / libsKey 作为稳定签名
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkg, file, content, propsKey, libsKey, enableSourceLocate, marker, handleRuntimeError]);

  useEffect(() => {
    if (!state.loading && !state.error && state.node) {
      try {
        onRendered?.();
      } catch (e) {
        // 宿主回调错误不影响预览
      }
    }
    // 仅在预览节点更新后通知，便于重新测量定位框
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.node, state.loading, state.error]);

  useEffect(
    () => () => {
      removeStylesRef.current?.();
      removeStylesRef.current = null;
    },
    []
  );

  if (state.loading) {
    return (
      <Flex align="center" justify="center" style={{ minHeight: 80 }}>
        <Spin />
      </Flex>
    );
  }

  if (state.error) {
    return <LiveError error={state.error} onOpenFile={onOpenFile} />;
  }

  return (
    <ErrorBoundary resetKey={state.node} errorComponent={LiveError}>
      <div data-live-root={state.rootId}>{state.node}</div>
    </ErrorBoundary>
  );
};

const LivePackageView = propBag => {
  let resetKey = '';
  try {
    resetKey = getResetKey(propBag || {});
  } catch (e) {
    resetKey = '';
  }
  return (
    <ErrorBoundary resetKey={resetKey} errorComponent={LiveError}>
      <LivePackageViewContent propBag={propBag}/>
    </ErrorBoundary>
  );
};

export default LivePackageView;
