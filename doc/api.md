### 导出 API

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

### preset 全局配置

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
