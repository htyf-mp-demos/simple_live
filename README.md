# Simple Live · 红糖云服小程序 / HTYF mini-app

将仓库中的 Flutter Simple Live 客户端迁移到红糖云服 React Native 小程序，目标为 1:1 功能与界面还原。目前迁移进行中，尚未完成整体验收。

A React Native mini-app for 红糖云服, migrating the repository's Flutter Simple Live client toward full visual and behavioral parity. Migration and acceptance are still in progress.

## 预览、分享与使用 / Preview, Share and Use

**2026-11-03 模板同步 / Template sync:** 当前工作树的依赖与小程序构建配置已对齐官方 [`htyf-cli@8c6fc84`](https://github.com/htyf-mp-community/htyf-cli/tree/8c6fc84077470bee05af97d6cf04682a0977c210/packages/cli/_apps_temp_)：CLI 0.7.14、React Native 0.88.1、React 19.3.1。此次同步没有发布版本；下方140分享链接与二维码仍对应历史交付，原生扫码与新版宿主验收待完成。范围与验证见[模板更新记录](docs/htyf-template-update-2026-11-03.md)。 / The working tree's dependencies and mini-app build configuration follow the official template linked above. This sync does not publish a release; the140 link and QR below still describe the historical delivery. Scanning and acceptance in the updated host remain pending. See the update record for scope and validation.

**工作树更新 / Working tree update:** 其他设置的驱动面板手势和关闭时序已继续调整；现有143候选包早于这些修改，尚未重新打包或进行原生交互验收。按当前要求，已直接运行本地 React Native iOS 应用。 / Driver-sheet gestures and dismissal have subsequent working-tree changes; the existing143 candidate predates them. No new package or native interaction acceptance is claimed. The current request runs the local React Native iOS app directly.

**当前本地交付版本 / Current local delivery: 1.0.140 · `plugin_live` · app · iOS**。已生成正式地址配置和资源包，公开入口本次核对仍为 **1.0.138**，尚未上传140。以下链接与二维码编码140，须先部署后才能在真机加载该版本。

The production-URL **1.0.140** package is ready locally. The public endpoint was last checked at **1.0.138**; this session has not uploaded140. The link and QR below encode140 and require deployment before physical-device use.

140修复B站房间7734200连续返回-352时首次进入失败：现有有限重签失败后，尝试一次官方公开房间/主播接口并核对身份；失败时保留原始错误。独立iOS实际请求复现两次-352后自动恢复；主程序首次点击进房成功，直播画面与实时弹幕正常，退出后播放器清理通过。正式包业务SHA与实际运行包一致。507测试/74组、类型、官方iOS构建和二维码解码通过；真机140复测及完整44组验收仍待完成。它同时保留138/139其他设置修正，相关真实手势和系统配置文件验收仍待补。

Version140 recovers room7734200 after repeated Bilibili -352 responses by trying the official public room/anchor endpoints once after bounded signing recovery, validating identity and preserving the original error if fallback fails. Actual native HTTP recovered after two real -352 responses. Main140 opened the room on its first click, displayed video and live chat, and released the player on exit. The release business bundle matches the running bundle exactly. All507 tests/74 suites, types, official iOS packaging and QR decoding pass. Physical140 retesting and full44-group parity remain pending, including138/139 settings gestures and native config-file completion.

[项目预览与分享入口 / Preview and share](https://mp.dagouzhi.com/share?data=%7B%22type%22%3A%22app%22%2C%22entry%22%3A%22.%2Fsrc%2Findex.tsx%22%2C%22version%22%3A%221.0.140%22%2C%22name%22%3A%22SimpleLive%22%2C%22appid%22%3A%22plugin_live%22%2C%22rotate%22%3A%22auto%22%2C%22appUrlConfig%22%3A%22https%3A%2F%2Fraw.githubusercontent.com%2Fhtyf-mp-demos%2Fdemo%2Fmain%2Fv2%2Fplugin_live%2Flatest%2Fapp.json%22%2C%22zipUrl%22%3A%22https%3A%2F%2Fraw.githubusercontent.com%2Fhtyf-mp-demos%2Fdemo%2Fmain%2Fv2%2Fplugin_live%2Flatest%2Fdist.dgz%22%2C%22projectname%22%3A%22SimpleLive%22%2C%22engines%22%3A%222.0.0%22%7D)

![分享二维码 / Share QR](docs/assets/htyf-share-qr.png)

此入口需要红糖云服 App，尚未验收140真机扫码/添加/打开流程。 / This landing page requires the 红糖云服 App; physical140 scan/add/open is pending.

1. 访问[红糖云服官网 / Official website](https://mp.dagouzhi.com)，按官网下载入口安装并打开 App。 / Follow the official site's download entry to install/open the App.
2. 先将 `dist-ios/app.json` 与 `dist-ios/dist.dgz` 发布到下表两个地址，再打开首页扫描入口，扫描上方二维码，按需授权相机。 / First deploy the two files to the URLs below, then open the home scan entry, scan this QR and grant camera access when requested.
3. 等待添加和加载，在右上角菜单确认 **1.0.140**。 / Wait for add/load and confirm **1.0.140** in the upper-right menu.
4. 先打开哔哩哔哩房间 **7734200**，观察首次进入、画面、弹幕和退出；再检查分类、关注、我的、观看记录与设置。 / First check initial entry, video, chat and exit for Bilibili room **7734200**, then Categories, Following, Mine, history and settings.
5. 将分享链接或二维码图片发给其他用户，可按上述步骤添加。 / Share the link or QR image so another user can follow the same steps.

| 配置 / Configuration | 实际值 / Value |
| --- | --- |
| appid / type / version | `plugin_live` / `app` / `1.0.140` |
| appUrlConfig | [Public app.json](https://raw.githubusercontent.com/htyf-mp-demos/demo/main/v2/plugin_live/latest/app.json) |
| zipUrl | [Public dist.dgz](https://raw.githubusercontent.com/htyf-mp-demos/demo/main/v2/plugin_live/latest/dist.dgz) |
| 本地构建产物 / Local artifacts | `dist-ios/app.json`, `dist-ios/dist.dgz` |
| 固定交付归档 / Immutable delivery | `.htyf-migration/deliveries/1.0.140/` |
| 持久化分享图 / Durable share image | `docs/assets/htyf-share-qr.png` |
| 资源包 SHA-256 / Package SHA-256 | `da57dbf4f5c3cd6dac5fdc9c949647f7d4aee28303cc59605dffc81f3e3188d3` |

打包和二维码生成不会上传文件。仅调试独立iOS实例，不进行Android构建。详细证据见[140房间修复记录](.htyf-migration/bilibili-room140-audit.md)及[正式包核对](.htyf-migration/release140-verification.json)。137固定旧包、138/139候选包均保留。

Packaging and QR generation do not upload files. Dedicated iOS simulators only; Android is excluded. See the140 audit and release-verification links above. The137 archive and138/139 candidates are retained.

### 直接运行 React Native iOS / Direct React Native iOS debugging

当前专用模拟器 `Simple Live HTYF 卡片对照 iOS18`（`AB4E10C5-F32B-4620-8EC1-91BE45468080`）已运行独立 React Native 调试应用 `cn.htyf.simplelive.rnlocal`，Metro 使用本机 `127.0.0.1:8089` 并读取本工作树源码。首次启动需自行阅读并确认免责声明。本地调试工程和 Pods 位于 `/private/tmp/simple-live-rn-ios`，构建产物位于 `/private/tmp/simple-live-rn-ios-derived`；这两个临时目录可能被系统清理。 / The dedicated simulator above runs a standalone React Native debug app. Metro serves this working tree on localhost:8089. The isolated native project and build directories under `/private/tmp` may be removed by the system. Review the first-run notice in the simulator.

若当前 Metro 已停止且 8089 未被其他进程占用，可在终端重新启动： / If Metro has stopped and port8089 is free, restart it in a terminal:

```sh
cd /private/tmp/simple-live-rn-ios
PATH=~/.nvm/versions/node/v24.19.0/bin:$PATH node node_modules/@react-native-community/cli/build/bin.js start --port 8089 --host 127.0.0.1 --projectRoot ~/code/htyf-miniapps/apps/dart_simple_live --no-interactive
```

应用已安装后可通过 `xcrun simctl launch AB4E10C5-F32B-4620-8EC1-91BE45468080 cn.htyf.simplelive.rnlocal` 重新打开。此次原生工程在隔离副本中注册 Feather 字体和原版权限描述，并使用 8089；仓库的 `ios/Podfile.lock` 未修改。独立应用没有 HTYF 宿主注入的能力：扫码、宿主权限门控、剪贴板等 SDK 接口不能据此认为已可用。运行记录：[direct-rn-ios.md](docs/direct-rn-ios.md)。 / Launch the installed bundle with the command above. The isolated project registers Feather and points to8089; the repository Podfile lock is unchanged. Host-provided QR scanning, permission and clipboard APIs are not established in standalone mode. See the run record above.

### HTYF 宿主调试（历史） / HTYF host debugging (historical)

从本目录执行，需 macOS、Xcode、iOS 18.5 运行时、已安装的 HTYF 调试宿主及其可用开发 JavaScript 服务。下面的 localhost 地址只用于这台 Mac 上的模拟器，不适用于实体手机。

Run from this directory with macOS, Xcode, the iOS 18.5 runtime, an installed HTYF debug host and its working JavaScript development service. Loopback URLs below are temporary and work only in this Mac's simulator, not on a physical phone.

```sh
npm ci --legacy-peer-deps
npm run build:ios
npm run preview:ios:stage
npm run preview:ios:serve
# 另一个终端 / In another terminal:
npm run debug:ios
```

专用模拟器为 `Simple Live HTYF 调试 iOS18`，UDID `4D0D795C-3C06-4265-B9C1-B7A836CAE851`。启动脚本只操作该实例，不使用 `booted` 目标，也不重启其他项目的开发服务。

The launcher targets only the dedicated simulator above. It never uses the ambiguous `booted` target or restarts another project's development server. Launch-command success must be followed by UI verification.

二维码重建 / Regenerate the share image:

```sh
npm run build:ios
cp dist-ios/qrcode.png docs/assets/htyf-share-qr.png
```

iOS 验收产物隔离输出至 `dist-ios/`；保留现有 8004 开发服务及其 `dist/`。 / Verified iOS artifacts use `dist-ios/`, leaving the active 8004 development service and its `dist/` intact.

使用 `dist-ios/qrcode.png` 分享图；包内 `dist-ios/dist/qrcode.png` 编码的是下载地址。 / Use the share image at `dist-ios/qrcode.png`; the package-internal QR encodes a download URL instead.

## 迁移与验证 / Migration and Verification

完整清单：[44 组功能与页面映射](.htyf-migration/source-inventory.md)。源工程 `simple_live_app`、`simple_live_core` 保持不变，358 个现有文件已做 SHA-256 对比。`htyf` 是外层源码仓库忽略的**独立嵌套 Git 仓库**，修改应在本目录审查。

See the [44-group feature inventory](.htyf-migration/source-inventory.md). The Flutter app and Dart core are unchanged, with 358 existing files checked by SHA-256. This directory is a **separate nested Git repository**, ignored by the outer source repository; review changes here.

- 137默认Toast在声明402×874@3的浅深色/长短文字6对48项检查通过，实际页另8项与触摸穿透通过；正常关闭重开保留日志/SHA/关闭偏好，测试数据已清理。整页/其他密度/逐帧与完整44组仍未完成。 / In137 the declared native Toast specimens pass6 pairs/48 checks plus8 real-page checks and actual pointer penetration; normal miniapp reopen preserves logs/SHA/disabled state, with fixtures cleaned. Whole pages, other densities/animation frames and full44-group acceptance remain pending.
- 导航/平台横滑与保活、卡片、我的菜单和原版声明已有实现，部分页面已在专用模拟器运行；像素对比未完成。 / Navigation, retained swipe pages, cards, Mine and the original notice are implemented; several pages run on the dedicated simulator, with pixel comparison pending.
- 独立 MMKV 命名空间、只读旧 iOS 数据迁移和配置文件导入/导出已实现；迁移不会删除旧文件，重置配置保留关注、标签和历史。 / Dedicated MMKV storage, read-only legacy iOS migration and configuration file import/export are implemented; old files remain intact, and configuration reset preserves follows, tags and history.
- 账号实际验证、扫码轮询、WebKit Cookie 捕获及抖音 ttwid 配置已实现；真实账号确认登录仍待用户侧验收。 / Account verification, QR polling, WebKit cookie capture and Douyin ttwid configuration are implemented; authenticated acceptance is pending.
- 当前74组单元测试、507个用例及严格类型检查通过；官方iOS资源包构建通过，保留Reanimated动态依赖警告。 / The current74 suites/507 tests and strict types pass. Official iOS packaging succeeds with a remaining Reanimated dynamic-dependency warning.
- 关注刷新恢复原版关闭/10 分钟/并发 4 默认值、自动并发 0 和共享工作队列；iOS 1.0.86 已保存 0/20 并发与 90 分钟间隔，实际一分钟定时触发、取消及退出清理通过，测试设置已恢复。WebKit 报告 8 核、原版原生 API 报告 10 核，两者推荐均为 20；核心数字和弹窗细节尚未达到完整视觉一致。 / Follow refresh restores source defaults, automatic concurrency and shared workers. iOS 1.0.86 verifies saved concurrency/intervals, a real timer callback and cleanup, with test settings restored. WebKit reports 8 cores versus the source native API's 10; both recommend 20, while exact CPU text/dialog parity remains pending.
- 标签管理、长按改名、确认后分配到自定义标签或全部、成员及顺序原子保存已实现；iOS 1.0.87–89 验证实际本地关注的分组、移回全部、无障碍排序和重开保留，测试数据恢复为空。取消关注时旧刷新回写的竞态也已修复；真实拖动仍待验收。 / Root-owned tags, confirmed assignment, atomic membership/order and stale-refresh-safe unfollow are implemented. Dedicated iOS verifies real local grouping, return to All, accessible ordering and reopen persistence; fixtures are cleaned. Native drag remains pending.
- 五项关注菜单、七字段文本/文件导入导出已接入。iOS 1.0.92–93 完成无效文本保留、复制粘贴、原生保存并重新选择同一文件、重复导入去重及取消选择；修复 RN FS 书签读取问题，缓存和测试关注/标签已清理。空导入框外框与原版一致；文字、关注行及整页像素仍待对照。 / The five-action follow menu and seven-field text/file transfer are implemented. Native checks cover invalid input, Copy/Paste, Save to Files and re-import, idempotence and picker cancellation. The RN FS bookmark bug is fixed; temporary caches and test follows/tags are cleaned. The empty dialog rectangle matches the source, while text, rows and full-page pixels remain pending.
- 关注页恢复透明过滤按钮、原版空态动画/文案和 48 点头像行，移除自定义卡片和状态胶囊。1.0.96 的三项按钮、动画、头像及平台图标边界对照通过，实际无障碍“设置标签”及取消草稿已验证；文字宽度和真实拖动仍未通过完整验收。 / Following restores source chips, empty animation/text and 48-point avatar rows. Native bounds match for chips, animation, avatar and site logo, and the real accessibility tag action/cancellation works. Text widths and native drag remain unaccepted.
- 关注文本弹窗在 1.0.100 按原版内容自适应：空框 280×320，同一 156 字符文本扩到 322×368；原生三组弹窗/输入框矩形对照通过。超过八行仅内部滚动，内边距点击可聚焦，软键盘下粘贴保持焦点；合成关注、标签和缓存已清理。字体宽度、精确换行和错误提示样式仍待还原。 / iOS 1.0.100 matches source empty/export/pasted dialog rectangles. Nine-line drafts scroll within eight visible lines, decorator padding focuses the input, and Paste retains focus/software keyboard. Test follows, tags and caches are cleaned; exact glyph widths, line breaks and error-toast appearance remain pending.
- iOS 1.0.108 根据原生 Flutter/CoreText 与 AAT 字体表恢复选定 12/16pt 字形宽度：空态和短姓名边界通过既有 1pt 检查，占位文字宽 81.67pt 与原版一致，同文 JSON 七行的横向范围通过。修复富文本重复、主题切换选区丢失及延迟旧选区事件；原生拼音组词、提交后实际导入、键盘下粘贴和八行视口复测通过。输入框中文仍上移约 1.33pt，整页像素和其余状态继续待验收。 / iOS 1.0.108 restores measured regular 12/16pt advances using native Flutter/CoreText and font-table evidence. Scoped empty/name and input horizontal bounds pass; attributed data, theme selection, queued selection events, Pinyin import, Paste focus and clipping are verified. A 1.33pt CJK vertical gap and full-page parity remain open.
- iOS 1.0.111 修复标签编辑时管理列表被卸载、自动聚焦、宽度和安全区偏移，恢复原版面板颜色、边距及新增/删除/关闭图标。空/两行面板和新增/修改弹窗四组原生范围检查通过；短点、650ms 长按、取消及保存改名已实际验证，测试数据清空。延迟整行拖动、编辑器文字位置与完整像素仍待还原。 / iOS 1.0.111 preserves the manager beneath tag editors, matches source dialog bounds/insets and panel styling, and verifies native Add/rename/cancel/save. Four scoped native image gates pass. Delayed row drag and exact editor text/pixels remain open.
- iOS 1.0.114 修正标签编辑文字的 4pt 横向偏移、约 4.3pt 纵向偏移及字体宽度。新增/修改标题、同文输入和弹窗范围检查通过；Unicode 保存重开、取消清空草稿和共享输入选区已复测。278 项测试与严格类型、官方 iOS 构建通过，合成数据清空。延迟整行拖动、中文多行 1.33pt 基线及完整像素仍待验收。 / iOS 1.0.114 corrects measured tag-editor text offsets and widths. Scoped Add/rename ink and geometry gates pass; Unicode persistence, draft cancellation and shared input selection are verified. 278 tests, strict types and official iOS packaging pass. Delayed row drag, multiline CJK baseline and complete pixels remain pending.
- iOS 1.0.117 用 500ms 原生长按确认与独立 Manual 手势替换即时拖动手柄，补齐可变行高、代理/间隙、250ms 落位、边缘滚动和原子顺序校验。原版公开标签管理参考 3 项通过，目标 301/54、严格类型与官方构建通过；实际短按/长按编辑与静态范围检查通过。用户第二次实际长按拖动后，B/A 顺序、过滤栏同步和关闭重开保留已验证，目标 A/B 测试标签已清理。完整阴影/滚动/各状态与其余 44 组范围继续待验收。 / iOS 1.0.117 implements delayed native row reorder and stable atomic ordering. Source reference, 301 tests, strict types and packaging pass. A repeated manual upward drag, synchronized filters and reopen persistence are verified; target fixtures are cleaned. Complete native/pixel acceptance remains pending.
- iOS 1.0.118 恢复设置标签选择器 396pt 卡片、分隔留白、原版单选圆环/确认图标、文字位置和选中项滚动。原版公开入口参考 4 项、目标 305 项测试及严格类型/官方构建通过；All/B 两组选定原生范围检查、遮罩取消、确认后分组更新及移回全部通过，夹具清理后重载仍为空。无障碍 Escape、长列表实际滚动、按压动画、全主题/像素继续待验收。 / iOS 1.0.118 restores source tag-picker layout, radio/check shapes and selected-item scrolling. Four source references, 305 tests, strict types and packaging pass. Scoped All/B native gates and cancel/confirm/filter flows pass; fixtures remain empty after reload. Accessibility Escape, native long-list scrolling, press motion, all themes and complete pixels remain pending.
- iOS 1.0.120 补齐原生无障碍 Escape：编辑器只关闭上层，保留标签管理页；输入草稿、菜单、文本弹窗、选择器和确认框均按取消处理。替换请求使用独立原生身份，旧事件不会关闭新确认框，正常输入不重建输入框。311 项测试、严格类型及官方构建通过，原生指定流程和既有范围图片复测通过；测试数据已清理。实体 VoiceOver 手势/焦点、长列表运动和完整 44 组继续验收。 / iOS 1.0.120 restores native accessibility Escape for covered modal flows, retains the lower manager and discards drafts. Independent request identities protect replacements while retaining inputs during typing. 311 tests, strict types, packaging and scoped native regressions pass; fixtures are cleaned. Physical VoiceOver/focus, long-list motion and full44-group acceptance remain pending.
- 120 后续检查补入原版“部分可见行静止长按自动滚动”参考及目标取消回归，原版 4 项、目标 312 项和严格类型通过；本次仅新增测试、参考和文档，沿用已加载的 120 包。专用模拟器新增的 20 个 HTYFEdge 临时标签保留供手动触控核验，尚未清理；坐标工具报无可用窗口，真实边缘滚动继续待验收。另已执行原版主页设置 4 项参考，T02 实现仍待完成。 / Follow-up checks add the source clipped-row stationary-hold reference and target cancellation regression: source4, target312 and strict types pass. Test/reference/docs-only additions retain the loaded120 package. Twenty owned HTYFEdge tags remain for pending manual touch acceptance after coordinate-tool failures. Source homepage-order settings references also pass4 cases; T02 implementation remains pending.
- 四平台弹幕已共用原版握手、重连与退出策略。iOS 1.0.80 的 B站和虎牙真实断线恢复、重连后心跳、视频实例保留和退出清理通过；B站协议 3 的 Brotli 消息已实际解码。1.0.81 另修复抖音 Cookie 返回对象误作请求头的问题，真实签名、视频/聊天、恢复和返回清理已验证；完整后台与已登录账号验收仍待进行。 / All four danmaku clients share the source connection policy. iOS 1.0.80 verifies real Bilibili/Huya recovery, post-recovery heartbeats, stable video instances and cleanup, including actual Bilibili protocol-3 Brotli packets. iOS 1.0.81 also fixes a Douyin cookie-result envelope bug and verifies its real signature, video/chat, recovery and Back cleanup. Full background and authenticated acceptance remain pending.
- 文字与输入框采用原版固定 1.0 字号缩放，仅限本小程序组件。执行 Flutter 3.47.1 原版 AppStyle 取得 16 组配色基准，288 项色值比较通过；正文及 AppBar 表面色已据此修正并在 iOS 1.0.70 核对。 / Text and inputs use the original fixed 1.0 scale within this mini-app. Executed Flutter 3.47.1 AppStyle provides 16 reference schemes; all 288 color comparisons pass, with corrected body/AppBar colors verified on iOS 1.0.70.
- 系统/浅色/深色主题与八色种子、iOS 动态取色回退、配置导入/重置后的主题刷新已接入。独立 iOS 已验证跨页面生效、系统切换和冷启动恢复；1.0.84 修复后台 WebView 还原旧状态栏样式的问题，系统切换、与系统相反的手动主题及退出恢复均通过原生像素检查。 / System/light/dark themes, eight seeds, iOS dynamic-color fallback and updates after import/reset are implemented. Dedicated iOS checks cover page changes, system appearance and cold-start restoration; iOS 1.0.84 fixes a background WebView restoring stale status-bar styles; native pixel checks cover system changes, forced opposite themes and host restoration.
- 全局/房间定时关闭已接入播放器，包含十秒宽限、延迟、取消、卸载清理和 SDK 关闭失败重试。1.0.64 在独立 iOS 完成一分钟实际倒计时并返回宿主页；1.0.65 另已验证房间编辑、延迟和取消，最终恢复为关闭/60 分钟。 / Global/room auto-close includes a ten-second grace, delay, cancellation, lifecycle cleanup and SDK failure retry. Dedicated iOS 1.0.64 completed a real one-minute countdown and returned to the host; room editing, delay and cancellation pass on 1.0.65, with disabled/60-minute settings restored.
- 视频截图已在 iOS 1.0.67 使用有限照片权限保存真实 1920×1080 PNG，并核对相册文件及临时文件清理。 / iOS 1.0.67 saves a real 1920×1080 PNG with limited photo access; the album asset and temporary-file cleanup are verified.
- 搜索页按原版重建房间/主播模式、平台懒请求和结果保活；真实斗鱼结果与抖音主播限制已验证。 / Search restores room/anchor modes, lazy platform requests and retained results, with real Douyu results and the original Douyin anchor limitation verified.
- WebDAV 原版 ZIP 备份、恢复选项和手动局域网发送已实现并通过本机 iOS 协议测试。SignalR 已完成真实握手，原服务 CreateRoom 返回服务器异常；按用户要求保留原地址，跨端房间验收 pending。自动发现/本机接收、播放器部分操作、其余原生弹层和完整页面验收仍未完成；B站 HLS 灰屏仍待解决。 / Original-format WebDAV ZIP backup/recovery and manual LAN sending pass local iOS protocol checks. SignalR handshakes, but the original service fails CreateRoom; its address is retained by request and cross-device room acceptance is pending. LAN discovery/receiving, some player operations, remaining overlays and full page acceptance remain unfinished; Bilibili HLS corruption remains pending.

```sh
npm test -- --runInBand
npm run typecheck
```

详见 [核对报告 / Parity report](.htyf-migration/parity-report.md) 与 [未完成项 / Migration gaps](docs/htyf-migration-gaps.md)。

## 支持平台与工程结构 / Platforms and Structure

沿用现有的哔哩哔哩、斗鱼、虎牙、抖音 API 和弹幕实现；每个平台的真实数据、播放与账号状态仍需逐项回归。

The existing Bilibili, Douyu, Huya and Douyin APIs/danmaku implementations are retained. Real-data, playback and account behavior require per-platform regression testing.

| 路径 / Path | 内容 / Purpose |
| --- | --- |
| `src/index.tsx`, `src/router` | HTYF 入口与 React Navigation / Entry and routing |
| `src/pages` | 页面与直播播放器 / Screens and live player |
| `src/pages/home/core` | 站点 API、模型与弹幕 / Site APIs, models and danmaku |
| `src/services` | 关注、历史、设置与分页 / Following, history, settings and pagination |
| `app.json`, `webpack.config.mjs` | HTYF 元数据与构建 / Metadata and build |

Node >=22.13.0；React Native 0.88.1、React 19.3.1。保留现有工程架构，使用官方 CLI 0.7.14 的非交互构建，对应上游文档中的 RN-0.86-2.3.0 宿主。`--legacy-peer-deps` 用于构建工具的 TypeScript peer 声明；兼容性须由实际检查验证。

Node >=22.13.0, React Native 0.88.1 and React 19.3.1. The existing architecture is retained with official CLI 0.7.14 non-interactive builds, targeting the RN-0.86-2.3.0 host named by upstream. `--legacy-peer-deps` accommodates build-tool TypeScript peer declarations; actual checks determine compatibility.

## 既有版本截图 / Previous Version Screenshots

以下是迁移前既有 HTYF 版本截图，不是本次 1:1 验收证据。 / These show the previous HTYF implementation, not parity evidence for this migration.

| 首页 / Home | 分类 / Categories |
| --- | --- |
| ![Home](docs/IMG_0782.PNG) | ![Categories](docs/IMG_0780.PNG) |

| 直播间 / Live room | 我的 / Mine |
| --- | --- |
| ![Live room](docs/IMG_0783.PNG) | ![Mine](docs/IMG_0781.PNG) |

## 参考与声明 / Attribution and Notice

基于 [Simple Live / dart_simple_live](https://github.com/xiaoyaocz/dart_simple_live) 的源码与行为进行移植，非官方发行版。原项目为 Flutter，本目录为红糖云服中的 React Native 小程序。仅供学习交流、科研等非商业用途；遵守原项目许可、直播平台服务条款及红糖云服规则。

This unofficial port follows the source and behavior of Simple Live. The original is Flutter; this directory is a React Native mini-app for 红糖云服. For non-commercial learning and research; comply with source licenses, platform terms and host rules.

B站协议 3 使用 [brotli.js 2.1.0](https://github.com/foliojs/brotli.js) 的纯 JavaScript 解码器，随业务包打包；沿用该项目及其内含解码器的许可证声明。 / Bilibili protocol 3 uses the pure JavaScript decoder from brotli.js 2.1.0, bundled with its license notices.

后台网页脚本使用现有 WebView 14.0.1，由本小程序队列控制回调、超时及卸载取消，并关闭自动状态栏管理；不修改宿主。 / Background scripts use the existing WebView 14.0.1 with miniapp-owned callbacks, timeout and unmount cancellation, with automatic status-bar management disabled. The host remains unchanged.


122 修复 B站显式 Cookie 与 iOS 宿主共享 Cookie 合并的问题：B站客户端请求使用显式本机账号/设备 Cookie，不修改宿主 Cookie 存储或全局网络默认。原生 Foundation 合成请求头参考、317 项测试、严格类型及官方 iOS 构建通过。121 的签名参数刷新不足以解决用户真机的 -352；122 真机恢复仍待验证。本任务 20 个 HTYFEdge 标签已清理，刷新并重开为空。主页设置拖动 WIP 已保存，未纳入该修复包。

122 isolates explicit Bilibili request cookies from the shared native host cookie store, preserving selected local account/device cookies and global defaults. Offline Foundation characterization, 317 tests, strict types and official iOS packaging pass. The user confirms121 still fails with-352 on the physical device;122 physical recovery remains pending. Twenty owned HTYFEdge tags are cleaned and stay empty after refresh/reopen. Homepage sorting WIP is retained outside the fix build.


124 恢复主页设置的两组整行长按排序、原版48pt行/卡片/图标与14pt说明字距，移除可见上下箭头和成功提示弹窗。334项测试、严格类型及官方构建通过；原版公开页面4项参考、实际原生指定卡片颜色/边界/文字/图标检查通过，真实拖动与重载后的实际导航排序仍待验收。保留宿主原有水印，限定范围检查不代表完整像素一致。122 的B站修正保留，122固定包见下方，真机恢复待用户确认。

124 restores the source whole-row homepage/platform drag lists,48pt rows/cards/icons and14pt heading tracking, removing visible arrows and success alerts.334 tests, strict types, official packaging and scoped native card/color/ink checks pass. Actual touch, reload navigation order and full pixels remain pending. The host watermark remains.122 Bilibili isolation is retained; physical recovery is still unconfirmed.

[122 固定修正版 / Immutable122 package](.htyf-migration/deliveries/1.0.122/dist.dgz)

### 图片状态还原125 / Shared image states125

125 按原版恢复空地址 Logo、透明背景的24pt加载/失败图标及 center 适配；更换地址时替换原生图片身份，隔离旧请求事件。新增16项回归，完整350项/58组、严格类型及官方iOS构建通过。二维码实际解码与125配置一致；125尚未暂存到18766、未加载模拟器、未上传，原生图片状态与完整H03验收pending。124排序页保持等待用户触控；122真机B站恢复仍待确认，不能据此将 -352 标为解决。

125 restores source blank-URL logo, transparent24pt loading/failed glyphs and center fit, replacing native image identity on URL changes to isolate retired events.16 new regressions,350 tests/58 suites, strict types and official iOS packaging pass. The actual QR matches125 configuration.125 is not staged, loaded or uploaded; native image-state and completeH03 acceptance remain pending.124 stays ready for the user touch check; physical122 Bilibili recovery is still unconfirmed.

### 首页卡片静态还原126 / Settled room cards126

126 按实际原版7组参考修正110pt封面、20/17pt标题与主播行、33pt热度渐变、Remix火焰和长文字省略/裁切；卡片保持基础底色，浅色阴影使用原版sigma2.8094、灰色alpha50，深色取消阴影。新增19项回归，完整369项/59组、严格类型、官方iOS构建及原版生成器分析通过。126实际QR/README与固定包一致，尚未暂存、加载或上传；18766仍返回124。原生滤镜类静态存在不代表渲染/性能通过，首次阴影需原生layout事件；原生图片、卡片像素/阴影及按压InkWell仍pending，目前保留整卡透明度反馈。122真机B站恢复与124手势仍待确认，完整44组目标未完成。

126 follows seven executed original-widget cases for110pt covers,20/17pt text rows,33pt heat gradient, original Remix icon, overflow and retained base card color. Light shadows use source Gaussian sigma2.8094/gray alpha50, with no dark shadow.19 new regressions,369 tests/59 suites, strict types, official packaging and source-generator analysis pass. QR/README and the immutable package match126; it is not staged, loaded or uploaded and18766 still serves124. Static native filter presence does not prove rendering/performance; the first shadow needs a layout event. Native images/cards/shadows and source InkWell feedback remain pending, with existing card-opacity feedback retained. Physical122 Bilibili recovery,124 gestures and full44-group acceptance remain unfinished.

### 连续排序动画修复127 / Repeated reorder animation127

用户在124实际拖动时报告原生/JS动画驱动冲突。127将主页两组排序与标签排序的同视图阴影/位移统一使用原生驱动，保留原版250ms时序。原生内核诊断重现旧错误，新驱动连续3轮通过；两项实际组件连续拖动回归先失败后通过，完整371项/59组、严格类型和官方iOS构建通过。另修复Fabric下热度渐变容器裁切文字，独立原生场景已显示完整图标/热度。受控内核与卡片场景不能替代正式页面真实手势、重开保存或完整H03验收。127仅本地暂存和加载，未上传；完整44组继续进行。

The user reports the native/JS driver conflict during actual124 dragging.127 consistently uses native drivers for shadow and position in homepage/platform and tag reorder proxies, retaining250ms source timing. A native-kernel diagnostic reproduces the old error and passes three fixed cycles; two actual-component regressions go red then green. All371 tests/59 suites, strict types and official iOS packaging pass. A Fabric heat-label clipping defect is also fixed and visibly corrected in a controlled native card scene. These diagnostics do not replace production touch, reopen persistence or completeH03 acceptance.127 is staged locally without upload; full44-group acceptance remains in progress.

### 原生空图缩放修正128 / Native blank-logo fit128

128修复原生宽封面中RN center模式裁切Logo的问题，按实际原版Image.asset使用“只缩小、不放大”的居中绘制，保留外框与原图。5项原版实际尺寸参考通过；iOS受控同场景修前Logo墨迹边界偏54px，修后10项指定外框/Logo/文字/底色/阴影边缘检查全部通过，容差不变。当前源码376项/59组、严格类型及官方128包通过。独立场景不是整页/全部主题/图片成功失败/按压反馈验收，完整H03继续pending。127用户确认三次拖动无报错；实际页面重开及重载后关注/斗鱼在前已确认，两组测试顺序经无障碍动作恢复默认，128已确认恢复后的默认首页/平台启动。未上传，公开仍121。

128 fixes RN center clipping on a wide blank cover with source-centered scale-down painting, retaining the outer frame and original bitmap. Five executed source sizing cases pass. Controlled iOS comparison changes the54px logo-ink failure to all10 scoped frame/logo/text/surface/shadow-edge gates passing at unchanged tolerances. All376 tests/59 suites, strict types and official128 packaging pass. This does not accept full pages/themes, network image states or source press feedback; H03 remains pending. The user confirms three127 drops without error, and native reopen/reload proves Following/Douyu order. Test preferences are restored with accessibility actions;128 startup restoration is verified. No upload; the public manifest remains121.

### 图片状态原生对照增补 / Native image-state follow-up

128保持不变，独立原生控件16场景/236项指定检查通过，涵盖浅/深色、蓝/橙色及空图/加载/失败/成功。晚到响应隔离也通过；实际请求跟踪另确认缓存复用和失败重试与原版不同，仍需修复，不能将H03或完整44组标为完成。参见[原生状态验收](.htyf-migration/native-image-state-acceptance-128.json)及[图片请求/缓存后续约束](.htyf-migration/image-request-cache-plan.md)。本轮仅诊断入口、验证与文档变更，沿用128本地包，未上传。

Production128 is unchanged. The controlled native matrix passes16 scenes/236 scoped checks across light/dark, blue/orange and blank/loading/failed/completed states. Late-response isolation passes, while real traces reveal remaining cache-reuse/retry differences that require a fix. CompleteH03 and full44-group acceptance remain pending. This follow-up changes only diagnostic/verification/docs and retains the existing local128 package without upload.

### 本地交付129 / Local delivery129

最终交付复核时dist-ios输出目录缺失、工作配置已为129；固定128与在用128预览哈希一致，未回滚配置。按129重建官方iOS包并保留固定产物，源码与已完成原生矩阵的128相同，没有缓存/重试功能修复。当前分享图实际解码与129配置一致；未上传。

Final delivery inspection finds the disposable dist-ios directory missing and working metadata already at129. Immutable128 still matches its live preview; the working version is preserved. Official129 packaging restores deliverable artifacts with the same product code as tested128. It does not fix the observed cache/retry gaps. The actual shareQR matches129 configuration; no upload.

公开129补充：所有业务代码/配置/二维码条目哈希相同，manifest解析内容相同，ZIP及manifest文本字节不同；这证明公开运行内容一致，不代表本轮执行了上传。主实例129业务包哈希已与本地校对，B站填充首页通过；已请求真机129刷新以核对旧121的-352，答复待定。

Public129 follow-up: business/config/QR entries match exactly; parsed manifest content matches despite different serialized/ZIP bytes. This verifies public runtime content without claiming an upload by this session. The main129 cached business bundle matches local and Home is populated. Physical129 refresh is requested to verify the earlier121 -352 incident; reply pending.

### 图片请求与缓存130 / Image request and cache130

130修复HTTP no-store图片离开后返回重新请求并失败的问题。修前原版请求1次、目标2次；修后同应用返回和明确冷启动均保留成功图片，总计1次。新共享服务保留同URL请求合并、离开后的在途工作、原版原始字节缓存/解码/独立网络回退，并隔离宿主Cookie。404项/61组测试、严格类型、官方iOS包、16组原生画面/236项原容差检查通过。9组协议最终画面通过，其中8组请求数完全一致；持续断线为原版8次、iOS目标6次，严格协议工具仍对此退出1。六组单次调用探针均观察到系统3次请求，因此移除叠加JS重试造成的24次放大。[记录与范围](.htyf-migration/image-request-cache-130.json)。主实例130菜单/业务哈希/首页封面/分类图标通过；源码358文件未改、历史14敏感字段包匹配0、诊断入口包匹配0。固定130、实际解码QR、README及18766对应；公开仍129，未上传。完整H03、44组目标及真机B站恢复仍在进行。

130 fixes cached no-store images disappearing on return: native red shows1 source versus2 target requests; warm return and deliberate cold-host disk recovery now retain the successful image with one total request. Shared requests, pending work, raw-cache/codec/fallback behavior and explicit host-cookie isolation are covered. All404 tests/61 suites, strict types, official iOS packaging and16 native pairs/236 unchanged visual gates pass. All9 protocol final states match;8 request-count cases match exactly. Persistent disconnect remains8 source versus6 iOS target requests, and the strict tool retains exit1 for this difference. Six one-call probes each produce3 native requests; JS retries are removed to avoid24-call amplification. Main130 menu/bundleSHA/Home/category images pass. Source358 is unchanged; historical private matches and diagnostic markers are0. Immutable130, actually decoded QR, README and18766 match. Public remains129 without upload; completeH03/full44-group acceptance and physical Bilibili recovery remain in progress.

### 真机129首页恢复确认 / Physical129 Home recovery

用户直接回复“已更新129，首页正常”，确认此前真机121的B站首页-352在129恢复；此前等待描述保留为历史记录。此为用户报告的一次实际更新/刷新结果，完整1:1验收继续进行，无需重复询问更新结果。证据：`.htyf-migration/bilibili-physical-129.json`。

The user reports updating to129 and normal Home loading. Physical129 recovery from the earlier121 Bilibili -352 is confirmed by this direct human report. Earlier pending statements are historical; no update/refresh question remains open. Full parity work continues.

卡片按压时序与绘制计算参考 Flutter 3.47.1 的 InkRipple/InkHighlight/InkWell；保留其 [BSD 许可声明 / Flutter BSD license](docs/licenses/Flutter.txt)。 / Card press timing and paint math derive from Flutter3.47.1 InkRipple/InkHighlight/InkWell, with its BSD notice retained.
