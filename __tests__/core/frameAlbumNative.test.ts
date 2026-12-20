import jssdk from '@htyf-mp/js-sdk';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import { saveFrameToAlbum } from '../../src/services/frameAlbumNative';

jest.mock('@htyf-mp/js-sdk', () => ({
  __esModule: true,
  default: { openPermissions: jest.fn() },
}));
jest.mock('@react-native-camera-roll/camera-roll', () => ({
  CameraRoll: { save: jest.fn() },
}));
const permission = jest.mocked(jssdk.openPermissions);
const save = jest.mocked(CameraRoll.save);
beforeEach(() => {
  jest.clearAllMocks();
  permission.mockResolvedValue(true);
  save.mockResolvedValue('ph://new-frame');
});

test('keeps the SDK permission gate and passes a local file directly to the host album module', async () => {
  await saveFrameToAlbum('/cache/htyf_plugin_live_frames/frame-1-1.png');
  expect(permission).toHaveBeenCalledWith(
    expect.objectContaining({ PERMISSIONS: ['ios.permission.PHOTO_LIBRARY'] }),
  );
  expect(save).toHaveBeenCalledWith(
    'file:///cache/htyf_plugin_live_frames/frame-1-1.png',
    { type: 'photo' },
  );
  expect(permission.mock.invocationCallOrder[0]).toBeLessThan(
    save.mock.invocationCallOrder[0],
  );
});

test('denied permission never invokes album writing', async () => {
  permission.mockResolvedValue(false);
  await expect(saveFrameToAlbum('/cache/frame.png')).rejects.toThrow(
    '没有相册权限',
  );
  expect(save).not.toHaveBeenCalled();
});

test('does not claim success when the native album write fails', async () => {
  save.mockRejectedValue(new Error('磁盘空间不足'));
  await expect(saveFrameToAlbum('/cache/frame.png')).rejects.toThrow(
    '磁盘空间不足',
  );
});

test('an empty native asset identifier is a save failure', async () => {
  save.mockResolvedValue('');
  await expect(saveFrameToAlbum('/cache/frame.png')).rejects.toThrow(
    '保存截图失败',
  );
});

test.each(['https://example.com/frame.png', '/cache/../private.png'])(
  'rejects nonlocal or traversing paths before permission and album access: %s',
  async path => {
    await expect(saveFrameToAlbum(path)).rejects.toThrow('截图文件路径不正确');
    expect(permission).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  },
);
