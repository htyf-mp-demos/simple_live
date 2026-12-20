import * as files from '@dr.pogodin/react-native-fs';
import { FrameCapture } from './FrameCapture';

/** 使用已配置的文件模块，仅写当前小程序专用缓存；不读取相册。 */
export function createFrameCapture(): FrameCapture {
  const directory = `${files.CachesDirectoryPath}/htyf_plugin_live_frames`;
  return new FrameCapture(directory, {
    prepare: () => files.mkdir(directory),
    isCompletePNG: async path => {
      if (!(await files.exists(path))) return false;
      const size = Number((await files.stat(path)).size);
      if (size < 20) return false;
      const [header, tail] = await Promise.all([
        files.read(path, 8, 0, 'base64'),
        files.read(path, 12, size - 12, 'base64'),
      ]);
      return header === 'iVBORw0KGgo=' && tail === 'AAAAAElFTkSuQmCC';
    },
    remove: async path => {
      if (await files.exists(path)) await files.unlink(path);
    },
    wait: milliseconds =>
      new Promise(resolve => setTimeout(resolve, milliseconds)),
  });
}
