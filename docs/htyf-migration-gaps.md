# 未完成项 / Migration gaps

目标仍是完整 1:1 还原。仅在独立 iOS 模拟器调试，不进行 Android 构建或验收。

Full 1:1 parity remains the goal. Debugging and acceptance are iOS-only, on a dedicated simulator.

## 本地 React Native 播放器进展

本地独立 iOS React Native 应用已启动，并在真实 B 站直播间验证房间信息、视频和弹幕连接。通过搜索房间号 7734200 实测首次进入可显示画面、连接弹幕，未出现 -352；这次模拟器结果不能代表不同网络或真机均已恢复。首条播放线路可能失败并自动切换；已避免将可恢复的线路错误作为开发版错误提示，全部线路失败时仍提示失败。另一个直播间实测画面启动时短暂花屏，随后恢复；具体成因及真机表现仍需进一步验证。

强制 HTTPS、Wi-Fi／移动网络默认清晰度和后台自动暂停已接入取流流程；旧房间或旧刷新迟到的请求不再覆盖新播放结果，切换房间时也不会展示旧房间的视频。iOS 硬件解码开关及自定义解码器 `no` 已连接 VLC 参数，进入房间时固定该房间的解码设置。独立 iOS 本地视频夹具在默认配置下尝试 VideoToolbox（模拟器无法创建硬解会话，回退 FFmpeg），关闭硬解时跳过该尝试并通过 FFmpeg 播放；[脱敏日志](../.htyf-migration/evidence/target/native-vlc-decoder-20261101.txt)。真机硬解开启效果仍待验证。相关组件回归已覆盖线路切换、清晰度选择、并发请求，以及暂停设置开关、后台往返和定时停止的相互作用。独立 React Native 环境缺少宿主网络状态接口时按原版网络查询失败的默认设置处理；真实移动网络分支及后台暂停的原生往返尚未验证。其余 MPV 驱动选项与目前 VLC 播放器的对应行为仍需补齐和验证。

## 工作树139候选：开关行为 / Working139 switch correction

保留138后，新增原版Flutter3.47.1公开SettingsSwitch/实际SDK painter的隔离框架轨迹：41记录，其中19个正向/反向/长按绘制采样帧由真实共享目标组件逐项比对。修正越过18pt阈值就立即消耗前置位移、快速点击立即画按压反馈、父状态拒绝后误显示已提交值；参考显示拒绝时应回到旧值，已先红后绿修正。最终496测试/73组、类型、官方iOS139候选构建通过，7组UIView绘制349项仍通过，源358不变/私密字段0；137预览/封存与138候选SHA均保持。

原生工具暂时恢复时已通过具名AB窗口收起旧错误日志，之后又报cgWindowNotFound/native pipe closed。无需用户重复旧“收起日志”步骤。没有完成真实开关/驱动操作、配置Save/Copy/Cancel或正式主程序139验证，未将139封存/替换预览/上传。头部声明、动画逐帧与全尺寸、驱动面板滑动关闭和持久化、长日志性能及完整T07/44组仍待验。见[139验证](../.htyf-migration/candidate139-verification.json)和[原版轨迹/修复记录](../.htyf-migration/settings139-motion-audit.md)。

## 工作树138候选 / Working138 candidate

其他设置的驱动常显、完整选项、原版图标/字体/布局、独立链接基线和分字体下划线、Material3开关稳定外观、底部驱动选择面板已接入共享实际组件。6页+1面板自身UIView绘制349检查通过，保留所有失败轮次；489测试/73组、类型和单独官方iOS候选构建通过，源358不变/私密字段0。配置导出严格区分SaveToFiles、一般完成和取消，快照finally清理、并发与错误回归通过。

138尚未封存、替换137预览或发布。CUA原生连接持续关闭；宿主错误日志遮挡的OS截图均未接受。使用宿主已有截图模块获得的UIView子树画面只证明绘制。真实开关点击/拖动/持久化、驱动选择/滑动关闭/动画、配置系统Save/Copy/Cancel/清理和正式主程序138仍pending；长日志性能/末端滚动、其他尺寸和完整T07也未完成。已请求用户在具名AB窗口收起旧错误日志；不重启Simulator、宿主或共享服务。见[候选验证](../.htyf-migration/candidate138-verification.json)和[实现/证据范围](../.htyf-migration/other-settings-presentation-plan.md)。

## 当前证据与下一项 / Current evidence and next work (137)

本地137已封存、加载并重开，479测试/72组、类型、官方iOS构建、358源文件隔离/私密字段0、实际QR/README/18766、原生版本菜单/业务SHA一致。公开配置和ZIP仍129，未上传137。完整44组目标active。

Toast文字落点修正为iOS额外x+1/6pt、y−1/6pt；保留原字号/字重/间距/换行与测量尺寸，逐行绘制以避免整段CJK最大字体行距使最后纯SF行下沉。无字符插入、无宿主全局标志修改。原版4.9.8+10/Flutter3.47.1/AppStyle原生6样本不变。实际共享组件在402×874@3的浅深色/保护/保存/指定8行混合文本6对48项通过（原边缘/字形1px门槛不变，另验证填充色/白色字芯/4角）；正式137清空保护另8项通过且自动消失。真实坐标点击记录child View touchstart1/end1/press1及局部171×20、activeTouches1，证明实际覆盖区点击穿透。仅接受声明样本/静态1px空间掩模，不宣称所有密度、逐帧或原始RGBA完全相等。

正常关闭小程序已证明业务树卸载，重开后日志123B/SHA及关闭偏好保持；清理后自有日志和缓存为空，136本地保存验收文件未触碰。宿主未重启，此证据不等于冷宿主恢复。原有失败图、原版淡出竞态异常、实验及两次诊断污染/观察器不转发问题均保留，未转换为宽泛通过。

下一项：继续其他设置整页的源控件/图标/字号与配置操作Toast及保存结果对齐；再补长日志列表、冷宿主、其余日志流、其他viewport/内容与键盘/逐帧行为。旧卡片拖动归因观察器仍未通过，真机129首次进房的新包复测仍pending。

Local137 passes479 tests/72 suites and exact delivery/source checks. Six declared native Toast pairs pass48 checks, the real page adds8 passing checks, and actual child-View touch start/end/press confirm pointer penetration. Native wrapping/text/measurement are preserved while independent lines restore the original SF-only final baseline. Normal miniapp close/reopen preserves the123-byte log/SHA and disabled preference; owned fixtures are cleaned. Acceptance is bounded to the declared402x874@3 specimens/spatial1px masks, not all densities, animation frames or raw RGBA identity. Other Settings/layout/config feedback, long/cold/nonHTTP logging and full44-group parity remain open. Public129 unchanged; no upload.

## Historical checkpoint136

本地136已封存并在专用iOS加载，公开GET仍129，未上传。476测试/70组、严格类型、官方iOS构建、358源文件基线、实际二维码/README/预览、原生136菜单和业务SHA通过。新增保存结果区分，普通sharedAction不再冒称保存；真正SaveToFiles已在本地HTYFSimpleLive目录生成123B日志，SHA及每字节与原文件一致，临时副本清空。原开关false及应用日志空列表已恢复，本地验收文件保留。

日志保护和保存成功改为小程序根内自动消失Toast。原版精确锁定flutter_smart_dialog4.9.8+10+原AppStyle的4个正常组件场景通过，原生两处真实提示出现/淡出/移除且无可见消息框；浅色两提示bubble边缘1px门槛通过，字形门槛失败（目标约低1px，覆盖也不同），完整视觉未通过。6份原版原生浅深/长短样本已采集。原版在淡出期间连续触发会复用已dispose的OverlayEntry并异常，失败单独保留；目标以完整淡出/间隔期间持有FIFO避免该原版缺陷，正常时序仍与源跟踪一致。

下一项：定位Toast原生字形偏差，在不放宽1px阈值下验证共享实际组件；补齐深色/长文案、真实目标点击穿透、日志重开/长列表、原版其余日志流和其他设置整页图标布局。手势旧观察器归因失效状态不变；真机129首页正常已确认，首次进房恢复的新包真机复测仍pending。完整44组目标保持active。

Local136 passes476 tests/70 suites, strict types, official iOS packaging and original358-file isolation. A real local Save to Files commit preserves all123 bytes and SHA; completion is distinguished from generic share actions. Root Toast normal timings match the locked original widget and real guard/save messages auto-dismiss. Two native bubble bounds pass1px; glyph masks fail and remain open. The original fade-arrival crash is separately reproduced; the target retains queue ownership through removal as a documented safety adaptation. Dark/wrapped native target glyphs, touch-through, long/reopened logs, nonHTTP streams and whole T07/44 parity remain pending. Public URLs still serve129; nothing uploaded.

## Historical checkpoint135

### Checkpoint135 details

本地候选135，公开仍129，未上传。463测试/68组、严格类型和官方iOS构建通过；原生135版本菜单/缓存业务SHA、日志开启/真实HTTP写入/文件大小/保存分享面板取消/清空保护/关闭与清空及关闭后API不重建文件、实际二维码/README/预览/固定包已核对。原偏好false恢复，自有日志与导出缓存为空。完整44组目标仍active。

134指定卡片矩阵已由166/180推进到12对/180项原阈值全过，限定402×874@3、三卡宽、指定长短文字/浅深蓝，不代表任意密度/整页/完整H03。134已补齐房间/弹幕接口一次-352自动重签，135保持该逻辑；真机129首页正常已确认，另一次首次进房错误仍待新包部署复测，真实上游拒绝原因未证明。

下一项应继续日志与原版的实际差异：当前清空保护/成功提示是消息框，原版是非阻塞Toast；还需实际“存储到文件”目的目录完成及字节复核、原生关小程序再开持久化、播放器/弹幕/非HTTP日志及debug页、页面/图标/长列表验收。135原生验证只证明系统面板打开和取消，不能声称目标文件已保存。 另需修正保存完成的判定：Share.sharedAction也可能来自复制等操作，不能据此直接声称“保存成功”。

手势touch136的旧source passed标志已撤销：观察器将后续手势滚动关联到前一指针，目标仅记录向下移动/最终offset0。原始数据保留且acceptanceAudit为INCOMPLETE；先修观察器的指针终态/重叠隔离，再采真实向上滚动取消。用户“两处均已完成”已收，无待回复问题。

本次最初的关机实例、停止18766服务均在确认后仅恢复自有部分；既有8081未重启。冷启动Splash随后自行完成连接，捕捉超时未被当作应用失败。最后版本菜单取消/返回首页未确认，不作恢复成功声明。详见[日志验收](../.htyf-migration/other-settings-logs-135.json)、[135交付](../.htyf-migration/delivery-135.json)、[完整清单](../.htyf-migration/source-inventory.md)。下文保留早期记录，按其版本理解。

Candidate135 is local; public129/no upload.463 tests/68 suites, strict types, official packaging, native135 identity/log flow and decodedQR/README/preview/sealed archive pass within their scopes. Native export destination completion, source Toast/visuals/reopen/non-HTTP logs, repaired real-drag observation and the complete44-group goal remain pending. The originalfalse logging preference and empty owned files/cache are restored. Historical entries below retain their original versions and are superseded only by the explicitly bounded evidence above.

## iOS 运行 / iOS runtime

- 设备 `Simple Live HTYF 调试 iOS18`，iPhone 16 Pro / iOS 18.5，UDID `4D0D795C-3C06-4265-B9C1-B7A836CAE851`；官方 HTYF 调试宿主 2.2.9 (886)。仅复用宿主二进制，未复制其他设备数据。
- 旧黑屏在冷启动指定实例后消失，`MiniAppModal`、`RuntimeView` 和业务组件均已挂载。先前未完成的首次提示 Promise 是与观测一致的解释，但未修改宿主去证明其内部因果；没有绕过提示或修改授权记录。
- 首页、分类、我的、账号、真实登录二维码、官方网页登录页已显示。B站房间详情、真实弹幕与 FLV 画面有运行证据。
- 1.0.63 斗鱼实际视频与弹幕已运行；长时连接曾报 1001 Stream end；1.0.79 定向原生重连、心跳及清理已验证，完整四平台验收仍 pending。此前 B站房间接口曾返回 -352；1.0.80 本次匿名房间成功取得 FLV、协议 3 弹幕与恢复证据，未使用旧凭据。接口长期可用性仍需回归。
- 同房间 HLS 持续灰屏、切换 FLV 后画面正常。原有线路比较器违反比较契约，会反转同优先级顺序；已改为同优先级返回 0，保留服务器顺序和全部备用线路。HLS 原生播放兼容仍待验证。
- iOS 26.5 专用旧实例未返回应用进程，已关闭。未操作其他项目模拟器、未修改宿主源代码或重启共享 8081 服务。

The earlier black screen clears after a cold launch of the dedicated host, and both RuntimeView and business components mount. A stale first-notice promise remains an evidence-consistent explanation rather than a proven internal cause. Home, Categories, Mine, Accounts, real QR/web login screens, room details, live chat and FLV video have runtime evidence. HLS corruption remains pending. Other simulators and the shared development server were left unchanged.

## 数据与弹层 / Data and overlays

已移除 AsyncStorage 运行依赖，使用稳定专用 MMKV ID `htyf.plugin_live.storage.v1`。旧 iOS manifest/MD5 数据文件只读迁入，失败可重试且不删除原文件；测试覆盖并发初始化、旧运行实例写入、损坏数据、磁盘失败、数字字符串、关注/历史保留和屏蔽词。真实旧宿主沙盒迁移仍待验收；观看记录在专用宿主冷启动后、未重新访问直播间时保留原有两条记录及时间戳，原生跨重启持久化已取得证据。

配置备份沿用原版 `type: simple_live`、`version: 1`、`config`、`shield`。iOS 通过系统文件选择器和分享菜单保存 JSON，所选书签经现有 RN FS 安全作用域复制后读取，单次缓存清理。1.0.93 关注文件原生往返通过，配置页面本身仍需原生往返验收。旧 RN 备份若把关注/历史混入 config 会显式拒绝，避免覆盖数据库；旧 RN 导出格式兼容仍需补齐。

账号、声明、其他设置、同步、关注和播放器菜单已使用根树内弹层；解析、播放器消息和其余设置仍有原生 Modal/Alert，需继续替换，并验证键盘、返回和无障碍。

AsyncStorage is removed from runtime dependencies. Namespaced MMKV, read-only legacy migration and atomic configuration import are implemented and tested, and history/timestamps survive a cold host restart before reopening any room; real legacy-sandbox acceptance remains pending. Native document picking/sharing preserves iOS bookmark URIs. Older RN backups containing database records inside configuration are explicitly rejected pending a compatible importer. Remaining native overlays still need migration.

## 账号 / Accounts

真实账号接口验证、失效清理、断网保留与重试已实现；不再把任意 Cookie 保存视为登录成功。扫码状态机覆盖加载、未扫描、已扫描、失效、失败、重试、离开取消和并发请求；二维码为本地 JS 编码，不经过第三方二维码服务。WebKit Cookie 捕获使用宿主已配置的 Nitro Cookies 1.2.1，仅处理 B站域。抖音可配置/清除 ttwid，并接入站点请求。

真实账号扫码确认、网页登录完成、HttpOnly Cookie 捕获、账号切换及抖音配置需用户凭据验收；未输入、传输或伪造任何用户登录信息。旧代码内嵌的 B站账号 Cookie 已移除，新包需继续按凭据字段扫描；历史提交中的会话若仍有效需在平台撤销。

Account verification and QR/web login are implemented. Real authenticated acceptance, HttpOnly capture, account switching and Douyin configuration remain pending. No user login information was entered. A pre-existing embedded Bilibili session was removed; historical sessions should be revoked if still valid.

## 完整功能和视觉 / Remaining features and visuals

完整范围见 `.htyf-migration/source-inventory.md`。同步已补齐原版房间/SignalR、WebDAV ZIP 备份恢复、手动局域网发送；房间服务真实握手后 CreateRoom 返回服务器异常，原 Flutter 1.11.7 元数据复测相同。用户要求暂用 `https://sync1.nsapps.cn/sync` 并继续其余功能。跨端房间成功、UDP 发现和本机接收仍 pending；临时 WebDAV/LAN 测试服务已关闭。

系统/浅/深主题、八色种子及 iOS 动态色回退已在主要页面生效，跨页、系统切换和冷启动有证据；1.0.84 已修复后台 WebView 的旧状态栏样式覆盖，原生系统切换及相反手动主题的像素检查通过。播放器五种尺寸已经实现，1.0.63 的真实斗鱼视频验证了 4:3 拉伸、横屏铺满及恢复适应；1.0.76–77 已验证普通/全屏共用同一 VLC 原生实例；自动全屏读取消费者及手动退出通过，测试开关已恢复关闭。竖屏全屏方向判断组件回归通过，原生竖屏来源仍待验证。截图已经在 1.0.67 使用有限相册权限成功保存真实 PNG；后台行为、其余设置消费者、拖动排序及其余页面交互仍需补齐。搜索已按原版重建房间/主播模式，真实斗鱼结果、跨平台保留和抖音限制提示有证据，完整四平台与像素比较仍待验收。原版没有搜索历史，已纠正清单误列。四平台真实数据、播放、弹幕、重连/清理与全部状态需逐项回归。图标字体与 Material 主题尚未做像素级比较；用户已明确授权原版声明，首页、我的、外观及声明的原生截图已取得。

Original-format WebDAV and manual LAN sending pass local iOS protocol checks; room handshake works but the original service fails creation and is retained by request. LAN discovery/receiving remain pending. Themes and video scaling are implemented with stated native evidence. Remaining player operations, settings consumers, drag ordering and other interactions remain in scope. Status-bar contrast now passes system/forced-theme native checks in 1.0.84. Screenshot saving passes with limited photo access. Search modes, real Douyu results, retained platform pages and the original Douyin limitation are verified; full four-platform search acceptance remains pending. The original source has no search-history feature. Four-platform playback, danmaku, lifecycle and visual parity still need complete acceptance. The user approved the original disclaimer at action time. Original Home, Mine, Appearance and disclaimer screenshots have been captured on the same dedicated simulator.


定时关闭已补齐全局和房间逻辑、十秒宽限、延迟、取消、房间卸载清理和 SDK 返回 false/异常后的重试；播放时的常亮调用成对持有/释放，仅影响当前小程序。1.0.64 在专用 iOS 验证一分钟真实倒计时，到时出现延迟关闭提示，宽限后小程序卸载并返回宿主页，宿主进程继续运行；全局开关已恢复为关闭，时长恢复为 60 分钟。1.0.65 已验证房间时长编辑、延迟和取消；1.0.66 已核对恢复为关闭/60 分钟。

Auto-close logic is implemented and a real one-minute native countdown returns to the host without terminating its process. Test settings are restored. Native room editing, delay and cancellation pass on 1.0.65; the disabled/60-minute state is verified on 1.0.66.

原版画中画及小窗弹幕选项仅在 Android 提供，非 Android 的 enablePIP 直接返回；已从 iOS 待办纠正，未改变用户指定范围。iOS 后台行为继续验收。

Picture-in-picture and its danmaku preference are Android-only in the source. They are excluded from the user-requested iOS scope; iOS background behavior remains pending.

截图适配使用 SDK 相册权限门控，随后调用宿主共享的 CameraRoll 7.10.2；未修改宿主或原生工程。SDK `saveImageToAlbum(file://...)` 返回失败，所检查的宿主实现将本地文件交给只接受 HTTP 200 的下载器，故改用已有模块直接保存。自动审批拒绝的照片选择器“完成”操作已由用户手动完成，不再阻塞。

The screenshot adapter keeps the SDK photo permission gate and uses the host-shared CameraRoll 7.10.2 for local files. No host/native source was changed. The user manually completed the picker after automatic approval rejected the Done click; this no longer blocks acceptance.

搜索分页：1.0.68 在未滚动时保留 20 条/nextPage=2，未访问平台均未请求；组件回归验证拖动到底部才请求下一页、新查询不继承旧拖动。原生继续滚动验证时，CUA 连续返回 `noWindowsAvailable` 和 ScreenCaptureKit `-3811`，重新绑定与重置会话后仍失败，故下一页的真实手势验收保留 pending。

Search first-page loading is verified on 1.0.68, and component tests cover user-driven paging and query reset. Native scroll/drag acceptance remains pending because CUA returns `noWindowsAvailable` / ScreenCaptureKit `-3811` after reconnection and session reset.

## 检查和部署 / Checks and deployment

53 组 / 276 个测试和严格类型检查通过；iOS 1.0.111 打包成功，Reanimated fallback 动态依赖警告仍保留。分享 QR 已实际解码并需持续与最终配置、README 链接一致。公开地址最近复核返回 1.0.46；本地候选未上传，实体 App 扫码/添加/打开 pending。没有推进“已完成迁移”基线。

All 53 suites / 276 tests and strict type checking pass. iOS 1.0.111 packaging succeeds with a Reanimated fallback warning. The latest public check serves 1.0.46; the local candidate is not deployed. Physical scan/add/open acceptance remains pending, and no completed-parity baseline has been advanced.

## 新取得的原版依据 / New source evidence

固定 SDK 的原版 AppStyle、16 组配色和实际 AppBar/免责声明组件已执行测量，参考文件与生成器保存在 `.htyf-migration/reference/`。修正了正文固定前景和随种子变化的 AppBar 表面色；288 项比较通过，原生 1.0.70 已核对。Header 已按原版实测独立居中，并复用官方字体中的 iOS 返回箭头轮廓。原生对照确认返回箭头边界一致，标题字形中心偏差约 0.17 pt。声明弹层已移至当前小程序根视图，外框与原版同为 x=40/y=167/w=322/h=568，正文上限 400。字体细节、其他页面布局及交互仍未完成全量验收。

Header geometry and the disclaimer outer rectangle now have native source/target evidence. Root-scoped overlays cover navigation and clean up on unmount. Corrected text and seeded surface colors match all 288 comparisons. Text shaping and full source/target pixel parity remain pending.

原版先遇到未签名框架，已用临时 ad-hoc 签名解决；随后遇到 iOS 18.5 的 libswiftWebKit 路径问题，按 [WebKit 官方调试说明](https://bugs.webkit.org/show_bug.cgi?id=293831) 为该原版调试进程设置系统库回退路径后启动成功。用户已在操作时明确授权同意声明；CUA 点击后确认弹窗关闭，并已取得原版页面截图。

The original runs after local signing and the official per-process WebKit simulator workaround. The user explicitly approved disclaimer agreement; CUA closed it through the Agree button. Native source screenshots are now available. Candidate packaging is isolated in `dist-ios/` to coexist with the active 8004 dev service.

## 全屏连续性 / Fullscreen continuity

真实斗鱼对照确认旧版 1.0.75 切全屏时原生标识由 16988 变为 17052。改为稳定视图层级、仅调整布局后，1.0.76 三个阶段均为 20618；1.0.77 的自动全屏及清晰度弹层检查分别保留 31400、35362。退出房间后无挂载 VLC。四项 RoomPlayer 组件回归覆盖反复切换、真实地址变更、竖屏及自动全屏单次应用。当时斗鱼弹幕出现 1001 关闭；1.0.79 已取得定向恢复证据，但完整四平台生命周期仍待验收。

Real native identity checks confirm fullscreen no longer remounts VLC. Saved auto fullscreen, manual exit, picker opening/closing and room cleanup have iOS evidence. Portrait orientation has a component regression; native portrait acceptance and all platform lifecycle checks remain pending. The observed Douyu 1001 issue now has scoped iOS 1.0.79 recovery evidence; full four-platform lifecycle remains in scope.

## 弹幕恢复与会话清理 / Danmaku recovery and session cleanup

1.0.79 将斗鱼接入原版公共策略：10 秒握手、一次主/备尝试、5 秒间隔、最多 5 次重连、收到数据才重置次数。手动断开撤销旧回调；房间刷新后的旧 Promise、屏蔽检查和消息不能再改写当前会话。共用传输层的抖音同步适配恢复状态，签名未完成就退出时不再创建连接。

专用 iOS 原生注入 1001 关闭后，Socket 10 → 11、ready 1 → 2、真实聊天继续，且重连后实际调用原生发送心跳。关闭事件迟到时按原版心跳周期检查状态再恢复；不修改宿主。视频标识始终 47068，离开房间后连接、全部定时器及播放器均已清理，观察器已移除。证据见 `.htyf-migration/danmaku-acceptance.json`。

Douyu recovery and cleanup pass a real iOS fault-injection sequence. Shared transport uses source timing and retry limits, ignores retired asynchronous messages, and cancels work on exit. Bilibili/Huya lifecycle migration and native recovery subsequently pass in 1.0.80. Native Douyin connection/recovery subsequently passes in 1.0.81; full authenticated/background/visual acceptance remains pending.

## B站与虎牙恢复 / Bilibili and Huya recovery

1.0.80 将 B站和虎牙迁入同一传输层，保留原版 60 秒心跳及虎牙 topSid/topSid 入房参数。B站恢复 protover=3，采用固定版本 brotli.js 纯 JS 解码器，无新增原生模块。独立 Node 压缩黄金数据与 browser 导出条件测试通过；原生实际观察到 405 个协议 3 数据包。B站 Socket 13→14、虎牙 15→16 恢复后，真实消息继续、心跳重新发送，视频分别保留原生标识 51800、459390 及相同地址哈希。关闭小程序后连接、全部定时器和 VLC 均清理；调试观察器已撤销。证据见 `.htyf-migration/bilibili-huya-acceptance.json`。

Real iOS fault injection verifies recovery and cleanup for both platforms. The existing player survives reconnect, and actual protocol-3 packets exercise Brotli on the host. Native Douyin recovery subsequently passes in 1.0.81; long-running/background, authenticated and pixel acceptance remain pending.

高频聊天时工具无障碍快照会截断顶部控件；坐标点击遇到 CUA 窗口映射错误，尚未通过房间返回按钮退出的本轮验证。已通过宿主关闭按钮验证清理，未将工具错误认定为产品根因。

## 抖音 SDK 返回值与原生恢复 / Douyin SDK results and native recovery

1.0.80 真实抖音视频与聊天已到达，但 iOS 同时报 RCTWebSocketModule 请求头类型错误；仅记录字段类型后确认 Cookie 为 `{error, data}` 对象。1.0.81 在桥接边界提取字符串，拒绝脚本错误、不缓存无效结果，并移除导入模块时的提前浏览器请求。新增 11 个回归先出现 6 项失败，修复后全部通过；该阶段合计 42 组 / 210 个测试、严格类型检查和官方 iOS 构建通过。

原生复测确认 Cookie、User-Agent、Origin 均为字符串，无同类错误面板；真实 1440×1080 视频及聊天正常。定向断开后 Socket 18→19，真实消息继续、10 秒心跳实际发送，VLC 原生标识 591226 及地址哈希保留。点击房间返回后，连接、全部定时器、播放器和调试观察记录均清理。证据见 `.htyf-migration/douyin-acceptance.json`。账号登录、后台/长时及完整视觉仍待验收。

The actual iOS header error is fixed at the SDK result boundary. Native fault injection verifies Douyin signing, real playback/chat, recovery, post-recovery heartbeat, stable video identity and Back cleanup. Credentials and raw chat were not recorded. All four platforms now have scoped native recovery evidence across 1.0.79–81; full authenticated, background and visual acceptance is still incomplete.

补充：抖音 1.0.80 切到“设置”后无障碍树可见返回，1.0.81 直接在聊天页点击返回均成功。B站/虎牙高频聊天截断顶部快照的工具限制保留，未认定为返回功能故障。

## 状态栏与后台网页 / Status bar and background scripts

修复前 1.0.81：系统浅色切深色后，RN 栈已为 light-content，但时间区域亮色像素为 0。原生断点查到 RNCWebViewImpl 的全屏视频窗口通知处理器写回创建时保存的 darkContent。仅重新压栈、重复提交或改为 default 都未通过真实切换，未保留这些尝试。

1.0.84 的两个抖音网页脚本改由当前小程序的 WebView 执行，保留真实 Cookie/签名回调，所有本小程序网页关闭 autoManageStatusBarEnabled。无需新增原生模块、修改宿主或轮询抢占状态栏。队列覆盖单次完成、Unicode、超时、旧消息及卸载取消。真实抖音视频/聊天通过，脚本完成后无挂载网页。使用网页后系统切深色亮色时间像素 943；切回浅色、系统浅色下手动深色、系统深色下手动浅色及退出恢复均通过同一像素判定。最终跟随系统/蓝色/动态关闭与系统浅色已恢复。详见 `.htyf-migration/statusbar-acceptance.json`。

The native trace identifies WebView window notifications restoring a stale saved status-bar style. Miniapp-owned script WebViews disable that behavior while preserving the real Douyin browser flow. System and opposite forced-theme native contrast checks pass; browser, socket, timers, player and status entries clean up on exit. No host/native patch or new dependency was required. Other iOS versions, full background and whole-page visual acceptance remain pending.

## 关注刷新与 CPU / Follow refresh and CPU

1.0.86 已验证共享刷新队列、默认关闭/10 分钟/并发 4、自动 0 与 1–20 手动值、最新过滤模式订阅。专用 iOS 的自动/20 并发和 90 分钟保存通过；实际一分钟计时触发、开关取消、退出沙箱清空和重开设置恢复有证据。完整关注列表/标签/排序/导入导出原生流程仍待验收。

CPU 使用已有 WebView 的本地内联 HTML 获取 hardwareConcurrency；本模拟器 WebKit 返回 8，原版原生 API 返回 10，当前推荐都为 20。精确 CPU 文本不一致，其他设备的推荐也可能不同；未伪造原生核心数。1.0.85 的 URI 空白页崩溃已在 1.0.86 修复，仍需继续核对并发快捷项、选中图标、自定义字段和弹层几何。

Follow refresh/settings and a real owned timer callback pass scoped native acceptance, with false/10/4 restored across reopen. Full following/tag/import/export/reordering and pixel checks remain pending. WebKit reports 8 cores versus the source native API's 10; both recommend 20 here, but exact CPU count and potentially recommendations on other devices remain a known gap.

## 标签管理 / Follow tags

1.0.87–89 已迁移根树标签管理、长按改名和确认后分配，恢复全部/自定义选择并同步成员和过滤；同一存储快照原子提交，不让失败写入或旧刷新改写当前列表。真实本地关注分组、移回全部、无障碍排序与重开 ID/顺序保持有原生证据，临时标签及关注均已清理。后台取消关注复用旧刷新任务的竞态也已通过实际延迟请求回归修复。

真实拖动仍 pending：CUA 首次拖动后顺序未变，随后出现 noWindowsAvailable 和 ScreenCaptureKit -3811，未证明产品原因；无障碍上移仅证明排序保存。后续五项菜单及导入导出原生证据见下节；关注项布局和完整页面像素仍待验收。空标签名与系统保留名校验比原版添加路径严格，是已记录的行为差异。

Root-owned tag flows and actual local grouping pass scoped iOS acceptance, with all fixtures cleaned. Later follow-transfer evidence is recorded below; native drag and full-page pixels remain pending. The original source remains unchanged.

## 关注导入导出 / Follow transfer

1.0.93 已补齐五项菜单、原版图标轮廓、七字段紧凑 JSON、全列表导出、原子合并和根树文本输入。原生验证无效文本不写入、Copy/Paste、取消草稿、保存到专用 Files 目录后重新选择同一文件、重复导入不重复标签成员、取消系统选择器恢复空闲。RN FS 2.40.3 直接读书签的原生失败已实测并通过安全作用域复制适配修复，配置文件读取共用此边界；不改宿主或添加原生模块。测试关注与标签恢复零，导入/导出缓存为空；专用 Files 目录保留一份 176 字节合成验收 JSON，剪贴板也为该合成文本。

空输入框的原生矩形及底色与原版一致，真实软键盘下操作按钮可见。100版的自适应高度、视口与焦点进展见末节；完整文字、关注行、过滤栏、空页 Lottie、其他主题和整页像素尚未验收。独立只读审查未发现本次作用域内未解决的重要问题，这不代表完整迁移获批。配置页面原生文件往返、旧备份兼容及真实拖动保持 pending。证据见 `.htyf-migration/follow-transfer-acceptance.json`。

The five-action menu and text/file transfer pass scoped native checks, including the real iOS bookmark path, Copy/Paste, idempotence and cancellation. Test follows/tags and temporary caches are cleaned. A synthetic exported file remains in the dedicated Files folder, and the clipboard contains its synthetic text. Empty-dialog bounds/color match the source and keyboard-visible actions remain reachable. Subsequent sizing/focus evidence is recorded below; exact glyphs, whole-page visuals, native configuration transfer and drag acceptance remain pending.

## 关注页视觉与拖动 / Follow visuals and drag

1.0.96 已恢复原版过滤按钮、空动画/文案及48点头像行，去除自定义蓝底/状态胶囊/绿色卡片；时长文案和格式错误回退有回归，无障碍“设置标签”已在原生菜单实际打开选择器并取消。原版控件测量通过；原生三项按钮、最终空动画、头像、平台图标边界子项通过。空态文字和短名称宽度仍分别差约2.33点、3.67点，两项截图检查整体仍不通过，完整文字、长名称内联换行、主题及横屏不能标记完成。

95版真实手柄拖动两次均未改变顺序，本次没有窗口错误，原因尚未证明。原版移动端通过延迟拖动整行排序，当前显式手柄、管理面板字体/图标/布局也需继续还原。不能用已通过的无障碍排序代替手势验收。源与目标的合成关注/标签已清理，目标文件缓存为空。

新原生参考还证明：同一156字符导入文本会把原版弹窗从280撑到322宽、输入框从152增至200高；96版当时固定宽度和程序粘贴高度仍有缺陷；100版已按这两个实际参考修复，并保留关闭、键盘避让、复制快照和原子导入行为。共享文件读取、配置页面往返及其余清单仍按原范围推进。

Native bounds now match for chips, the final empty animation, avatar and site logo; actual accessibility tag selection/cancellation works. Text width differences keep both image checks partially failing. Subsequent text sizing evidence is recorded below; real mobile reordering remains required work, along with full theme/landscape/state coverage. All synthetic follows/tags are cleaned; the source project remains unchanged.

## 文本框后续核对 / Follow text follow-up

1.0.100 的空、同文导出、粘贴三组弹窗/字段矩形与原版重合；九行草稿在224点字段/192点视口中每次只绘制八行，可原生滚动查看首尾。内边距点击聚焦和软键盘下粘贴保持焦点已实际验证。测试关注、标签及两个缓存目录恢复为空，软件键盘已隐藏，硬件键盘设置未改；合成 Files 文件及剪贴板内容保留。

100版当时尚未通过（108版后续范围见下节）：占位文字宽度79.33对81.67点、源与目标精确换行、原版错误 toast、96版空态/姓名字体宽度检查、真正的移动端延迟拖动与管理面板布局、其他状态/主题/横屏和整页像素。三组矩形通过不能替代这些验收。独立审查仅覆盖提取字段及接线，发现的内边距聚焦问题已修复；后续原生发现的键盘回收问题另有失败回归和100版复测。完整263/51及严格类型/官方构建通过，详见 `.htyf-migration/follow-text-layout-acceptance.json` 与 `follow-text-layout-review.json`。

Three scoped rectangle comparisons, eight-row scrolling, decorator focus and keyboard-preserving Paste pass on dedicated iOS. Typography, exact line breaks, error toast, native drag and full44-group parity remain pending.

## 选定字体宽度与原生输入 / Selected font advances and native input

1.0.101–102 的整段 Helvetica/PingFang 替换均未保持原版宽度和 ASCII 换行，已撤销。独立临时 Flutter3.47.1 App 复现原版占位文字/姓名宽度；固定 Skia/HarfBuzz 的 PTEM 缺省与设备 AAT trak 表解释了 UIKit 差异，四个 CoreText 修正宽度与 Flutter 实测相差小于0.00001pt。108版仅对 regular12/16pt 分段适配，保留原始 Unicode。空态/短姓名通过既有1pt边界检查；占位宽81.67pt及同一156字符JSON七行的横向范围通过，三组弹窗/字段矩形继续通过。

富文本改为 iOS 单一 children 通道，原生导出/粘贴156或158字符均只出现一次。主题深浅切换及键盘展开保持0–156选区；producer timestamp 与原生时钟同源的检查拒绝 A→B→A 中排队的旧事件。原生拼音逐键组词 marked=true，提交中文后 marked=false/158字符，未再编辑即导入，实际关注名为 HTYF输入验收中文。应用内粘贴保持焦点；九行草稿的原生无障碍滚动显示1–8和2–9，未宣称触摸拖动滚动通过。所有合成关注/标签及缓存清空，浅色、English US、软键盘隐藏已恢复；临时字体参考 App 已移除。

尚未通过：输入框中文占位及混排行的墨迹基线上移约1.33pt，单独垂直检查明确为 false；精确字形/全部 Unicode、其他字号字重/状态/主题/横屏、整页像素、原版错误 toast、移动端延迟排序和管理面板仍待处理。历史96/100失败证据保留。独立限定复核最终无新增问题（26/3及严格类型通过）；主流程269/52、严格类型及官方108构建通过。详见 follow-font-acceptance.json 与 follow-font-review.json，不能据此标记完整44组迁移完成。

Native evidence now supports the selected regular12/16pt horizontal correction and actual attributed-input behavior. CJK baseline differences of about1.33pt and whole-page/state coverage remain explicitly unaccepted. Candidate108 is local; public deployment and physical QR acceptance are still pending.

## 标签面板和编辑器 / Tag manager and editor

1.0.111 将原版管理面板保留在新增/改名编辑器下层；取消只关闭编辑器，不提交草稿或丢掉列表实例。面板恢复 source surfaceContainerLow、16点行/分隔线边距、原版 Material/Remix 轮廓及已测 regular16字距。编辑框按原版为280×158，字段248×48，安全区中心Y451，未自动聚焦；实测双54%遮罩与下层面板颜色匹配。空与两标签面板、新增与预填修改框四组范围图片检查通过，旧108图检查明确失败。

原生短点不编辑，650ms名称长按打开预填；取消 HTYFDiscard 后原名保留，B改为C保存后列表与过滤标签均更新。原版和目标的全部合成标签、关注及缓存恢复为空。原版 AX setValue 不更新控制器的工具差异已被确认，误建的空测试标签也已清理。原版原生Up动作可排序，但同一次 CUA drag 在原版也不改变顺序，且工具没有拖动前按住时长参数；不能据此断言业务根因，也未用无障碍动作代替触摸验收。

限定审查发现共享280宽度误伤设置标签选择器，111以独立宽度修复：编辑器280；选择器内容偏好300，加32padding并受40边距约束。三视口回归先2失败再通过；最终276/53、严格类型及官方111隔离构建通过，没有宣称再次独立复核。单元测试使用弹层边界替身的覆盖限制仍保留；审查者临时真实Provider试验与本次实际宿主流程均未发现生命周期缺陷。

仍未通过：原版500ms整行延迟拖动、邻项/代理动画、边缘自动滚动；当前显式手柄仍存在。编辑器同文B墨迹目标x90.67/y437/宽82.67，对照94.67/432.67/85.33，需继续修正4点横向、4.33点纵向及字距差；18pt标题宽差2.33点。完整选择器、VoiceOver、键盘布局、全部主题/横屏/像素和其他44组功能继续待验收。详见 follow-tags-acceptance.json、follow-tags-review.json 和 follow-tags-plan.md。

The four native checks establish the stated tag-manager/editor bounds and colors only. Exact editor typography and delayed touch reorder remain required, alongside the full inventory. Candidate111 remains local and undeployed.

## 标签编辑文字增补114 / Tag editor text correction114

原版公开编辑弹窗在隔离Flutter3.47.1副本执行通过，字段77/414/248/48、RenderEditable93/426/216/24。Material3描边的4pt inputGap解释横向差异；112保留UIKit段落24行高时文字y437，113只移除单行段落行高即y432.333，与源432.667相差0.333。18pt固定中文标题复用AAT修正，新增和修改的标题/同文输入边界检查均通过既有1pt容差；完整像素、选择器及全部字体不据此验收。

114共享富文本输入保留单通道、ref、自然光标和原生text/count/producer-time/revision选区保护。审查无Critical/Important，Minor defaultValue第二通道在一轮修复中以失败回归封住；无第二次独立审查声明。278/53、严格类型与官方隔离构建通过。Unicode标签实际保存、关闭重开、取消原生键盘草稿通过；标签0/9与共享多行0/156的主题/软键盘选区保持有原生证据。原有空/同文多行矩形和横向检查复测通过；中文纵向1.333pt仍失败。源/目标合成数据与缓存均清空，宿主/原版未重启。分享配置/QR匹配114，但公开仍1.0.46，候选未部署。

TaskB延迟整行拖动/代理/自动滚动、完整picker/字体/像素、VoiceOver及其余44组功能继续待处理。旧111文字差异记录是历史失败，已被本次限定检查补充，不能推导整个F02完成。详见tag-editor-acceptance.json及tag-editor-review.json。

## 标签原生重排增补117 / Native tag reorder117

117已移除即时显式手柄，改为500ms原生确认与独立Manual移动。原版公开showTagsManager隔离参考3/3通过，含可变行高、源间隙迟滞、等待期间10pt位移及边缘滚动取消；目标301/54、严格类型、官方iOS构建通过。管理空/两标签、编辑器矩形及同文墨迹范围通过。连续触控首次用户报告与即时AX/截图顺序不一致，正在复核松手状态，两个专用标签暂保留。完整阴影、边缘滚动、多行/大量标签及各状态仍待原生证据；TaskB/F02和完整44组仍未验收。详见tag-reorder-acceptance.json/review.json。

117触控复核结果：用户第二次按指定右侧空白长按/上拖/松手后，AX与截图均为B第1、A第2，过滤栏同步；关闭重开仍保留。仅删除目标本任务A/B后空管理器成立。首次报告/采集不一致保留为历史，不能据此猜根因。本次只验收两条短行上移及重开保存，代理动态像素、下移、边缘滚动、多行/大量项与完整TaskB/F02仍pending。后续原版冷清理发现整数Hive键问题并限定清空两条源任务标签，见original-owned-tag-cleanup-118.json；之前源空UI不足以证明数据库清理。

## 标签选择器增补118 / Tag picker118

118调用原版公开设置标签入口的最终格式化参考4/4通过：402/320/600布局、可变行高、当前过滤初选、index*60/300ms滚动及草稿/确认/取消。目标恢复396pt卡片、16pt分隔区域、300pt列表、56+1pt短行、40pt控制/18pt圆环、Material确认轮廓和16pt字距；原生All/B两组范围、颜色、指定墨迹检查均通过既有容差。305/55、严格类型和官方118构建通过。原生650ms打开、遮罩取消后导出仍All、确认B后分组和导出仅tag更新、B过滤重开初选B、移回All后原分组立即空均验证。测试关注/标签删除并仅重载小程序后仍零，宿主5263保持；原版任务标签整数Hive键遗留已守卫限定清理，冷启动与复制审计均零，原版恢复77696，未访问调试会话或凭据。详见tag-picker-acceptance.json/review.json及original-owned-tag-cleanup-118.json。

新确认差异：原版AX Cancel可关闭选择器，目标同动作无效，InTreeOverlay尚无onAccessibilityEscape；实际遮罩点击可取消。下一步需补齐并验证顶层弹层Escape。原生长列表选中项动画/中断、长名称、按压反馈、全主题/横屏/VoiceOver与完整像素，以及117拖动边缘/下移/取消/代理阴影、现有中文多行1.333pt和其余44组继续pending。限定范围通过不能替代全F02验收。

## 原生无障碍取消增补120 / Native Escape120

120已接通InTreeOverlay/InTreeDialog实际原生祖先的onAccessibilityEscape，保持子控件独立及硬件返回行为。118新增编辑器AX Cancel无效的原生基线复现；120相同动作只关上层并保留下层管理页。有焦点标签/导入草稿取消后重开为空，菜单、导出文本、选择器B草稿和取消关注确认框的原生Cancel均按取消处理；选择器导出全七字段与原合成关注完全一致，确认框Escape后关注仍在，后续正常确认删除成功。All选择器及新增编辑器/保留管理页指定矩形、颜色和墨迹检查通过原容差。

119的JS token虽通过310/56和构建，审查仍复现Fabric排队事件从同一原生目标读取新props而关闭替换请求；119从未staged/加载。新增事件目标回归先1失败/5通过，120用递增请求ID/key和显式编辑/文本请求身份修复，输入/布局/busy变化不重建输入框。限定复查独立37项及严格类型通过；主任务最终311/56、严格类型与官方构建通过。自己的合成关注/B/A删除后刷新为空；宿主5263、原版77696均保持，原版本轮未操作。共享服务与其他模拟器未改。

本轮证明原生AX Cancel方法及覆盖路径的祖先路由，不宣称实体双指VoiceOver手势、完整焦点顺序、所有调用方/忙碌原生场景或完整像素通过。长列表选择滚动、117拖动边缘/下移/取消/长行/阴影、中文多行1.333pt和其余44组继续pending。见overlay-escape-acceptance.json和overlay-escape-review.json。


## 长列表与下一页原版参考增补120 / Long-list and next-page source references120

原版公开showTagsManager在隔离Flutter3.47.1副本的最终格式化参考现4/4通过。新增20行第7行部分裁切场景：视口496.375..874，行832.375..888.375，静止500ms长按即启动边缘滚动；取消后停止且不保存。20ms测试pump采样包含帧/微任务调度，不作为真实原生每毫秒速度标定。目标实际组件在无MOVE的激活后启动滚动，取消后停止命令/不保存的新增回归通过；完整312/56及严格类型通过。首次npm包装命令在输出测试结果前exit139，直接Jest重跑全部通过，原因未证明。仅测试/参考/文档变化，继续沿用已构建/加载120。

专用iOS模拟器通过实际新增/输入/保存建立HTYFEdge01..20，AX共20项及20行基线截图已记录。坐标长按和元素滚动被工具noWindowsAvailable拒绝，ScreenCaptureKit3811及一次内核超时均复核实际状态；没有据此声称触控通过。已向用户请求实际底部停留手势，当前管理面板及20个本任务标签特意保留等待结果，后续须核对保存顺序并清理。本轮未操作原版应用。见tag-long-list-acceptance.json；完整F02仍pending。

同时执行实际IndexedSettingsPage原版参考4/4：320/402/600宽度、两组实际列表1→0拖动、无成功提示弹窗。402宽每组192高/每行48、标题x64、24pt手柄及平台logo已测量。目标现有上下按钮/占位平台图标/额外成功Alert未修改，T02仍待实现；执行范围见indexed-settings-plan.md，不能把原版参考通过当成目标完成。完整44组目标继续active。

The source public manager now passes4 references, including stationary activation of a partly clipped row and cancellation without saving. A new target component-boundary case brings the suite to312/56 with strict types; this does not simulate UIKit touch. The loaded120 product package is unchanged. Twenty owned native tags remain for the requested manual edge gesture after pointer-tool failures. Source homepage settings also pass4 references, defining the next T02 slice while its target implementation remains pending.


## 真机 B站首页 -352 / Physical Bilibili homepage122

用户提供真机首页错误截图，并明确121刷新仍-352；121仅刷新WBI签名参数一次不足以解决该真机症状。该恢复逻辑中的并发key快照缺陷已通过RED回归修正，保留最多一次、同页重签和第二次真实错误。

122另修复确认存在的iOS请求Cookie合并差异：RN0.86 XHR默认withCredentials=true，RCTNetworking先读宿主原生Cookie再addValue显式Cookie；离线Foundation合成值参考实证两套buvid被逗号拼接。BilibiliSite14处HTTP调用改走私有request边界withCredentials=false，继续发送小程序自己选定的账号/设备Cookie，不读写或清理宿主Cookie存储，不改全局axios/网络设置。2项Cookie边界回归先失败、修后通过；最终317/56、严格类型和官方122包通过，实际匿名桌面请求30项，但这不能证明真机根因只有Cookie合并。见bilibili-recommend-122.json及reference/native_cookie_composition.swift。

122本地包/18766预览/实际二维码解码/README一致，原版358文件哈希未改、14历史敏感字段资源包匹配0、opaque书签0。公开manifest现为121，122未由本任务上传，已请用户更新真机122后复测。专用iOS18.5本轮初始关闭，启动后宿主停留启动画面，未显示业务或122菜单；宿主未含根jsbundle、8081不可达及限定日志Connection refused2次仅作为环境证据，不猜测完整根因。共享服务/其他模拟器未改，不能声称原生122首页通过。

20个HTYFEdge本任务标签已逐一清理，刷新/重开管理器0；用户“可以了”没有给出滚动/停止/落点，后续重开仍01..20，因此不足以验收实际边缘运动或保存。T02初始WIP有完整哈希归档，编译路径已恢复原页，待该真机故障处理后继续。完整44组仍active。

Physical121 still returns-352 by user confirmation.122 fixes a proven native cookie-composition defect while preserving explicit account/device cookies;317 tests, strict types, offline Foundation reference and packaging pass. Desktop anonymous30-room success does not prove physical recovery.122 physical re-test remains pending, public manifest is121, and the newly booted dedicated simulator remains at its host splash. Twenty owned tags are cleaned; edge-motion acceptance and T02 remain incomplete.


## 主页设置排序增补124 / Homepage order settings124

已按原版IndexedSettingsPage实际4项参考恢复两组4行、48pt整行500ms长按拖动；共用source-reorder插入/间隙规则和异步确认/ACTIVE/MOVE/UP缓存，与标签管理保持独立滚动编排。首尾仅提供可达的原生无障碍动作，实际平台logo及原版Remix/Material图标替代占位图标；去掉可见上下箭头和额外成功Alert。12pt页面留白、8pt卡片采用仅绘制边框，避免Yoga把全部行内缩1pt。保存按原版逗号字段，成功落位后只写一次；读取失败重试、写失败、取消、后台、卸载和重开有组件回归。

123原生菜单/默认两组顺序已显示，卡片/行/图标检查通过而两段14pt说明各窄6.333pt。124用既有设备字体表SF14=-22/2048、PingFang默认12track21/1000的分字体文字渲染修正，无调宽容差。最终原生indexed-settings-candidate-124.json全部26个指定卡片填充/颜色/图标/文字墨迹边界检查通过，仍保留宿主原有浅色水印，不修改/遮盖图像；不等于完整像素/运动/主题验收。新边界动作回归先RED，最终334/57、严格类型和官方124包通过，原生菜单124及首/中/末行动作已确认。此为作者限定代码复核，没有独立审查通过的声明。

已请求用户在124实际拖动“关注”到“首页”前、“斗鱼”到“哔哩哔哩”前，当前默认排序页保持等待。连续长按再拖动没有工具接口，不能拿AX上下移充当触控证据。原生保存/重开、重载后的实际导航及平台顺序、原顺序恢复仍须接着完成；T02整体继续pending。原版原生静态截图本轮通过记录的进程级Swift路径打开取得，未修改排序/偏好或访问房间；源50576与宿主36422均存在，原版358文件哈希未变。

同时补充122原生恢复证据：宿主先前启动画面随后恢复，菜单122、B站填充和再次首页刷新更新列表已实际确认，未由本任务重启共享8081。用户真机121仍-352，122真机答复仍pending；122固定包保留于deliveries/1.0.122，不因124构建覆盖。124配置/预览/实际QR解码/README一致，公开仍121，未上传；历史14敏感字段包内匹配0、opaque书签0，文件传输缓存0。完整44组目标保持active。

124 restores source homepage/platform whole-row sorting and static layout.334 tests, strict types, official packaging and26 specified native static gates pass; the14pt heading-width regression is repaired at unchanged tolerances. User touch, native persistence/reload order, restoration, complete pixels/themes/motion and fullT02 acceptance remain pending.122 native Bilibili refresh now has runtime evidence, while physical recovery still awaits confirmation. Immutable122/124 packages are kept separately; no upload or source changes.

## 共享图片状态增补125 / Shared image states125

按原版 NetImage 和锁定 ExtendedImage10.1.0（官方归档哈希与原锁一致）还原空URL应用Logo、透明24pt Material加载/失败图标、center适配及可选轴尺寸。网络图按规范化URL更换React子树与原生图片身份，卸载清理旧回调；onLoad成功，onLoadEnd不是成功。实际FastImage8.13.0 JS包装保留，仅原生视图和事件映射作测试边界替身，覆盖当前props分发、行复用、A→B→A、空URL及卸载。首轮8失败/5通过，最终新增16项、完整350/58与严格类型通过，官方125构建通过，沿用既有Reanimated动态依赖警告。原版Logo哈希一致，两图标从实际原版字体提取；Material字体哈希和归档证据见net-image-125.json。

125固定包与实际解码QR、README对应；源358文件未改，历史14敏感字段包内匹配0，扫描723文本文件opaque书签0。公开GET/包HEAD均200、仍121，未上传。18766包哈希仍与固定124一致，未进行模拟器UI操作、暂存或加载125，以保持已请求的124两组真实手势。125原生图片加载/失败/成功几何、缓存和解码状态以及完整H03卡片仍pending，不能以组件替身或打包代替原生验收。122真机B站恢复、124真实拖动/重开/重载排序/恢复也继续pending，完整44组目标active。详见net-image-plan.md与net-image-125.json；不声称独立审查。

125 restores source image placeholders, fit and URL-owned lifecycle;16 new boundary regressions,350 tests/58 suites, strict types and official iOS packaging pass. Exact logo and source font outlines are retained.125 is packaged with verified QR/README but not staged, loaded or uploaded; preview124 remains untouched for the pending two-list touch check. Native image decoding/cache/geometry, completeH03, physical122 Bilibili recovery and124 native ordering acceptance remain pending. The overall goal stays active.

## H03/126 首页卡片静态 / Settled live-room card

在逐文件核对的原版隔离副本恢复FVM4.3.2/Flutter3.47.1 Git6655482ec06e547f90abf8ae7590466f4415978d/Dart3.13.1，保存参考锁未改、复制Dart未改、原仓库358文件未改。原版公开LiveRoomCard/ShadowCard/NetImage最终已格式化生成器7/7通过且分析无问题：320/402/600网格宽142/183/184，卡片167高、封面110、标题20、主播17、渐变33；蓝/橙浅深色与长文字；实际默认主播clip、标题ellipsis。HttpOverrides禁止HTTP，只用本地Logo，无DB/账号/原生会话访问。初始夹具void await、纵向约束及覆盖清理问题修正后才接受最终数据；测试字体不代表原生字形。

目标修正原版Remix ED32火焰14、透明→black87 alpha221渐变、sourceFontRuns14/12及padding/灰色；基础卡色浅f7f9ff/深141218保持，避免随当前种子surface变化。共用ShadowCard以逻辑点SVG Gaussian sigma2.8094/灰alpha50/无偏移/无spread绘制外部阴影，深色无阴影，测量后的滤镜边界留4sigma。首帧需等原生layout，Gaussian输出、光栅、滚动性能尚未实测；安装宿主2.2.9(886)debug二进制中Filter/GaussianBlur类名存在仅为静态证据。当前activeOpacity0.8仍与原版InkWell不一致，已在代码TODO(htyf-parity)标注，下一步必须还原水波纹/高亮、焦点/取消/时序，不能将H03标为完成。

目标首轮13失败/5通过，最终19新增/完整369项59组与严格类型通过；最终源码参考7项、生成器分析、官方126构建通过，保留既有Reanimated动态依赖警告。126固定包及实际QR解码/README对应；18766实际HTTP200/version124且包哈希匹配固定124，未暂存/加载126，无模拟器UI操作。公开仍121，未上传；源358未改、历史14敏感字段包匹配0、731文本opaque书签0。125原生图片、126原生卡片/阴影/性能、完整H03、124真实手势与保存/重载/恢复、122真机B站恢复均继续pending。详见live-room-card-plan.md、live-room-card-126.json及card-reference-environment.json。

Seven executed unchanged-source cases establish the settled card contract;19 new target regressions,369 tests/59 suites, strict types and official126 packaging pass. Target cards restore measured geometry/text/gradient/icon/base colors and logical source Gaussian shadows. Native filter rendering/performance and initial-layout timing remain unverified; retained whole-card opacity still differs from source InkWell, so H03 stays incomplete.126 is packaged with verified QR/README but not staged, loaded or uploaded. Preview124 is confirmed live/unchanged for the pending touch check; physical122 Bilibili and other native acceptance remain pending.


## 127 连续排序驱动修复 / Repeated reorder driver fix

用户报告124真实拖动的native/JS驱动冲突，截图及原因见reorder-driver-127.json。主页/平台和标签代理同一视图的阴影、位移全部统一native驱动，保留250ms源时序与平面结构；2项组件回归先RED同错误后GREEN，完整371/59、严格类型与官方127构建通过。独立iOS18.5真实RN内核复现mixed第1轮后错误，统一native连续3轮通过；受控场景不能替代正式页面真实手势。另将热度渐变改为装饰层、普通View拥有33pt布局，原生受控及实际127首页已看到完整热度文字。

127已暂存18766并实际观察菜单127、B站填充首页和默认两组排序；旧124动画崩溃状态已清除。三次连续真实长按拖动已请求，保持127页面等待。实际保存/重开/重载后的导航与原顺序恢复、完整T02/F02/H03仍pending。源358文件哈希未变，14历史敏感字段包匹配0，744文本opaque书签0；QR/README/固定127包匹配，公开仍121，未上传。122真机B站恢复仍待确认；完整44组目标active。

127 consistently uses native drivers for same-view shadow/position in both reorder proxies. Exact-error component regressions and a native-kernel red/green replay pass;371 tests/59 suites, strict types and official iOS packaging pass. Native127 menu, populated Home and enabled/default settings are observed. The newly requested three-drop touch retry, real persistence/navigation order/restoration and completeT02/F02/H03 remain pending. Controlled diagnostic cycles do not prove production gestures. Immutable127/actual QR/README match; source358 is unchanged, private matches0 and public manifest121, with no upload.


## 128 原生空图对照与127排序复核 / Native blank-image fit and reorder acceptance

用户确认127三次实际拖动均无报错；随后真实原生页显示关注/首页、斗鱼/哔哩哔哩，关闭重开设置仍保留。宿主菜单重载127后默认进入关注，点击首页以斗鱼为首并加载真实数据，证明两项保存生效。用户第三次要求落到首页在前的精确结果未独立观察，不能据回话推断该落点。已用真实无障碍上移动作恢复两个默认顺序，关闭127后加载128，原生菜单128及默认首页/关注/分类/我的、哔哩哔哩/斗鱼/虎牙/抖音均确认。清理用AX动作不算触控证据；完整T02运动/阴影/主题等继续pending。

新增隔离原版iOS卡片参考，直接使用未改原控件/模型/图标/主题，仅无关Site/导航为显式适配，无账号/DB/原版调试会话。原生root0/0/402/874、卡片12/150/183/167、单图212/150/48/48与目标完全相同。发现RN center在宽封面裁切同一Logo，蓝色墨迹边界最大偏54px；128保留外框，居中contain并以原图512限制放大。原版5项实际空图尺寸参考和生成器分析通过；独立目标0.0.4原生对照10项指定外框/Logo/文字/底色/阴影可见边缘检查全部通过，容差不变。范围仅浅蓝blank，非整图全像素/全主题/成功失败加载/缓存/按压/性能验收。原版ExtendedImage默认3次重试和100ms间隔与FastImage的差异还要实测。

目标376/59、严格类型和官方128构建通过；原版358哈希未变，历史14敏感字段包匹配0；实际QR/README/预览/固定128包匹配，公开配置仍121，未上传。物理设备B站恢复仍待确认；完整44组active。证据见reorder-driver-127.json、native-blank-image-128.json和native-blank-card-before/after.json。

127 repeated native dragging no longer crashes by user confirmation; actual changed list order survives reopening and host-menu reload. Defaults are restored and128 native startup/menu/Home are verified. The exact third requested landing was not independently observed.128 fixes a real native blank-logo54px clipping failure; five original-widget sizing cases and all10 scoped native gates pass at unchanged tolerances.376 tests/59 suites, strict types and official packaging pass. FullT02/H03, network-image states/retries/cache, press feedback, physical Bili recovery and full44-group parity remain pending. Source358 stays unchanged; QR/README/preview/immutable128 match, public121/no upload.


## 128 图片状态原生矩阵增补 / Native image-state matrix

保持正式128代码、构建及主实例不变，在第二个专用iOS18.5实例运行真实原版/目标控件。浅/深色×蓝/橙色×空图/加载/失败/成功，共16对原生场景、236项指定外框/文字/颜色/图标及PNG边缘检查通过。每张原始截图核对实际源加载状态、场景/程序像素标记和连续两帧一致；初次深色圆图2px失败已归档，确认是转场残留，修正采集后在原容差通过，未改产品或放宽阈值。限定控件矩阵不是整页、任意内容/尺寸、按压或性能验收。

9项真实单图协议场景最终图形均匹配，晚到A响应没有污染仍加载中的B，B完成及返回A均显示正确；但缓存与重试不一致：同一已加载URL返回时原版总1次请求、目标2次；连接重置原版8次、目标3次；晚到场景返回A原版A+B总2次、目标3次。原版cache分支失败后有第二network fallback，解释404/坏图2次及连接失败两组4次，不能简化为一概重试4次。需要实现目标独立的图片请求/缓存边界并复核这些真实差异，完整H03继续pending。证据native-image-state-acceptance-128.json、native-image-protocol-128.json，下一实现约束见image-request-cache-plan.md。原始源文件仍不改、无Android工作、无上传；整个44组目标active。

Production128 remains unchanged. The real source/target native component matrix passes16 pairs/236 specified checks across two themes/two seeds/four image states. Actor/scene pixel witnesses and consecutive stable rasters reject app-switch artifacts at unchanged tolerances. Nine single-image protocol cases match final visuals, including late-response isolation, but cache reuse and retry policy still differ. Source cache/download/decode fallback causes2 failedHTTP/codec requests or two4-attempt transport groups; target traces differ. A source-equivalent target image request/cache seam remains required. Controlled visuals do not accept completeH03/pages/press/performance or the full44-group goal. No upload or original-source changes.


129交付增补：产品源码自128构建后无变化，dist-ios缺失而工作配置已129，保留配置重建官方129、固定包/QR/README/18766对应。主实例原生菜单129、缓存业务包SHA和填充B站首页已确认。公开配置也已129，业务包/配置/二维码条目逐字节一致，manifest解析内容一致但文本序列化/ZIP字节不同；本轮未执行上传。真机129复测已请求，旧121的-352仍未验收。16/236原生矩阵和9项协议最终图形通过不等于缓存/重试通过，后续仍须修复这些实际差异；完整44组active。见delivery-129.json、native-runtime-129-package.json及public-package-129-content-comparison.json。

129 repackages the unchanged128 product after missing output/current129 metadata is found. Native129 menu, exact cached business SHA and populated Home pass. Public129 business/config/QR bytes match; parsed manifest semantics match despite different serialized/archive bytes. No upload by this session. Physical129 recovery remains pending. Cache/retry differences still require implementation; full44-group acceptance remains active.
## 图片缓存130增补 / Image cache130 follow-up

130以真实iOS同应用切换构建缓存失败回归：success-once首次返回PNG、以后404，原版返回后继续显示图片且请求总数1，129重复请求变失败且总数2。允许HTTP缓存的控制组双方均1次。新增共享请求/原始磁盘缓存服务，缓存后由原生解码并用本地URI绘制；保留原版cache-pass与独立fallback、损坏缓存不覆写、在途共享及晚到响应隔离。显式withCredentials:false，目录仅htyf_plugin_live_images，未改宿主Cookie或全局缓存。130同应用返回和明确冷启动后均保持成功/总计1请求；16组原生场景236指定检查、完整404测试/61组、严格类型和官方iOS包通过。

协议9组最终画面一致，8组请求数一致。持续断线原版8次、iOS目标6次保留为适配差异；严格协议脚本仍退出1。六组仅一次JS调用的原生探针（默认、连接关闭、缓存头、编码、fetch、RNFS）均发3次；叠加源四次循环会放大为24次，因此iOS每个cache/fallback pass交由原生重试。Apple说明支持自动重发幂等请求这一机制：https://developer.apple.com/library/archive/qa/qa1941/_index.html 。原生实际解码内存、OS清理磁盘/内存压力、动画图片、响应体中断分类、完整页面性能和按压反馈仍待验，不将PNG场景提升为完整H03或44组完成。

固定130、QR实际解码、README、预览18766及主实例版本/业务哈希对应，B站首页和分类真实图片可见。源358未改、历史14敏感字段匹配0、诊断标记0，未上传，公开仍129。真机129的B站-352恢复仍等待已发送问题的回复。分类页返回首页的最后一次CUA点击报noWindowsAvailable，实际最后已观察分类页；不将该失败操作记录为成功，也不因工具观察超时重启服务。详见image-request-cache-130.json、native-image-protocol-cache9.json和native-image-state-matrix-cache9.json。

130's same-app success-once red changes source1/target2 requests and target failed return to both1/completed, including deliberate cold-host disk recovery. All404 tests/61 suites, strict types, official iOS package and16 native pairs/236 scoped gates pass. Nine protocol final states match, eight wire-count cases match; persistent reset remains source8/target6 as an explicit iOS adaptation with strict tool exit1. Native retry probes distinguish this from JS policy;24-call stacking is removed. Native memory pressure, animated formats, body-transfer classification, page performance and source press feedback remain unaccepted. Main130 identity/Home/category images and local delivery match, source358 is unchanged, private/diagnostic matches are0; public129 and physical Bilibili recovery remain separate pending facts. Full goal stays active.


### 真机129首页恢复确认 / Physical129 Home recovery

用户直接回复“已更新129，首页正常”，确认此前真机121的B站首页-352在129恢复；此前等待描述保留为历史记录。此为用户报告的一次实际更新/刷新结果，完整1:1验收继续进行，无需重复询问更新结果。证据：`.htyf-migration/bilibili-physical-129.json`。

The user reports updating to129 and normal Home loading. Physical129 recovery from the earlier121 Bilibili -352 is confirmed by this direct human report. Earlier pending statements are historical; no update/refresh question remains open. Full parity work continues.


## H03/131 原版卡片按压 / Source card ink feedback

131移除整卡透明度0.8，按实际Flutter3.47.1原版ShadowCard/InkRipple/InkHighlight的10项执行轨迹还原：100ms触发、18pt移动取消、75ms淡入、200ms按压高亮、1000ms扩散、225ms确认扩散、375ms确认消退（末150ms褪色）、75ms取消及原版早取消alpha跳变。水波纹在内容下绘制，各自圆角裁切；不透明封面不随整卡变淡。焦点/悬停50ms、主指针、失效事件与卸载清理有回归；保留Flutter BSD许可。原版10参考/生成器分析、目标436测试63组/严格类型/官方131包通过。

第二专用iOS实例直接运行原版未改控件与目标真实组件。16个浅深色/蓝橙/空图加载失败成功原生场景236项原阈值检查通过；蓝色浅深两组实际按住截图24项指定检查通过，浅色底212/213/215双方一致，深色101/100/103对100/99/102在原1RGB容差内，未放宽标准。CUA观察元素的2500ms真实按住各采到展开图，四次松手各回调一次。用户另确认两处反馈正常无报错；初次人工采样未观测到按住/回调的记录仍保留，不用该失败采样充当通过证据。

主实例实际菜单131、缓存业务包SHA、本地固定包/预览/README/实际解码QR均核对一致；实际首页卡片点击进入对应直播间，视频/弹幕可见，返回后首页恢复。滚动尝试后前台被其他模拟器切换，实际截图仍初始位置，该操作未验收，不能证明触控滚动取消。原版358文件哈希未变，历史14敏感字段匹配0、诊断标记0；公开GET配置/包仍129，未上传。用户已确认真机129首页正常。

源执行时序不等于所有原生中间帧：真实按下起点/ScrollView延迟、运动光栅、触控取消/多指/完整键盘焦点、主题在消退过程中变化、全尺寸/长文字/性能与完整H03仍待验，完整44组保持active。详见source-ink-131.json、native-ink-gesture-actions-10.json、native-ink-main-131.json、delivery-131.json。

131 replaces whole-card dimming with measured source ink under child content. Ten executed source traces,436 tests/63 suites, strict types and official packaging pass. Sixteen native static pairs/236 checks and two expanded held pairs/24 scoped checks pass at existing tolerances; four actual timed presses activate once each on release. Main131 identity/Home→real room→Back and local delivery are observed and verified. The initial unobserved human harness and foreground-raced scroll remain unaccepted. Source358/private0/diagnostic0 checks pass; public129/no upload and physical129 Home recovery are recorded separately. Native onset/intermediate motion/touch cancellation/keyboard/theme transitions/fullH03/full44 remain pending.


## H03/132 消退中水波纹换主题 / Theme changes while ink fades

继续131时，原版实际执行三个held/confirmed/cancelled→深色→浅色轨迹，目标三个ARGB回归全部失败。原版InkWell只更新_currentSplash及现存高亮；确认/取消后的水波纹保留最后RGB，透明度Tween仍保留创建时alpha。132为每个水波纹保存RGB，仅configure中的当前水波纹更新颜色；native responder与SVG层未变。原版最终格式化生成器13项和分析通过，执行JSON与两份测试夹具一致；439项/64组及严格类型、官方132构建通过。

131原生16静态场景236检查、两组展开按住画面24检查、四次松手各一次回调，以及正式首页→直播间→返回证据保留在其原版本。132实际原生菜单、缓存业务SHA、填充B站首页、本地固定包/18766/实际解码QR/README一致；旧131原生证据不重标132，也不视作原生切换主题中间帧通过。源358文件未变、历史14敏感字段包匹配0、诊断标记0，公开GET配置及包仍129，未上传。132菜单已关闭保留首页。用户此前确认的真机129首页恢复不再等待回复。

本轮构建准备读错app.json嵌套字段的一次产物没有暂存、固定或加载，最终使用官方CLI --version1.0.132；固定131仍保持原哈希。初次沙箱原版测试因回环socket被阻止，已在获准端口范围最终通过。131只读代码快照曾匹配Jest，改为.source归档后实际64组全通过，没有排除真实用例。18766无监听且HTTP拒绝连接后只恢复本任务该服务；18767/18769也确认无监听，当前无需它们而保持停止，后续原生诊断需恢复已停止的测试控制器。

原生触控滚动取消/多指、确切起点和ScrollView延迟、扩散/消退中间光栅、键盘焦点/真实主题动画/尺寸变化、全网格和长文字/阴影/性能、完整H03及44组仍pending。图片内存压力/动画格式/响应体中断，以及持续断线源8/目标6的适配差异继续保留。详见source-ink-132.json、native-runtime-132-package.json、delivery-132.json和logs/ink132。

132 fixes a measured feature-color ownership mismatch: only a current splash is recolored; confirmed/cancelled ripples retain their last RGB and creation-time alpha tweens. Three source-derived regressions go red→green, with13 executed source references,439 tests/64 suites, strict types and official packaging passing. Native132 menu/bundleSHA/Home and local QR/README/preview/sealed package match. Native131 static/held/route evidence retains its own version and scope; native theme-motion/touch-scroll/fullH03/full44 acceptance remains pending. Original358/private0/diagnostic0 checks pass, public129/no upload and the user-confirmed physical129 recovery are recorded separately. Only the proven-stopped18766 preview was restored; diagnostic18767/18769 remain stopped until required.


## H03/133 长主播名首行裁切 / Wrapped username first-line clipping

扩展第二专用iOS原生对照到142/183/184点卡宽（源320/402/600网格的卡宽，根视口仍402×874@3）×浅深蓝×长短文字12对。先声明保留原11个门槛并新增逐行字形1px和裁切边界检查，原阈值未放宽。首个短标题字形即失败，原始图和不通过记录保留；继续采集其余独立场景，严格矩阵始终退出1。

另发现实际行为错误：长主播名在窄142卡片中，原版先按词换行再只显示首行，目标numberOfLines1/clip直接填满并横向裁切，墨迹右端436px对原版207px（差229px）。仅取消行数限制的诊断12仍失败；已只读核对其实际缓存包SHA和React属性，排除旧包。最终13将文字放在限定宽度、纵向不受17pt约束的absolute子节点中先完成换行，再以17pt外框裁切，保留完整文本/无障碍标签、167pt卡高及原调用。共享组件回归先1失败/21通过，最终439/64及严格类型、官方133打包通过。

实际13的12场景中用户名墨迹范围12/12、裁切越界12/12通过；用户名字形10/12通过。整个180项仅166通过、14失败（12标题及183/184深色长用户名的字形），整体仍FAIL/exit1。没有通过改阈值、移除失败检查或把旧证据重标为新版本来接受字形。短标题像素的字重/光学字形、渲染抗锯齿及基线/子像素位置仍属候选原因，尚未证明根因。源5个原控件/主题/Logo哈希一致，原仓库358未变；未做Android或原版完整应用VM/账号访问。

固定133、实际解码QR/README/18766一致；主实例原生133版本菜单、业务包SHA和填充B站首页确认。历史14敏感字段包匹配0、诊断标记0，公开配置及包GET200仍129，本轮未上传。最后关闭菜单的CUA因其他项目在前台而保护性停止，无输入；133菜单为最后确认页面，不将关闭失败记作成功。真实触控滚动取消/多指/按下起点、运动光栅、全页面宽度/阴影/性能和完整44组继续pending。详见card-user-clip-133.json、native-card-text-matrix-card11all/card12/card13.json、native-runtime-133-package.json、delivery-133.json、logs/card133及card-width-text-plan.md。

133 restores source word wrapping before first-line clipping, fixing a native229px username extent error on142pt cards. The first prototype still failed under Yoga's17pt measure constraint; the final width-constrained, vertically unbounded text is clipped by a17pt viewport.439 tests/64 suites, strict types and official iOS packaging pass. Twelve native pairs pass all12 username bounds and12 spill checks, but the complete matrix remains166/180 with14 glyph-raster failures and exit1 at unchanged tolerances. Font/antialias/subpixel causes remain unproven; no glyph acceptance is claimed. Native133 identity/Home and QR/README/preview/sealed package match; source358/private0/diagnostic0 checks pass, public129/no upload. The guarded final menu-cancel attempt sends no input to another project;133 menu remains the last observed page. Real touch cancellation, motion, whole pages/performance/H03/full44 remain pending.

## 驱动选择面板手势续作 / Driver sheet gesture follow-up

工作树依据固定 Flutter 3.47.1 官方源码补齐设置选择面板的进出场与手柄拖动：进入250ms、退出200ms、触摸阈值18点；手柄提供无障碍关闭动作。纠正关闭过程接收迟到的手势开始、移动、释放或终止事件时可能停止关闭并留下遮罩的问题。新增组件回归覆盖短拖回弹、半程关闭、快速下甩、关闭过程保留内容、重开、无障碍关闭、18点阈值和延迟事件。完整75组、515项测试、严格类型和格式检查通过；测试使用模拟动画和事件，不能替代真实iOS触摸/逐帧验证。

既有143候选在无障碍及后续时序修正之前构建，不能代表当前工作树；本次按用户要求直接运行本地Flutter iOS应用，没有运行HTYF调试或生成新的可交付包。真实手势、列表滚动与面板拖动的竞争、选项保存、其他设置完整验收和44组整体目标仍未完成。原版应用在专用iOS模拟器运行，首次免责声明等待用户确认。

The working tree adds source-derived sheet motion, 18-point recognition and an accessible handle, and guards late responder events during dismissal. The final component/full suite passes75 suites and515 tests, with strict types and formatting passing. Mocked motion and responders do not constitute actual iOS gesture or frame acceptance. Candidate143 predates the later changes. The user requested direct local Flutter iOS operation, so no HTYF debugging or new delivery package was run; native interaction, persistence and full44-group parity remain pending.
