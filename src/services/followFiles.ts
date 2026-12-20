import { readPickedTextFile } from './pickedTextFile';
import { Share } from 'react-native';
import * as files from '@dr.pogodin/react-native-fs';

/** Miniapp iOS adaptation: original filename/JSON via Save to Files, with an owned cache. */
export async function saveFollowFile(
  content: string,
  {
    timestamp = Date.now(),
    isActive = () => true,
  }: { timestamp?: number; isActive?: () => boolean } = {},
): Promise<boolean> {
  const directory = `${files.CachesDirectoryPath}/htyf.plugin_live.follow-export`;
  const path = `${directory}/SimpleLive_${Math.floor(timestamp / 1000)}.json`;
  await files.mkdir(directory);
  try {
    await files.writeFile(path, content, 'utf8');
    if (!isActive()) return false;
    const result = await Share.share({
      title: '导出关注列表',
      url: `file://${path}`,
    });
    return result.action !== Share.dismissedAction;
  } finally {
    // Cleanup must not replace a failed write/share's actual error.
    try {
      await files.unlink(path);
    } catch {
      /* OS cache cleanup can reclaim a failed partial file. */
    }
  }
}

/** Keep security-scoped iOS bookmark URIs opaque to the shared native file module. */
export async function pickFollowFile(): Promise<string | null> {
  const paths = await files.pickFile({
    mimeTypes: ['application/json'],
    pickerType: 'singleFile',
  });
  return paths.length ? readPickedTextFile(paths[0]) : null;
}
