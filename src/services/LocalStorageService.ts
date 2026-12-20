import { appDataStore } from './storageNative';
import { ConfigurationSnapshot } from './AppDataStore';
import { SHIELD_PREFIX, storageKeys } from './storageKeys';

/** 保持既有键名和异步接口，所有设置、关注及历史经应用专用 MMKV 读写。 */

export class LocalStorageService {
  private static instance: LocalStorageService;

  static getInstance(): LocalStorageService {
    if (!LocalStorageService.instance) {
      LocalStorageService.instance = new LocalStorageService();
    }
    return LocalStorageService.instance;
  }

  // 存储键名常量
  static readonly kFirstRun = storageKeys.kFirstRun;
  static readonly kPlayerScaleMode = storageKeys.kPlayerScaleMode;
  static readonly kSiteSort = storageKeys.kSiteSort;
  static readonly kHomeSort = storageKeys.kHomeSort;
  static readonly kThemeMode = storageKeys.kThemeMode;
  static readonly kDebugModeKey = storageKeys.kDebugModeKey;
  static readonly kDanmuSize = storageKeys.kDanmuSize;
  static readonly kDanmuSpeed = storageKeys.kDanmuSpeed;
  static readonly kDanmuArea = storageKeys.kDanmuArea;
  static readonly kDanmuOpacity = storageKeys.kDanmuOpacity;
  static readonly kDanmuStrokeWidth = storageKeys.kDanmuStrokeWidth;
  static readonly kDanmuHideScroll = storageKeys.kDanmuHideScroll;
  static readonly kDanmuHideBottom = storageKeys.kDanmuHideBottom;
  static readonly kDanmuHideTop = storageKeys.kDanmuHideTop;
  static readonly kDanmuTopMargin = storageKeys.kDanmuTopMargin;
  static readonly kDanmuBottomMargin = storageKeys.kDanmuBottomMargin;
  static readonly kDanmuEnable = storageKeys.kDanmuEnable;
  static readonly kDanmuFontWeight = storageKeys.kDanmuFontWeight;
  static readonly kHardwareDecode = storageKeys.kHardwareDecode;
  static readonly kChatTextSize = storageKeys.kChatTextSize;
  static readonly kChatTextGap = storageKeys.kChatTextGap;
  static readonly kChatBubbleStyle = storageKeys.kChatBubbleStyle;
  static readonly kQualityLevel = storageKeys.kQualityLevel;
  static readonly kQualityLevelCellular = storageKeys.kQualityLevelCellular;
  static readonly kAutoExitEnable = storageKeys.kAutoExitEnable;
  static readonly kAutoExitDuration = storageKeys.kAutoExitDuration;
  static readonly kRoomAutoExitDuration = storageKeys.kRoomAutoExitDuration;
  static readonly kPlayerCompatMode = storageKeys.kPlayerCompatMode;
  static readonly kPlayerAutoPause = storageKeys.kPlayerAutoPause;
  static readonly kPlayerBufferSize = storageKeys.kPlayerBufferSize;
  static readonly kPlayerForceHttps = storageKeys.kPlayerForceHttps;
  static readonly kAutoFullScreen = storageKeys.kAutoFullScreen;
  static readonly kPlayerShowSuperChat = storageKeys.kPlayerShowSuperChat;
  static readonly kPlayerVolume = storageKeys.kPlayerVolume;
  static readonly kPIPHideDanmu = storageKeys.kPIPHideDanmu;
  static readonly kBilibiliCookie = storageKeys.kBilibiliCookie;
  static readonly kDouyinCookie = storageKeys.kDouyinCookie;
  static readonly kStyleColor = storageKeys.kStyleColor;
  static readonly kIsDynamic = storageKeys.kIsDynamic;
  static readonly kBilibiliLoginTip = storageKeys.kBilibiliLoginTip;
  static readonly kLogEnable = storageKeys.kLogEnable;
  static readonly kCustomPlayerOutput = storageKeys.kCustomPlayerOutput;
  static readonly kVideoOutputDriver = storageKeys.kVideoOutputDriver;
  static readonly kVideoHardwareDecoder = storageKeys.kVideoHardwareDecoder;
  static readonly kAudioOutputDriver = storageKeys.kAudioOutputDriver;
  static readonly kAutoUpdateFollowEnable = storageKeys.kAutoUpdateFollowEnable;
  static readonly kUpdateFollowDuration = storageKeys.kUpdateFollowDuration;
  static readonly kUpdateFollowThreadCount =
    storageKeys.kUpdateFollowThreadCount;
  static readonly kWebDAVUri = storageKeys.kWebDAVUri;
  static readonly kWebDAVUser = storageKeys.kWebDAVUser;
  static readonly kWebDAVPassword = storageKeys.kWebDAVPassword;
  static readonly kWebDAVLastUploadTime = storageKeys.kWebDAVLastUploadTime;
  static readonly kWebDAVLastRecoverTime = storageKeys.kWebDAVLastRecoverTime;

  /** 数据迁移完成前不创建业务页面；失败后可以再次调用重试。 */
  initialize(): Promise<void> {
    return appDataStore.initialize();
  }

  getValue(key: string, defaultValue: number): Promise<number>;
  getValue(key: string, defaultValue: boolean): Promise<boolean>;
  getValue(key: string, defaultValue: string): Promise<string>;
  getValue<T>(key: string, defaultValue: T): Promise<T>;
  getValue<T>(key: string, defaultValue: T): Promise<T> {
    return appDataStore.getValue(key, defaultValue);
  }

  setValue<T>(key: string, value: T): Promise<void> {
    return appDataStore.setValue(key, value);
  }
  removeValue(key: string): Promise<void> {
    return appDataStore.removeValue(key);
  }
  getShieldList(): Promise<Set<string>> {
    return appDataStore.getShieldList();
  }
  addShield(keyword: string): Promise<void> {
    return this.setValue(SHIELD_PREFIX + keyword, keyword);
  }
  removeShield(keyword: string): Promise<void> {
    return this.removeValue(SHIELD_PREFIX + keyword);
  }
  clearShield(): Promise<void> {
    return appDataStore.clearShield();
  }
  exportConfiguration(): Promise<ConfigurationSnapshot> {
    return appDataStore.exportConfiguration();
  }
  importConfiguration(data: unknown): Promise<void> {
    return appDataStore.importConfiguration(data);
  }
  resetConfiguration(): Promise<void> {
    return appDataStore.resetConfiguration();
  }
}
