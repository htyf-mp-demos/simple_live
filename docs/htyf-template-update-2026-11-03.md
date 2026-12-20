# HTYF 模板更新 / Template update · 2026-11-03

模板来源 / Source: [htyf-mp-community/htyf-cli](https://github.com/htyf-mp-community/htyf-cli/tree/8c6fc84077470bee05af97d6cf04682a0977c210/packages/cli/_apps_temp_)，提交 / revision `8c6fc84077470bee05af97d6cf04682a0977c210`（`fix: align template React test renderer`）。现有目标为 `htyf/`，沿用已有 direct React Native 小程序，没有重新初始化。 / The existing `htyf/` direct React Native mini-app is reused without initialization.

## 同步范围 / Applied changes

- 对齐模板中项目已使用的依赖及 Node 引擎要求：CLI `0.7.14`、JS SDK `0.2.28`、React Native `0.88.1`、React 与 test renderer `19.3.1`，以及对应导航、Babel、Metro、测试与类型工具。Re.Pack 使用下述兼容补丁 `5.4.2`。 / Align existing dependencies and the Node engine with the template, including the matching navigation, Babel, Metro, test and type tools. Re.Pack uses the compatibility patch described below.
- 按同一提交的 `shared-output.json` 对齐现有原生共享依赖；图片组件改用宿主提供的 `react-native-fast-image@10.10.2`。新版已移除 `resizeMode`，现用 `objectFit` 保留 cover/contain/stretch/center，禁用过渡以保留即时显示。保留图片缓存、事件生命周期与卡片布局，继续使用真实 JS 包装层和原生图片边界回归。 / Align existing native packages with the host sharing manifest and use its maintained FastImage package. Replace the removed resizeMode with objectFit and disable transitions to preserve fitting and immediate display; retain cache, lifecycle, card layout and real-wrapper boundary tests.
- Webpack 通过 `createRequire().resolve()` 查找 CLI 共享清单，允许依赖提升；将实际 `platform` 传入 `Repack.getResolveOptions()`，启用包 exports 以解析 RN 0.88 新入口。保留 SignalR 的 URL loader、定向 Node 后端排除和现有分包配置。 / Resolve the CLI manifest with Node's module resolution, pass the selected platform to Re.Pack and enable package exports for RN 0.88 entrypoints; retain the project's SignalR and chunking adaptations.
- 适配 RN 0.88 的严格类型：组件实例 ref 改用 `ComponentRef`、文本测量使用 `TextLayoutEvent`、触摸标识沿用事件类型、样式构造保留局部可写对象，列表空组件使用 `undefined`。没有切回旧类型或关闭类型检查。 / Adopt RN 0.88 strict types for component refs, text layout, touch identifiers, locally constructed styles and absent list components while retaining strict checking.
- 保留业务页面、项目标识、应用版本、MMKV 命名空间和已有持久化数据，不复制模板演示页或未使用的演示依赖。 / Preserve application screens, identity, version and MMKV storage; omit demonstration screens and unused demo dependencies.

## 保留的工程差异 / Retained project adaptations

实际构建发现上游模板将 `@callstack/repack` 固定为 `5.4.0`，但配套 `@callstack/repack-plugin-reanimated@5.4.2` 的 peer 要求是 `^5.4.2`；其 loader 使用的 `babel-plugin-syntax-react-native` 在 `5.4.0` 中没有导出。项目使用最小兼容补丁 `@callstack/repack@5.4.2`，并在 Webpack 中启用包 exports；这样无需修改 node_modules 或屏蔽编译错误。CLI 自带共享依赖清单与本次 GitHub 提交逐字节一致。 / The template pins Re.Pack 5.4.0 while its Reanimated plugin requires ^5.4.2 and a missing Babel syntax export. The project uses the minimum compatible Re.Pack 5.4.2 and enables package exports, without patching node_modules or suppressing compilation errors. The installed CLI's host manifest is byte-identical to the selected GitHub revision.

**依赖同步例外：** 当前 CLI 的 `sync-deps` 也会将 Re.Pack 降回 `5.4.0`。在上游清单修复之前，如运行该命令，必须在安装前保留 `package.json` 中的 `@callstack/repack: 5.4.2`；其余已有依赖均与清单一致。 / **Dependency-sync exception:** the current CLI sync-deps also downgrades Re.Pack to 5.4.0. Until upstream corrects its manifest, retain the project's 5.4.2 pin before installing after any sync-deps run. All other existing shared dependencies match the manifest.

小程序仍由 `app.json` 的 `./src/index.tsx` 加载，宿主提供 SDK 能力。模板的 `index.js` 新增 `SDKPortal` 是独立原生应用入口；当前不向小程序重复注入宿主，也不将演示用的 `native-appstore` 身份带入项目。因此保留项目 `index.js`，没有引入 `@htyf-mp/rn-sdk` 及其整组原生依赖。 / The host loads `./src/index.tsx` and supplies SDK capabilities. The template's new `SDKPortal` in `index.js` serves a standalone native app. This mini-app retains its entry and does not duplicate the host or adopt the demo identity and native dependency set.

保留项目 Jest 的 Node 环境、图片原生边界和核心测试范围，以及 TypeScript 的 Node 类型。模板中的 AsyncStorage 没有加入应用，持久化仍使用项目专属 MMKV。 / Retain the project's Jest environment, native image boundary tests, test selection and Node types. Storage continues to use the dedicated MMKV instance.

`ios/`、`android/` 与 CocoaPods 锁文件维持本次开始时的状态；本次验证对象是新版 HTYF 宿主加载的小程序资源。先前独立 iOS 调试副本与已安装二进制属于旧工具链记录，不代表 RN 0.88.1 原生构建通过。独立 App 升级仍需同步原生工程、SDKPortal、Pods 和原生依赖并重新构建。 / Native scaffolding and the CocoaPods lockfile retain their initial state. Validation targets the mini-app package for the updated HTYF host. The earlier standalone iOS copy and binary document the previous toolchain; upgrading that standalone app requires its native project, SDKPortal, Pods and native dependencies to be updated and rebuilt.

## 验证 / Validation

更新前：`npm run typecheck` 通过；75 组、537 项现有测试通过。 / Before the update, types and all 537 tests in 75 suites pass.

最终验证完成于 2026-11-04，结果同时记录在 [template-state.json](../.htyf-migration/template-state.json)。GitHub HEAD 复核仍为 `8c6fc84`。 / Final validation completed on 2026-11-04 and is recorded in the state file. GitHub HEAD was rechecked and remains `8c6fc84`.

| 检查 / Check | 结果 / Result |
| --- | --- |
| `npm install --legacy-peer-deps` | 通过，锁定 CLI 0.7.14、RN 0.88.1 与兼容构建依赖 / Passed |
| CLI 共享清单核对 / CLI sharing manifest check | 除必须保留的 Re.Pack 5.4.2 兼容补丁外，其余已有共享依赖均一致 / All existing shared dependencies match except the required Re.Pack 5.4.2 compatibility patch |
| `npm run typecheck` | 通过，未关闭严格类型 / Passed with strict types |
| `npm test -- --runInBand --silent` | 75 组、537 项通过 / 75 suites, 537 tests passed |
| 图片/卡片原生边界 / Image and card boundaries | 2 组、44 项通过，包含四种 fit 和失效事件清理 / 2 suites, 44 tests passed, including fits and retired events |
| iOS / Android 模块解析 / Module resolution | 新 RN exports 与对应 `Platform.ios.js` / `Platform.android.js` 通过 / Passed |
| npm / Yarn 锁文件 / Lockfiles | 全部直接依赖版本相同；1909 个 Yarn selector 无缺失传递依赖，包含别名和其他平台可选包 / Direct versions match; 1909 Yarn selectors have no missing dependency entries, including aliases and optional platform packages |
| 官方 CLI 隔离 iOS 打包 / Isolated official CLI iOS build | 通过，业务 bundle 7,460,224 字节，配置匹配，编译错误 0 / Passed; business bundle 7,460,224 bytes, matching metadata, zero errors |
| 源码保护 / Source preservation | 原 Flutter/Dart 仓库 523 个文件 SHA-256 不变；原生工程不变 / 523 original repository file hashes and native scaffolding unchanged |

隔离打包命令为 `node node_modules/@htyf-mp/cli/src/index.mjs build --non-interactive --project /private/tmp/simple-live-htyf-template-verify-9bzj7ja5 --platform ios`，从项目目录执行。验证包位于 `/private/tmp/simple-live-htyf-template-verify-9bzj7ja5/dist/dist.dgz`，SHA-256 为 `9cc0278d95a3915da9355d15a9592864dc2b3506b57d32448ef68aa656d4be0c`；临时目录可能被系统清理。构建保留上游 Reanimated `jestUtils` 动态 require 的一项警告，没有屏蔽它。 / Run the command above from the project directory. The isolated package path and digest are shown above; the system may remove this temporary directory. The upstream Reanimated jestUtils dynamic-require warning remains visible.

本次开始时项目配置为 `1.0.142`，期间检测到外部并发修改为 `1.0.143`，已保留并按当前 `1.0.143` 重新打包验证；本次模板同步没有修改应用版本。 / The project started at 1.0.142. A concurrent external change to 1.0.143 was retained and the isolated package rebuilt for that version; this template sync did not change the app version.

此次更新没有发布新版本，README 分享链接与持久化二维码保留历史 `1.0.140` 交付。新版宿主中的真机加载、扫码、播放及四平台接口回归仍待验证。 / This update does not publish a release; the README link and durable QR retain the historical `1.0.140` delivery. Device loading, scanning, playback and the four live-site integrations remain pending in the updated host.
