import React from 'react';
import { ConfigProvider } from 'antd';
import { Global as GlobalContext } from '@kne/global-context';

/** 本地 PureGlobal：等价于 components-core:Global@PureGlobal 的轻量容器，不依赖远程组件 */
const PureGlobal = ({ preset, themeToken, children, ...rest }) => (
  <GlobalContext preset={preset} {...rest}>
    <ConfigProvider theme={themeToken ? { token: themeToken } : undefined}>{children}</ConfigProvider>
  </GlobalContext>
);

export default PureGlobal;
