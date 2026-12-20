import { pickFollowFile, saveFollowFile } from '../../src/services/followFiles';
jest.mock('react-native', () => ({
  Share: { share: jest.fn(), dismissedAction: 'dismissed' },
}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  CachesDirectoryPath: '/cache',
  mkdir: jest.fn(),
  writeFile: jest.fn(),
  unlink: jest.fn(),
  pickFile: jest.fn(),
  readFile: jest.fn(),
  copyFile: jest.fn(),
}));
const files = jest.requireMock('@dr.pogodin/react-native-fs');
const { Share } = jest.requireMock('react-native');
beforeEach(() => jest.resetAllMocks());

test('exports the source filename/UTF-8 payload to the native save sheet, then removes only that temporary file', async () => {
  Share.share.mockResolvedValue({ action: 'shared' });
  const content = '[{"userName":"中文"}]';
  expect(await saveFollowFile(content, { timestamp: 1793203200123 })).toBe(
    true,
  );
  const path =
    '/cache/htyf.plugin_live.follow-export/SimpleLive_1793203200.json';
  expect(files.writeFile).toHaveBeenCalledWith(path, content, 'utf8');
  expect(Share.share).toHaveBeenCalledWith({
    title: '导出关注列表',
    url: `file://${path}`,
  });
  expect(files.unlink).toHaveBeenCalledWith(path);
});

test('cancelled share and picker stay cancelled; a bookmark is read without URI rewriting', async () => {
  Share.share.mockResolvedValue({ action: 'dismissed' });
  expect(await saveFollowFile('[]')).toBe(false);
  expect(files.unlink).toHaveBeenCalledTimes(1);
  files.pickFile.mockResolvedValue([]);
  expect(await pickFollowFile()).toBeNull();
  expect(files.readFile).not.toHaveBeenCalled();
  files.pickFile.mockResolvedValue(['bookmark://native-opaque-token']);
  files.readFile.mockImplementation(async (path: string) => {
    if (path.startsWith('bookmark://'))
      throw Error('ENOENT bookmark://native-opaque-token');
    return '[1]';
  });
  expect(await pickFollowFile()).toBe('[1]');
  expect(files.copyFile).toHaveBeenCalledWith(
    'bookmark://native-opaque-token',
    expect.stringMatching(
      /^\/cache\/htyf\.plugin_live\.file-import\/selected-/,
    ),
  );
  expect(files.readFile).toHaveBeenLastCalledWith(
    expect.stringMatching(
      /^\/cache\/htyf\.plugin_live\.file-import\/selected-/,
    ),
    'utf8',
  );
  expect(files.unlink).toHaveBeenLastCalledWith(
    files.copyFile.mock.calls[0][1],
  );
});

test('unmount before native presentation suppresses the sheet and cleans the temporary export', async () => {
  expect(await saveFollowFile('[]', { isActive: () => false })).toBe(false);
  expect(Share.share).not.toHaveBeenCalled();
  expect(files.unlink).toHaveBeenCalledTimes(1);
});

test('share/read failures propagate instead of reporting success, and export still cleans up', async () => {
  Share.share.mockRejectedValue(Error('share failed'));
  await expect(saveFollowFile('[]')).rejects.toThrow('share failed');
  expect(files.unlink).toHaveBeenCalledTimes(1);
  files.pickFile.mockResolvedValue(['bookmark://unreadable']);
  files.readFile.mockRejectedValue(Error('read failed'));
  await expect(pickFollowFile()).rejects.toThrow('无法读取所选文件');
});

test('native bookmark copy failure is sanitized and a partial private cache file is cleaned', async () => {
  files.pickFile.mockResolvedValue(['bookmark://opaque-user-scope']);
  files.copyFile.mockRejectedValue(
    Error('denied bookmark://opaque-user-scope'),
  );
  const reason = await pickFollowFile().then(
    () => null,
    error => error,
  );
  expect(reason).toBeInstanceOf(Error);
  expect(reason.message).toBe('无法读取所选文件，请重新选择或确认文件可用');
  expect(reason.message).not.toContain('bookmark://');
  expect(files.unlink).toHaveBeenCalledTimes(1);
});
