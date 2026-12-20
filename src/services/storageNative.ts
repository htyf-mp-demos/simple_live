import { Platform } from 'react-native';
import { createMMKV } from 'react-native-mmkv';
import * as files from '@dr.pogodin/react-native-fs';
import { APP_STORAGE_ID, AppDataStore } from './AppDataStore';
import { readLegacyIOSStorage } from './legacyIOSStorage';

/** 稳定的应用专用 MMKV 实例，业务服务均经此实例读写。 */
export const appStorage = createMMKV({ id: APP_STORAGE_ID });

/** iOS 旧数据导入不加载旧存储模块；只读当前宿主沙盒中已核实格式的文件。 */
async function readLegacy(): Promise<Record<string, unknown>> {
  // 本次验收范围仅 iOS；其他系统旧数据迁移不在本次实现范围。
  if (Platform.OS !== 'ios') return {};
  if (!files.LibraryDirectoryPath) throw new Error('无法定位本地数据目录');
  const support = `${files.LibraryDirectoryPath}/Application Support`;
  const entries = (await files.exists(support))
    ? await files.readDir(support)
    : [];
  const primary = entries
    .filter(entry => entry.isDirectory())
    .map(entry => `${entry.path}/RCTAsyncLocalStorage_V1`);
  const documents = files.DocumentDirectoryPath;
  const current = `${documents}/RCTAsyncLocalStorage_V1`;
  const fallback = (await files.exists(`${current}/manifest.json`))
    ? [current]
    : [
        `${documents}/RNCAsyncLocalStorage_V1`,
        `${documents}/RCTAsyncLocalStorage`,
      ];
  return readLegacyIOSStorage(
    {
      exists: files.exists,
      readFile: files.readFile,
      modifiedAt: async path => (await files.stat(path)).mtime?.getTime() || 0,
    },
    primary,
    fallback,
  );
}

export const appDataStore = new AppDataStore(appStorage, readLegacy);
