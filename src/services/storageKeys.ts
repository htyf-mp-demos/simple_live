/** 沿用原版持久化键名；旧全局存储迁移只读取明确属于本应用的键。 */
export const storageKeys = {
  kFirstRun: 'FirstRun',
  kPlayerScaleMode: 'ScaleMode',
  kSiteSort: 'SiteSort',
  kHomeSort: 'HomeSort',
  kThemeMode: 'ThemeMode',
  kDebugModeKey: 'DebugMode',
  kDanmuSize: 'DanmuSize',
  kDanmuSpeed: 'DanmuSpeed',
  kDanmuArea: 'DanmuArea',
  kDanmuOpacity: 'DanmuOpacity',
  kDanmuStrokeWidth: 'DanmuStrokeWidth',
  kDanmuHideScroll: 'DanmuHideScroll',
  kDanmuHideBottom: 'DanmuHideBottom',
  kDanmuHideTop: 'DanmuHideTop',
  kDanmuTopMargin: 'DanmuTopMargin',
  kDanmuBottomMargin: 'DanmuBottomMargin',
  kDanmuEnable: 'DanmuEnable',
  kDanmuFontWeight: 'DanmuFontWeight',
  kHardwareDecode: 'HardwareDecode',
  kChatTextSize: 'ChatTextSize',
  kChatTextGap: 'ChatTextGap',
  kChatBubbleStyle: 'ChatBubbleStyle',
  kQualityLevel: 'QualityLevel',
  kQualityLevelCellular: 'QualityLevelCellular',
  kAutoExitEnable: 'AutoExitEnable',
  kAutoExitDuration: 'AutoExitDuration',
  kRoomAutoExitDuration: 'RoomAutoExitDuration',
  kPlayerCompatMode: 'PlayerCompatMode',
  kPlayerAutoPause: 'PlayerAutoPause',
  kPlayerBufferSize: 'PlayerBufferSize',
  kPlayerForceHttps: 'PlayerForceHttps',
  kAutoFullScreen: 'AutoFullScreen',
  kPlayerShowSuperChat: 'PlayerShowSuperChat',
  kPlayerVolume: 'PlayerVolume',
  kPIPHideDanmu: 'PIPHideDanmu',
  kBilibiliCookie: 'BilibiliCookie',
  kDouyinCookie: 'DouyinCookie',
  kStyleColor: 'kStyleColor',
  kIsDynamic: 'kIsDynamic',
  kBilibiliLoginTip: 'BilibiliLoginTip',
  kLogEnable: 'LogEnable',
  kCustomPlayerOutput: 'CustomPlayerOutput',
  kVideoOutputDriver: 'VideoOutputDriver',
  kVideoHardwareDecoder: 'VideoHardwareDecoder',
  kAudioOutputDriver: 'AudioOutputDriver',
  kAutoUpdateFollowEnable: 'AutoUpdateFollowEnable',
  kUpdateFollowDuration: 'AutoUpdateFollowDuration',
  kUpdateFollowThreadCount: 'UpdateFollowThreadCount',
  kWebDAVUri: 'WebDAVUri',
  kWebDAVUser: 'WebDAVUser',
  kWebDAVPassword: 'kWebDAVPassword',
  kWebDAVLastUploadTime: 'kWebDAVLastUploadTime',
  kWebDAVLastRecoverTime: 'kWebDAVLastRecoverTime',
} as const;

export const SHIELD_PREFIX = 'DanmuShield_';
export const DATABASE_KEYS = new Set([
  'followList',
  'followTagList',
  'historyList',
]);
const settingKeys = new Set<string>(Object.values(storageKeys));

/** 仅用于只读筛选旧宿主存储，避免复制其他小程序的数据。 */
export function isLegacyOwnedKey(key: string): boolean {
  return (
    settingKeys.has(key) ||
    DATABASE_KEYS.has(key) ||
    key.startsWith(SHIELD_PREFIX)
  );
}

/** 配置的清空/备份与原版 settingsBox + shieldBox 对应，保留关注、标签和历史。 */
export function isConfigurationKey(key: string): boolean {
  return !DATABASE_KEYS.has(key);
}
