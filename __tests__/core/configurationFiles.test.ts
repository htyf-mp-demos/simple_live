import {
  createConfigurationBackup,
  pickConfigurationFile,
  saveConfigurationFile,
  configurationExportFeedback,
} from '../../src/services/configurationFiles';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  Share: {
    share: jest.fn(),
    dismissedAction: 'dismissed',
    sharedAction: 'shared',
  },
}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  writeFile: jest.fn(),
  pickFile: jest.fn(),
  readFile: jest.fn(),
  mkdir: jest.fn(),
  copyFile: jest.fn(),
  unlink: jest.fn(),
}));

const files = jest.requireMock('@dr.pogodin/react-native-fs');
const { Share } = jest.requireMock('react-native');
const snapshot = {
  config: { DanmuSize: 18, DanmuEnable: false, WebDAVUser: '00123' },
  shield: { word: 'word' },
};

beforeEach(() => {
  jest.resetAllMocks();
});

test('uses the source JSON backup contract and preserves primitive types', () => {
  expect(createConfigurationBackup(snapshot, 'ios', 123)).toEqual({
    type: 'simple_live',
    platform: 'ios',
    version: 1,
    time: 123,
    ...snapshot,
  });
});

test('writes a JSON file and opens the iOS file share route instead of replacing the clipboard', async () => {
  Share.share.mockResolvedValue({ action: 'shared' });
  expect(await saveConfigurationFile(snapshot)).toEqual({
    status: 'completed',
  });
  const [path, raw, encoding] = files.writeFile.mock.calls[0];
  expect(path).toBe(
    '/cache/htyf.plugin_live.config-export/simple_live_config.json',
  );
  expect(encoding).toBe('utf8');
  expect(JSON.parse(raw)).toMatchObject(snapshot);
  expect(Share.share).toHaveBeenCalledWith({
    title: '导出配置',
    url: 'file:///cache/htyf.plugin_live.config-export/simple_live_config.json',
  });
});

test('cancelled picker/share operations remain cancelled', async () => {
  files.pickFile.mockResolvedValue([]);
  expect(await pickConfigurationFile()).toBeNull();
  expect(files.readFile).not.toHaveBeenCalled();
  Share.share.mockResolvedValue({ action: 'dismissed' });
  expect(await saveConfigurationFile(snapshot)).toEqual({
    status: 'cancelled',
  });
  expect(files.unlink).toHaveBeenCalledWith(
    '/cache/htyf.plugin_live.config-export/simple_live_config.json',
  );
});

test.each([
  undefined,
  'com.apple.UIKit.activity.CopyToPasteboard',
  'owned.custom.activity',
])(
  'a generic %s completion must not claim a configuration was saved',
  async activityType => {
    Share.share.mockResolvedValue({ action: 'shared', activityType });
    const result = await saveConfigurationFile(snapshot);
    expect(result).toEqual({ status: 'completed' });
    expect(configurationExportFeedback(result)).toBe('操作完成');
    expect(files.unlink).toHaveBeenCalledWith(
      '/cache/htyf.plugin_live.config-export/simple_live_config.json',
    );
  },
);
test('actual Save to Files and cancellation preserve their separate source feedback', async () => {
  Share.share.mockResolvedValueOnce({
    action: 'shared',
    activityType: 'com.apple.DocumentManagerUICore.SaveToFiles',
  });
  const saved = await saveConfigurationFile(snapshot);
  expect(configurationExportFeedback(saved)).toBe('保存成功');
  Share.share.mockResolvedValueOnce({ action: 'dismissed' });
  expect(
    configurationExportFeedback(await saveConfigurationFile(snapshot)),
  ).toBe('保存取消');
});
test('write or native-sheet rejection still removes only the owned snapshot and preserves the real error', async () => {
  const error = Error('fixture write');
  files.writeFile.mockRejectedValueOnce(error);
  await expect(saveConfigurationFile(snapshot)).rejects.toBe(error);
  expect(Share.share).not.toHaveBeenCalled();
  expect(files.unlink).toHaveBeenCalledWith(
    '/cache/htyf.plugin_live.config-export/simple_live_config.json',
  );
  Share.share.mockRejectedValueOnce(error);
  await expect(saveConfigurationFile(snapshot)).rejects.toBe(error);
});
test('one pending export cannot overwrite the configuration snapshot being read by a native sheet', async () => {
  let finish!: (value: unknown) => void;
  let shown!: () => void;
  const pending = new Promise<void>(resolve => {
    shown = resolve;
  });
  Share.share.mockImplementationOnce(() => {
    shown();
    return new Promise(resolve => {
      finish = resolve;
    });
  });
  const first = saveConfigurationFile(snapshot);
  await pending;
  await expect(saveConfigurationFile(snapshot)).rejects.toThrow('正在导出配置');
  expect(files.writeFile).toHaveBeenCalledTimes(1);
  finish({ action: 'dismissed' });
  await first;
});
test('source imports ignore version metadata when the original map contract is valid', async () => {
  files.pickFile.mockResolvedValue(['bookmark://fixture']);
  files.readFile.mockResolvedValue(
    JSON.stringify({
      ...createConfigurationBackup(snapshot, 'ios', 123),
      version: 2,
    }),
  );
  expect(await pickConfigurationFile()).toMatchObject(snapshot);
});

test('reads iOS bookmark URIs through the same security-scope-aware file adapter', async () => {
  files.pickFile.mockResolvedValue(['bookmark://fixture']);
  files.readFile.mockImplementation(async (path: string) => {
    if (path.startsWith('bookmark://'))
      throw Error('ENOENT bookmark://fixture');
    return JSON.stringify(createConfigurationBackup(snapshot, 'ios', 123));
  });
  expect(await pickConfigurationFile()).toMatchObject(snapshot);
  expect(files.copyFile).toHaveBeenCalledWith(
    'bookmark://fixture',
    expect.stringMatching(
      /^\/cache\/htyf\.plugin_live\.file-import\/selected-/,
    ),
  );
  expect(files.unlink).toHaveBeenCalledWith(files.copyFile.mock.calls[0][1]);
});

test('rejects unrelated JSON rather than passing it to destructive import logic', async () => {
  files.pickFile.mockResolvedValue(['bookmark://fixture']);
  files.readFile.mockResolvedValue('{"type":"other"}');
  await expect(pickConfigurationFile()).rejects.toThrow('不支持的配置文件');
});
