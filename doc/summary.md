### 描述

Live 组件包（`.live`）的解析、校验、打包与运行时渲染核心库，不依赖远程组件。提供包格式常量、清单与源码解析、ZIP 编解码、运行时样式与模块解析，以及 `preset` 全局注入机制。

### 安装

```shell
npm i --save @kne/live-package
```

### 概述

`@kne/live-package` 是 Live 体系的底层包，供 `@kne/live-component-view` 与 `@kne/live-component-editor` 复用。它把 `.live` 包格式（manifest + 分层源码 + 静态资源）与渲染运行时从远程组件中解耦出来：

- 内置 `PureGlobal`、`FormInfo`、`useFormModal` 等本地实现，对应原来的 `components-core:*` 远程模块
- 通过 `preset({ libs, remotes, loadModule })` 全局注入工具库与动态模块加载器
- `useFormModal` 与 `form-creator` 一样声明式使用 `@kne/form-info` 的 `FormModal`，并支持 `renderModal` 自定义弹窗外壳
- 运行时编译内核委托 `@kne/runtime-compiler`：JSX 由 `@swc/wasm-web` 编译（替代 `@babel/standalone`），SCSS 由 `sass` 编译，编译器依赖均按需动态加载，不再由本包直接声明
- 编译内核与 `@kne/runtime-compiler` 保持联动（其导出 API 子路径 `/jsx`、`/scss` 及 `ensureSwcReady` / `ensureLocateReady` 前置约定由该包定义），升级本包或下游 `live-component-view` / `live-component-editor` 时需确认 `@kne/runtime-compiler` 版本对应关系
