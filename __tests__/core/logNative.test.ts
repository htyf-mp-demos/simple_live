import { Share } from 'react-native';
import * as files from '@dr.pogodin/react-native-fs';
import axios from 'axios';
import client from '../../src/services/httpClient';
import { appDataStore } from '../../src/services/storageNative';
import {
  appLog,
  attachAppLogging,
  exportLogFile,
  logExportFeedback,
} from '../../src/services/logNative';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios', Version: '18.5' },
  Share: {
    share: jest.fn(),
    dismissedAction: 'dismissed',
    sharedAction: 'shared',
  },
}));
jest.mock('@dr.pogodin/react-native-fs', () => ({
  LibraryDirectoryPath: '/owned-library',
  DocumentDirectoryPath: '/owned-documents',
  CachesDirectoryPath: '/owned-cache',
  mkdir: jest.fn(),
  appendFile: jest.fn(),
  readDir: jest.fn(),
  exists: jest.fn(),
  unlink: jest.fn(),
  copyFile: jest.fn(),
}));
jest.mock('../../src/services/storageNative', () => ({
  appDataStore: { getValue: jest.fn(), subscribe: jest.fn() },
}));
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));
const name = '2026-10-29 23-00-01.log';
const directory = '/owned-library/Application Support/htyf.plugin_live.logs.v1';
const snapshot = `/owned-cache/htyf.plugin_live.log-export/${name}`;

test.each([
  'com.apple.UIKit.activity.CopyToPasteboard',
  'owned.custom.activity',
  undefined,
])(
  'a completed %s activity cannot claim that Save to Files saved the log',
  async activityType => {
    (Share.share as jest.Mock).mockResolvedValueOnce({
      action: Share.sharedAction,
      activityType,
    });
    await expect(exportLogFile(name, 'save')).resolves.toEqual({
      status: 'completed',
    });
  },
);

test('only the explicit Save to Files activity returns a saved outcome', async () => {
  (Share.share as jest.Mock).mockResolvedValueOnce({
    action: Share.sharedAction,
    activityType: 'com.apple.DocumentManagerUICore.SaveToFiles',
  });
  await expect(exportLogFile(name, 'save')).resolves.toEqual({
    status: 'saved',
  });
});

test('feedback preserves save/cancel/share semantics without claiming a generic activity saved a file', () => {
  expect(logExportFeedback('save', { status: 'completed' })).toBe('操作完成');
  expect(logExportFeedback('save', { status: 'saved' })).toBe('保存成功');
  expect(logExportFeedback('save', { status: 'cancelled' })).toBeUndefined();
  expect(logExportFeedback('share', { status: 'saved' })).toBeUndefined();
  expect(logExportFeedback('share', { status: 'completed' })).toBeUndefined();
});

beforeEach(async () => {
  await appLog.setEnabled(false).catch(() => {});
  await appLog.clear();
  for (const fn of [
    files.mkdir,
    files.appendFile,
    files.unlink,
    files.copyFile,
  ])
    (fn as jest.Mock).mockReset().mockResolvedValue(undefined);
  (files.exists as jest.Mock).mockReset().mockResolvedValue(true);
  (files.readDir as jest.Mock).mockReset().mockResolvedValue([]);
  (Share.share as jest.Mock)
    .mockReset()
    .mockResolvedValue({ action: Share.dismissedAction });
  (appDataStore.getValue as jest.Mock).mockReset().mockResolvedValue(false);
  (appDataStore.subscribe as jest.Mock).mockReset().mockReturnValue(jest.fn());
  (axios.get as jest.Mock)
    .mockReset()
    .mockResolvedValue({ status: 200, data: { code: 0 } });
});

test.each(['save', 'share'] as const)(
  '%s cancellation cleans only the owned snapshot and leaves the original file',
  async action => {
    await expect(exportLogFile(name, action)).resolves.toEqual({
      status: 'cancelled',
    });
    expect(files.copyFile).toHaveBeenCalledWith(
      `${directory}/${name}`,
      snapshot,
    );
    expect(Share.share).toHaveBeenCalledWith({
      title: action === 'save' ? '保存日志' : '分享日志',
      url: `file://${snapshot}`,
    });
    expect(files.unlink).toHaveBeenCalledTimes(1);
    expect(files.unlink).toHaveBeenCalledWith(snapshot);
  },
);

test('successful native export returns completion and copy failure preserves its real error without showing a sheet', async () => {
  (Share.share as jest.Mock).mockResolvedValueOnce({
    action: Share.sharedAction,
  });
  await expect(exportLogFile(name, 'save')).resolves.toEqual({
    status: 'completed',
  });
  const error = new Error('owned copy failure');
  (files.copyFile as jest.Mock).mockRejectedValueOnce(error);
  await expect(exportLogFile(name, 'save')).rejects.toBe(error);
  expect(Share.share).toHaveBeenCalledTimes(1);
  expect(files.unlink).toHaveBeenLastCalledWith(snapshot);
});

test('invalid names cannot read, copy, share or unlink any other path', async () => {
  for (const value of [
    '../other.log',
    '/private/other.log',
    '2026-10-29 23-00-01.log/../../other',
  ]) {
    await expect(exportLogFile(value, 'share')).rejects.toThrow('文件名');
  }
  expect(files.exists).not.toHaveBeenCalled();
  expect(files.copyFile).not.toHaveBeenCalled();
  expect(Share.share).not.toHaveBeenCalled();
  expect(files.unlink).not.toHaveBeenCalled();
});

test('one pending sheet rejects duplicate export and permits a later export after dismissal', async () => {
  let finish!: (value: { action: string }) => void;
  let show!: () => void;
  const shown = new Promise<void>(resolve => {
    show = resolve;
  });
  (Share.share as jest.Mock).mockReturnValueOnce(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  (files.copyFile as jest.Mock).mockImplementationOnce(async () => {
    show();
  });
  const first = exportLogFile(name, 'share');
  await expect(exportLogFile(name, 'save')).rejects.toThrow('正在导出日志');
  await shown;
  finish({ action: Share.dismissedAction });
  await first;
  await expect(exportLogFile(name, 'save')).resolves.toEqual({
    status: 'cancelled',
  });
});

test('persisted preference/import/reset manages an isolated observer without intercepting host traffic', async () => {
  let preference: unknown = true,
    changed!: () => void;
  (appDataStore.getValue as jest.Mock).mockImplementation(
    async () => preference,
  );
  (appDataStore.subscribe as jest.Mock).mockImplementation(callback => {
    changed = callback;
    return jest.fn();
  });
  const stop = attachAppLogging();
  try {
    await Promise.resolve();
    await appLog.flush();
    expect(appLog.isEnabled).toBe(true);
    await client.get(
      'https://api.live.bilibili.com/xlive/web-room/v1/index/getInfoByRoom',
    );
    await appLog.flush();
    expect(
      (files.appendFile as jest.Mock).mock.calls.some(call =>
        call[1].includes('room-info'),
      ),
    ).toBe(true);
    const count = (files.appendFile as jest.Mock).mock.calls.length;
    await axios.get('https://other-miniapp.test/');
    await appLog.flush();
    expect(files.appendFile).toHaveBeenCalledTimes(count);
    preference = false;
    changed();
    await Promise.resolve();
    await appLog.flush();
    expect(appLog.isEnabled).toBe(false);
    await client.get('https://api.live.bilibili.com/test');
    expect(files.appendFile).toHaveBeenCalledTimes(count);
    preference = 'false';
    changed();
    await Promise.resolve();
    await appLog.flush();
    expect(appLog.isEnabled).toBe(false);
  } finally {
    stop();
    await appLog.flush();
  }
});
