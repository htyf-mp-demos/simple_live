# 本地 React Native iOS 调试 / Direct React Native iOS debugging

2026-11-01：在专用 iOS18.5 模拟器 `AB4E10C5-F32B-4620-8EC1-91BE45468080` 安装独立应用 `cn.htyf.simplelive.rnlocal`。标准 React Native Metro 0.84.5 监听 `127.0.0.1:8089`，`--projectRoot` 指向此仓库的 `htyf`；调试目标列表实际显示该应用和模拟器，iOS bundle HTTP200 且可通过 JS 语法检查。Flutter 原版与 HTYF 宿主均不承担此次运行。首次启动显示免责声明，首页可见B站直播数据；Feather 搜索图标经原生字体注册后正常显示。

An isolated iOS native shell was built and installed for the current React Native working tree; the standard Metro debugger reports the exact standalone app/device. Initial UI shows the disclaimer with Bilibili content behind it. The user must review the notice.

隔离工程 `/private/tmp/simple-live-rn-ios` 使用当前 `node_modules` 与 `src`，Pods 独立安装，旧锁文件保存在临时工程中；Xcode 输出 `/private/tmp/simple-live-rn-ios-derived`。隔离副本的 AppDelegate 将调试服务设为8089；Info.plist 注册 `Feather.ttf`、照片/相机用途及与原版一致的网络配置。原始项目 `ios/Podfile.lock` 未改。`direct-rn-ios-pod-resolved.log` 与 `direct-rn-ios-build-final.log` 为安装和构建日志；实际截图 `../.htyf-migration/evidence/target/direct-rn-ios-final.png`。临时目录可能清理，需要重建后才能重复上述命令。

This mode does not inject the HTYF host client. The SDK therefore has no host QR scanner, permission gate or clipboard implementation; these flows remain unverified/unavailable in this standalone setup. No full parity claim is implied.
