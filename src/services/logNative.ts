import { Platform, Share } from 'react-native';
import * as files from '@dr.pogodin/react-native-fs';
import { AppLog, isLogFileName } from './AppLog';
import { subscribeHTTPLog } from './httpClient';
import { appDataStore } from './storageNative';
import { storageKeys } from './storageKeys';
import app from '../../app.json';
import {
  fileActivityOutcome,
  FileActivityOutcome,
} from './fileActivityOutcome';

const directory = `${files.LibraryDirectoryPath || files.DocumentDirectoryPath}/Application Support/htyf.plugin_live.logs.v1`;
function filePath(name: string) {
  if (!isLogFileName(name)) throw new Error('日志文件名不正确');
  return `${directory}/${name}`;
}
export const appLog = new AppLog(
  {
    append: async (name, content) => {
      await files.mkdir(directory);
      await files.appendFile(filePath(name), content, 'utf8');
    },
    list: async () => {
      await files.mkdir(directory);
      return (await files.readDir(directory))
        .filter(file => file.isFile() && isLogFileName(file.name))
        .map(file => ({
          name: file.name,
          size: Number(file.size),
          modifiedAt: file.mtime?.getTime() || 0,
        }));
    },
    clear: async () => {
      if (await files.exists(directory)) await files.unlink(directory);
      await files.mkdir(directory);
    },
  },
  {
    platform: Platform.OS,
    osVersion: String(Platform.Version),
    appVersion: app.htyf.version,
  },
);

/** The supported iOS native module has input pickers only. Both actions use
 * the system sheet, including Save to Files, on a flushed owned snapshot. */
let exporting = false;
export type LogExportOutcome = FileActivityOutcome;
export function logExportFeedback(
  action: 'save' | 'share',
  result: LogExportOutcome,
): string | undefined {
  if (action !== 'save' || result.status === 'cancelled') return undefined;
  return result.status === 'saved' ? '保存成功' : '操作完成';
}
export async function exportLogFile(
  name: string,
  action: 'save' | 'share',
): Promise<LogExportOutcome> {
  const original = filePath(name);
  if (exporting) throw new Error('正在导出日志');
  exporting = true;
  const cache = `${files.CachesDirectoryPath}/htyf.plugin_live.log-export`;
  const snapshot = `${cache}/${name}`;
  try {
    await appLog.copySnapshot(name, async () => {
      if (!(await files.exists(original))) throw new Error('日志文件不存在');
      await files.mkdir(cache);
      await files.copyFile(original, snapshot);
    });
    const result = await Share.share({
      title: action === 'save' ? '保存日志' : '分享日志',
      url: `file://${snapshot}`,
    });
    // Copy, AirDrop and arbitrary extensions also return sharedAction. Only
    // the system Save to Files activity justifies the saved feedback; unknown
    // activity providers receive neutral completion feedback.
    return fileActivityOutcome(result, Share.sharedAction);
  } finally {
    try {
      await files.unlink(snapshot);
    } catch {
      /* Keep the original action's result/error. */
    }
    exporting = false;
  }
}

/** Settings import/reset/sync use the same preference. Never intercept host
 * Axios or change its defaults; listener identity bounds one enabled session. */
export function attachAppLogging() {
  let alive = true,
    generation = 0,
    enabled: boolean | undefined;
  let detachHTTP: (() => void) | undefined;
  const configure = () => {
    const ticket = ++generation;
    void appDataStore
      .getValue(storageKeys.kLogEnable, false)
      .then(raw => {
        const value = raw === true;
        if (!alive || ticket !== generation || enabled === value) return;
        enabled = value;
        detachHTTP?.();
        detachHTTP = undefined;
        const ready = appLog.setEnabled(value);
        if (value)
          detachHTTP = subscribeHTTPLog(event => appLog.recordHTTP(event));
        void ready.catch(() => {}); // Log UI reports disk errors; live loading must continue.
      })
      .catch(() => {});
  };
  const unsubscribe = appDataStore.subscribe(configure);
  configure();
  return () => {
    alive = false;
    generation++;
    unsubscribe();
    detachHTTP?.();
    void appLog.setEnabled(false).catch(() => {});
  };
}
