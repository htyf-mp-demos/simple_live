import jssdk from '@htyf-mp/js-sdk';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';

/**
 * 将已完成的本地 PNG 保存到相册，完成后调用方才可删除缓存。
 * 宿主 SDK 的 saveImageToAlbum 把 file:// 交给 HTTP 下载器，无法保存本地帧。
 * 因此保留同一 SDK 相册权限门控，再使用宿主共享的 CameraRoll 7.10.2 写入。
 * 有限照片访问已足够添加图片；此流程不读取已有照片，也不扩展权限。
 */
export async function saveFrameToAlbum(path: string): Promise<void> {
  if (!path.startsWith('/') || !path.endsWith('.png') || path.includes('/../'))
    throw new Error('截图文件路径不正确');
  const granted = await jssdk.openPermissions({
    title: '相册权限',
    content: '请授权访问相册，以便保存图片',
    PERMISSIONS: ['ios.permission.PHOTO_LIBRARY'],
  });
  if (!granted) throw new Error('没有相册权限，请检查权限后重试');
  const asset = await CameraRoll.save(`file://${path}`, { type: 'photo' });
  if (!asset) throw new Error('保存截图失败，请重试');
}
