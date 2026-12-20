import * as files from '@dr.pogodin/react-native-fs';

/**
 * RN FS 2.40.3's iOS readFile resolves a bookmark but checks/reads its original string.
 * copyFile uses the resolved NSURL while holding its security scope. Copy only the
 * selected file into an owned per-operation cache, read normally, then remove it.
 */
export async function readPickedTextFile(uri: string): Promise<string> {
  let copy: string | undefined;
  try {
    if (!uri.startsWith('bookmark://'))
      return await files.readFile(uri, 'utf8');
    const directory = `${files.CachesDirectoryPath}/htyf.plugin_live.file-import`;
    await files.mkdir(directory);
    copy = `${directory}/selected-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
    await files.copyFile(uri, copy);
    return await files.readFile(copy, 'utf8');
  } catch {
    // Native errors may contain the entire opaque bookmark; never surface it in UI/logs.
    throw new Error('无法读取所选文件，请重新选择或确认文件可用');
  } finally {
    if (copy) {
      try {
        await files.unlink(copy);
      } catch {
        /* Preserve the read/copy result; OS can reclaim a failed partial cache. */
      }
    }
  }
}
