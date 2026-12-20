import md5 from 'md5';
import { isLegacyOwnedKey, SHIELD_PREFIX, storageKeys } from './storageKeys';

export interface LegacyFiles {
  exists: (path: string) => Promise<boolean>;
  readFile: (path: string, encoding: 'utf8') => Promise<string>;
  modifiedAt: (path: string) => Promise<number>;
}

const stringKeys = new Set<string>([
  storageKeys.kSiteSort,
  storageKeys.kHomeSort,
  storageKeys.kBilibiliCookie,
  storageKeys.kDouyinCookie,
  storageKeys.kWebDAVUri,
  storageKeys.kWebDAVUser,
  storageKeys.kWebDAVPassword,
  storageKeys.kVideoOutputDriver,
  storageKeys.kVideoHardwareDecoder,
  storageKeys.kAudioOutputDriver,
]);

/** 旧实现把字符串直接写入，其他类型写 JSON；按键的原始类型保留数字字符串。 */
function decodeLegacyValue(key: string, raw: string): unknown {
  if (stringKeys.has(key) || key.startsWith(SHIELD_PREFIX)) return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/**
 * 只读解析 iOS 旧存储：manifest 中字符串内联，null 对应 UTF-8 MD5 键名文件。
 * primary 优先于旧 Documents 位置；同级目录取最新 manifest，与原生迁移选择一致。
 * 缺失/损坏的应用数据显式失败，不写新快照，不修改任何旧文件或其他应用键。
 */
export async function readLegacyIOSStorage(
  files: LegacyFiles,
  primaryDirectories: string[],
  fallbackDirectories: string[],
): Promise<Record<string, unknown>> {
  async function newest(directories: string[]) {
    const candidates: { path: string; time: number }[] = [];
    for (const directory of directories) {
      const path = `${directory}/manifest.json`;
      if (await files.exists(path))
        candidates.push({ path, time: await files.modifiedAt(path) });
    }
    return candidates.sort((a, b) => b.time - a.time)[0]?.path;
  }
  const manifestPath =
    (await newest(primaryDirectories)) || (await newest(fallbackDirectories));
  if (!manifestPath) return {};
  let manifest: unknown;
  try {
    manifest = JSON.parse(await files.readFile(manifestPath, 'utf8'));
  } catch {
    throw new Error('旧本地数据无法读取，迁移尚未写入，请保留原文件后重试');
  }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest))
    throw new Error('旧本地数据目录格式不正确');
  const result: Record<string, unknown> = {};
  const directory = manifestPath.slice(0, manifestPath.lastIndexOf('/'));
  for (const [key, entry] of Object.entries(manifest)) {
    if (!isLegacyOwnedKey(key)) continue;
    let raw: string;
    if (entry === null) {
      const path = `${directory}/${md5(key)}`;
      if (!(await files.exists(path)))
        throw new Error(`旧数据文件缺失：${key}，迁移尚未写入`);
      raw = await files.readFile(path, 'utf8');
    } else if (typeof entry === 'string') raw = entry;
    else throw new Error(`旧数据格式不正确：${key}`);
    result[key] = decodeLegacyValue(key, raw);
  }
  return result;
}
