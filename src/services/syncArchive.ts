import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  allSyncData,
  parseAccount,
  parseFollows,
  parseHistory,
  parseSettings,
  parseShield,
  parseTags,
  record,
  SyncData,
  SyncSelection,
} from './syncData';

export const archiveFiles = {
  follows: 'SimpleLive_follows.json',
  tags: 'SimpleLive_Tags.json',
  history: 'SimpleLive_histories.json',
  shield: 'SimpleLive_blocked_word.json',
  account: 'SimpleLive_bilibili_account.json',
  settings: 'SimpleLive_Settings.json',
} as const;

/** 六个根目录 JSON 文件，保留 Flutter archive / WebDAV 的文件名和 data 包装。 */
export function encodeSyncArchive(data: Required<SyncData>): Uint8Array {
  const files = Object.fromEntries(
    Object.entries(archiveFiles).map(([kind, name]) => [
      name,
      strToU8(JSON.stringify({ data: data[kind as keyof SyncData] })),
    ]),
  );
  return zipSync(files, { level: 6 });
}

export function decodeSyncArchive(
  bytes: Uint8Array,
  selection: SyncSelection = allSyncData,
): SyncData {
  if (bytes.length > 32 * 1024 * 1024) throw new Error('备份文件过大');
  const recognized = new Set<string>(Object.values(archiveFiles));
  let total = 0;
  let files;
  try {
    files = unzipSync(bytes, {
      filter: file => {
        if (!recognized.has(file.name)) return false;
        total += file.originalSize;
        if (file.originalSize > 16 * 1024 * 1024 || total > 64 * 1024 * 1024)
          throw new Error('备份解压后过大');
        return true;
      },
    });
  } catch {
    throw new Error('备份 ZIP 无法读取或超过大小限制');
  }
  const parsers = {
    follows: parseFollows,
    tags: parseTags,
    history: parseHistory,
    shield: parseShield,
    account: parseAccount,
    settings: parseSettings,
  };
  const result: SyncData = {};
  for (const [kind, name] of Object.entries(archiveFiles)) {
    const option = kind === 'tags' ? 'follows' : kind;
    if (option !== 'settings' && !selection[option as keyof SyncSelection])
      continue;
    if (!files[name]) continue;
    let json: unknown;
    try {
      json = JSON.parse(strFromU8(files[name]));
    } catch {
      throw new Error('备份 JSON 无法读取');
    }
    if (!record(json) || !Object.hasOwn(json, 'data'))
      throw new Error('备份数据格式不正确');
    Object.assign(result, {
      [kind]: parsers[kind as keyof SyncData](json.data),
    });
  }
  if (!Object.keys(result).length)
    throw new Error('备份文件中没有可恢复的 Simple Live 数据');
  return result;
}
