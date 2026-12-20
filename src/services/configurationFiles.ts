import { readPickedTextFile } from './pickedTextFile';
import { Platform, Share } from 'react-native';
import * as files from '@dr.pogodin/react-native-fs';
import { ConfigurationSnapshot } from './AppDataStore';
import {
  fileActivityOutcome,
  FileActivityOutcome,
} from './fileActivityOutcome';

export interface ConfigurationBackup extends ConfigurationSnapshot {
  type: 'simple_live';
  platform: string;
  version: 1;
  time: number;
}
export interface ConfigurationImport extends ConfigurationSnapshot {
  type: 'simple_live';
  platform?: unknown;
  version?: unknown;
  time?: unknown;
}
export class UnsupportedConfigurationFileError extends Error {
  constructor() {
    super('不支持的配置文件');
  }
}
export function configurationExportFeedback(
  result: FileActivityOutcome,
): string {
  return result.status === 'saved'
    ? '保存成功'
    : result.status === 'cancelled'
      ? '保存取消'
      : '操作完成';
}

/** 原版配置备份协议，数值/布尔/字符串保持 JSON 原始类型，不包含关注和历史。 */
export function createConfigurationBackup(
  snapshot: ConfigurationSnapshot,
  platform: string,
  time: number,
): ConfigurationBackup {
  return { type: 'simple_live', platform, version: 1, time, ...snapshot };
}

let exporting = false;
/** iOS exposes Save to Files through its system sheet. Keep the source JSON
 * name/contract; distinguish a saved file from a generic completed activity. */
export async function saveConfigurationFile(
  snapshot: ConfigurationSnapshot,
): Promise<FileActivityOutcome> {
  if (exporting) throw new Error('正在导出配置');
  exporting = true;
  const directory = `${files.CachesDirectoryPath}/htyf.plugin_live.config-export`;
  const path = `${directory}/simple_live_config.json`;
  try {
    await files.mkdir(directory);
    await files.writeFile(
      path,
      JSON.stringify(
        createConfigurationBackup(snapshot, Platform.OS, Date.now()),
        null,
        2,
      ),
      'utf8',
    );
    const result = await Share.share({
      title: '导出配置',
      url: `file://${path}`,
    });
    return fileActivityOutcome(result, Share.sharedAction);
  } finally {
    try {
      await files.unlink(path);
    } catch {
      /* Preserve the original action/error. */
    }
    exporting = false;
  }
}

/** 从系统文件选择器读取 JSON；iOS 书签经原生安全作用域复制到应用临时目录读取。 */
export async function pickConfigurationFile(): Promise<ConfigurationImport | null> {
  const paths = await files.pickFile({ mimeTypes: ['application/json'] });
  if (!paths.length) return null;
  const data: unknown = JSON.parse(await readPickedTextFile(paths[0]));
  if (
    !data ||
    typeof data !== 'object' ||
    !('type' in data) ||
    data.type !== 'simple_live'
  )
    throw new UnsupportedConfigurationFileError();
  // The original importer ignores version/time metadata. Preserve compatible
  // map payloads, including original files from another platform after consent.
  if (
    !('config' in data) ||
    !data.config ||
    typeof data.config !== 'object' ||
    Array.isArray(data.config) ||
    !('shield' in data) ||
    !data.shield ||
    typeof data.shield !== 'object' ||
    Array.isArray(data.shield)
  ) {
    throw new Error('配置文件格式不正确');
  }
  return data as ConfigurationImport;
}
