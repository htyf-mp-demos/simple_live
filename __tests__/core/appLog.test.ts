import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { AppLog, LogFilesPort } from '../../src/services/AppLog';

const event = {
  phase: 'response' as const,
  site: 'bilibili.com',
  operation: 'room-info',
  method: 'GET',
  status: 200,
  apiCode: -352,
  durationMs: 12,
};
const system = { platform: 'ios', osVersion: '18.5', appVersion: '1.0.135' };
let directory: string;
let files: LogFilesPort;
beforeEach(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), 'htyf-owned-logs-'));
  files = {
    append: (name, content) =>
      fs.appendFile(path.join(directory, name), content),
    list: async () =>
      Promise.all(
        (await fs.readdir(directory)).map(async name => {
          const stat = await fs.stat(path.join(directory, name));
          return { name, size: stat.size, modifiedAt: stat.mtimeMs };
        }),
      ),
    clear: async () => {
      await fs.rm(directory, { recursive: true });
      await fs.mkdir(directory);
    },
  };
});
afterEach(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

test('opt-in writes header/CRLF and real file bytes persist across writer instances', async () => {
  const now = new Date(2026, 9, 29, 23, 0, 1);
  const log = new AppLog(files, system, () => now);
  log.recordHTTP(event);
  expect(await log.listFiles()).toEqual([]);
  await log.setEnabled(true);
  log.recordHTTP(event);
  await log.setEnabled(false);
  const list = await new AppLog(files, system).listFiles();
  expect(list).toHaveLength(1);
  expect(list[0].name).toBe('2026-10-29 23-00-01.log');
  const bytes = await fs.readFile(path.join(directory, list[0].name));
  const text = bytes.toString('utf8');
  expect(list[0].size).toBe(bytes.length);
  expect(text).toContain('System Info:\r\n');
  expect(text).toContain('App Version: 1.0.135\r\n');
  expect(text).toContain('room-info');
  expect(text).toContain('"apiCode":-352');
  expect(text.replaceAll('\r\n', '')).not.toContain('\n');
  log.recordHTTP({ ...event, operation: 'must-not-write' });
  await log.flush();
  expect(
    (await fs.readFile(path.join(directory, list[0].name))).equals(bytes),
  ).toBe(true);
});

test('listing uses descending actual modification time and ignores non-log names', async () => {
  await fs.writeFile(path.join(directory, '2026-10-28 00-00-01.log'), 'old');
  await fs.writeFile(path.join(directory, '2026-10-27 00-00-01.log'), 'recent');
  await fs.writeFile(
    path.join(directory, 'unrelated.json'),
    'outside log protocol',
  );
  await fs.utimes(path.join(directory, '2026-10-28 00-00-01.log'), 1000, 1000);
  await fs.utimes(path.join(directory, '2026-10-27 00-00-01.log'), 2000, 2000);
  const list = await new AppLog(files, system).listFiles();
  expect(list.map(file => file.name)).toEqual([
    '2026-10-27 00-00-01.log',
    '2026-10-28 00-00-01.log',
  ]);
});

test('clear requires disabled logging and queued writes cannot recreate cleared old content', async () => {
  const log = new AppLog(files, system, () => new Date(2026, 9, 29, 23, 0, 1));
  const enabled = log.setEnabled(true);
  log.recordHTTP(event);
  await expect(log.clear()).rejects.toThrow('请先关闭日志记录');
  const disabled = log.setEnabled(false),
    cleared = log.clear(),
    restarted = log.setEnabled(true);
  await Promise.all([enabled, disabled, cleared, restarted]);
  const list = await log.listFiles();
  const text = await fs.readFile(path.join(directory, list[0].name), 'utf8');
  expect(text).toContain('System Info:');
  expect(text).not.toContain('room-info');
});

test('only a closed diagnostic schema is persisted, even when caller supplies extra private fields', async () => {
  const log = new AppLog(files, system);
  await log.setEnabled(true);
  const supplied = {
    ...event,
    headers: { cookie: 'owned-private-cookie' },
    data: 'owned-private-body',
  };
  log.recordHTTP(supplied);
  log.recordHTTP({
    ...event,
    site: 'owned-private-host',
    operation: 'owned-private-token',
    networkCode: 'owned-private-error',
  });
  await log.setEnabled(false);
  const list = await log.listFiles(),
    text = await fs.readFile(path.join(directory, list[0].name), 'utf8');
  expect(text).not.toContain('owned-private-');
  expect(text).toContain('"site":"HTTP"');
});

test('a disk failure is surfaced without poisoned future queues and clear permits recovery', async () => {
  const failed = new AppLog(
    {
      ...files,
      append: jest
        .fn()
        .mockRejectedValue(new Error('owned-private-path disk failure')),
    },
    system,
  );
  await expect(failed.setEnabled(true)).rejects.toThrow('日志文件写入失败');
  failed.recordHTTP(event);
  await expect(failed.setEnabled(false)).rejects.toThrow('日志文件写入失败');
  await failed.clear();
  await expect(failed.listFiles()).resolves.toEqual([]);
});

test('export snapshot waits for accepted writes and blocks later appends only until copying completes', async () => {
  const log = new AppLog(files, system);
  await log.setEnabled(true);
  log.recordHTTP(event);
  const name = (await log.listFiles())[0].name;
  let release!: () => void;
  let started!: () => void;
  const copying = new Promise<void>(done => {
    started = done;
  });
  const gate = new Promise<void>(done => {
    release = done;
  });
  const snapshot = log.copySnapshot(name, async () => {
    started();
    await gate;
    return fs.readFile(path.join(directory, name), 'utf8');
  });
  await copying;
  log.recordHTTP({ ...event, phase: 'error', status: 503 });
  release();
  const copied = await snapshot;
  expect(copied).toContain('room-info');
  expect(copied).not.toContain('503');
  await log.flush();
  expect(await fs.readFile(path.join(directory, name), 'utf8')).toContain(
    '503',
  );
  const forbidden = jest.fn();
  await expect(log.copySnapshot('../outside.log', forbidden)).rejects.toThrow(
    '文件名',
  );
  expect(forbidden).not.toHaveBeenCalled();
});
