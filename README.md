<!--START_SECTION:DOC_MD-->

# live-package

### 描述

Live 组件包格式解析、校验、打包与运行时渲染核心库

### 关键词

live, live-package, react, swc, wasm, monaco

### 安装

```shell
npm i --save @kne/live-package
```

### 概述

#### 描述

Live 组件包（`.live`）的解析、校验、打包与运行时渲染核心库，不依赖远程组件。提供包格式常量、清单与源码解析、ZIP 编解码、运行时样式与模块解析，以及 `preset` 全局注入机制。

#### 安装

```shell
npm i --save @kne/live-package
```

#### 概述

`@kne/live-package` 是 Live 体系的底层包，供 `@kne/live-component-view` 与 `@kne/live-component-editor` 复用。它把 `.live` 包格式（manifest + 分层源码 + 静态资源）与渲染运行时从远程组件中解耦出来：

- 内置 `PureGlobal`、`FormInfo`、`useFormModal` 等本地实现，对应原来的 `components-core:*` 远程模块
- 通过 `preset({ libs, remotes, loadModule })` 全局注入工具库与动态模块加载器
- `useFormModal` 与 `form-creator` 一样声明式使用 `@kne/form-info` 的 `FormModal`，并支持 `renderModal` 自定义弹窗外壳
- 运行时编译内核委托 `@kne/runtime-compiler`：JSX 由 `@swc/wasm-web` 编译（替代 `@babel/standalone`），SCSS 由 `sass` 编译，编译器依赖均按需动态加载，不再由本包直接声明
- 编译内核与 `@kne/runtime-compiler` 保持联动（其导出 API 子路径 `/jsx`、`/scss` 及 `ensureSwcReady` / `ensureLocateReady` 前置约定由该包定义），升级本包或下游 `live-component-view` / `live-component-editor` 时需确认 `@kne/runtime-compiler` 版本对应关系


### 示例

#### 示例代码

- 创建并渲染 .live 包
- 用 createEmptyPackage 生成标准 .live 包，展示 manifest 与文件清单，并通过 LivePackageView 按 manifest 渲染
- _LivePackage(@kne/current-lib_live-package)[import * as _LivePackage from "@kne/live-package"],(@kne/current-lib_live-package/dist/index.css),antd(antd)

```jsx
const { createEmptyPackage, LivePackageView } = _LivePackage;
const { Card, Typography, Descriptions } = antd;

const BaseExample = () => {
  const pkg = createEmptyPackage();
  return (
    <Card title=".live 包示例" size="small">
      <Descriptions size="small" column={1} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="包名称">{pkg.manifest.name}</Descriptions.Item>
        <Descriptions.Item label="入口">{pkg.manifest.entry}</Descriptions.Item>
        <Descriptions.Item label="文件">{Object.keys(pkg.files).join(', ')}</Descriptions.Item>
      </Descriptions>
      <Typography.Paragraph type="secondary">以下由 LivePackageView 按 manifest 渲染：</Typography.Paragraph>
      <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: 12 }}>
        <LivePackageView pkg={pkg} />
      </div>
    </Card>
  );
};

render(<BaseExample />);

```

### API

#### 导出 API

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `LIVE_MIME` / `LIVE_SPEC_VERSION` / `LIVE_STORAGE_PREFIX` | 常量 | `.live` 包 MIME、规范版本与存储前缀 |
| `createEmptyPackage` / `createEmptyManifest` / `stringifyManifest` | 函数 | 创建空包、空清单与序列化清单 |
| `parseLivePackage` / `applyManifestText` / `syncManifestFile` | 函数 | 解析包、应用清单文本、同步清单文件 |
| `validateLivePackage` | 函数 | 校验包结构与引用 |
| `packLiveZip` / `unpackLiveZip` / `isZipBytes` / `encodeLiveStorage` | 函数 | `.live` ZIP 打包、解包与存储编码 |
| `downloadLivePackage` | 函数 | 触发浏览器下载 `.live` 文件 |
| `packageFromLegacyConfig` | 函数 | 将旧版 PlantUML 配置转换为 `.live` 包 |
| `prepareLivePackage` | 函数 | 预解析并校验运行时所需模块与样式 |
| `LivePackageView` | 组件 | 按 manifest 渲染 `.live` 包 |
| `LivePackageWorkspace` | 组件 | `.live` 包编辑工作台，支持 `renderModal` 自定义表单弹窗与确认弹窗外壳 |
| `useFormModal` | Hook | 声明式表单弹窗，复用 `@kne/form-info` 的 `FormModal`，支持 `renderModal` |
| `LiveModal` | 组件 | 普通弹窗，传入 `renderModal` 时交给宿主渲染，否则使用 antd `Modal` |
| `useLiveConfirm` | Hook | `useLiveConfirm(renderModal)` 返回 `{ confirm, holder }`，传入 `renderModal` 时以声明式弹窗交给宿主渲染，否则使用 antd `App.modal.confirm` |
| `FormInfo` | 对象 | 基于 `@kne/form-info` 补齐 `Form` / `List` / `TableList` / `MultiField` / `FormSteps` / `FormModal` / `fields` / `SubmitButton` / `CancelButton` / `ResetButton` / `useFormModal` 到默认导出 |
| `PureGlobal` | 组件 | 本地轻量全局容器（`Antd ConfigProvider` + `@kne/global-context`），替代 `components-core:Global@PureGlobal` |
| `preset` / `getPreset` / `getLibs` / `resolveModule` | 函数 | 全局预设注入与动态模块解析 |
| `JSONEditor` | 对象 | 基于 `@kne/react-code-editor` 的 JSON 字段编辑器 |
| `mergeComponentProps` | 函数 | 合并组件参数默认值与运行时值 |
| `ensureSwcReady` | 函数 | 透传 `@kne/runtime-compiler/jsx`：按需加载并初始化 `@swc/wasm-web`（可用 `ensureSwcReady(wasmUrlOrBytes)` 自定义资源地址），多次调用只初始化一次 |
| `ensureLocateReady` | 函数 | 透传 `@kne/runtime-compiler/jsx`：按需加载源码定位依赖（`acorn`、`@jridgewell/trace-mapping`），只初始化一次；启用 `enableSourceLocate` 时加载阶段会自动调用，直接调用同步 `compileJsxSync` 时需自行先 `await` |
| `compileJsx` / `compileJsxSync` | 函数 | 透传 `@kne/runtime-compiler/jsx`：编译 JSX / ES2022+ 代码（classic runtime）；`enableSourceLocate` 时按 source map 向 `React.createElement` 注入 `data-live-line/column/file`；`sourceMaps` 默认与 `enableSourceLocate` 一致（不启用定位时不生成 map）；`compileJsx` 自动完成前置就绪，`compileJsxSync` 须先 `await ensureSwcReady()`（启用定位时还须 `await ensureLocateReady()`） |

#### preset 全局配置

```js
import { preset } from '@kne/live-package';

preset({
  // 注入额外工具库（默认已含 lodash、dayjs）
  libs: { lodash, dayjs },
  // 注入 remotes 供 .live 包清单校验
  remotes: {},
  // 动态 scope 模块加载器；内置 PureGlobal 与 FormInfo 无需配置
  loadModule: async token => moduleMap[token],
  // 可选：列出的内置模块 token 改由 loadModule 加载（沙箱模式下仍使用内置实现）
  externalModules: ['components-core:FormInfo', 'components-core:Global@PureGlobal']
});
```

<!--END_SECTION:DOC_MD-->
