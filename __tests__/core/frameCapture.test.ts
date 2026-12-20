import {
  FrameCapture,
  FrameCaptureFiles,
} from '../../src/services/FrameCapture';

function fixture(readyAfter = 2) {
  let now = 1000,
    checks = 0;
  const files: FrameCaptureFiles = {
    prepare: jest.fn().mockResolvedValue(undefined),
    isCompletePNG: jest.fn(async () => ++checks >= readyAfter),
    remove: jest.fn().mockResolvedValue(undefined),
    wait: jest.fn(async milliseconds => {
      now += milliseconds;
    }),
  };
  return {
    files,
    capture: new FrameCapture('/cache/plugin_live', files, () => now),
  };
}

test('waits for a complete PNG rather than assuming the native snapshot command completed the file', async () => {
  const { files, capture } = fixture(3),
    request = jest.fn();
  const path = await capture.capture(request);
  expect(path).toMatch(/^\/cache\/plugin_live\/frame-1000-\d+\.png$/);
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith(path);
  expect(files.isCompletePNG).toHaveBeenCalledTimes(3);
  expect(files.wait).toHaveBeenCalledTimes(2);
  expect(files.remove).not.toHaveBeenCalled();
  await capture.remove(path);
  expect(files.remove).toHaveBeenCalledTimes(1);
  expect(files.remove).toHaveBeenCalledWith(path);
});

test('timeout removes only the current screenshot and permits a later retry', async () => {
  const { files, capture } = fixture(Infinity);
  await expect(capture.capture(jest.fn())).rejects.toThrow('截图超时');
  expect(capture.busy).toBe(false);
  expect(files.remove).toHaveBeenCalledTimes(1);
  jest.mocked(files.isCompletePNG).mockResolvedValue(true);
  await expect(capture.capture(jest.fn())).resolves.toMatch(/\.png$/);
});

test('a native command failure is reported and cleaned up without waiting eight seconds', async () => {
  const { files, capture } = fixture();
  await expect(
    capture.capture(() => {
      throw Error('播放器尚未就绪');
    }),
  ).rejects.toThrow('播放器尚未就绪');
  expect(files.isCompletePNG).not.toHaveBeenCalled();
  expect(files.remove).toHaveBeenCalledTimes(1);
});

test('a second tap cannot issue another snapshot while the first request is pending', async () => {
  const { files, capture } = fixture();
  let ready!: (value: boolean) => void;
  jest.mocked(files.isCompletePNG).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        ready = resolve;
      }),
  );
  const request = jest.fn(),
    first = capture.capture(request);
  await Promise.resolve();
  await expect(capture.capture(request)).rejects.toThrow('正在保存截图');
  ready(true);
  await first;
  expect(request).toHaveBeenCalledTimes(1);
});

test('leaving the room cleans a late native file and never returns it for album saving', async () => {
  const { files, capture } = fixture();
  let ready!: (value: boolean) => void;
  jest.mocked(files.isCompletePNG).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        ready = resolve;
      }),
  );
  const pending = capture.capture(jest.fn());
  await Promise.resolve();
  capture.dispose();
  ready(true);
  await expect(pending).rejects.toThrow('直播间已关闭');
  expect(files.remove).toHaveBeenCalledTimes(1);
  await expect(capture.capture(jest.fn())).rejects.toThrow('直播间已关闭');
  capture.activate();
  await expect(capture.capture(jest.fn())).resolves.toMatch(/\.png$/);
});

test('cleanup refuses unrelated paths and traversal outside the owned screenshot namespace', async () => {
  const { files, capture } = fixture();
  await capture.remove('/cache/another.png');
  await capture.remove('/cache/plugin_live/frame-x/../../another.png');
  expect(files.remove).not.toHaveBeenCalled();
});
