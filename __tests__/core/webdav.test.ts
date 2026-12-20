import { AppDataStore } from '../../src/services/AppDataStore';
import { SyncDataService, allSyncData } from '../../src/services/syncData';
import {
  DAVRequest,
  basicAuthorization,
  WebDAVClient,
  normalizeWebDAVURL,
} from '../../src/services/WebDAVClient';
import { WebDAVSync } from '../../src/services/WebDAVSync';
import { encodeSyncArchive } from '../../src/services/syncArchive';

const credentials = {
  url: 'https://dav.example.test/dav/',
  user: '00123',
  password: 'fake-password',
};
function setup() {
  const values = new Map<string, string>();
  const store = new AppDataStore(
    {
      getString: key => values.get(key),
      set: (key, value) => values.set(key, value),
    },
    async () => ({}),
  );
  const data = new SyncDataService(store),
    calls: DAVRequest[] = [];
  const transport = jest.fn(
    async (
      request: DAVRequest,
    ): Promise<{ status: number; data?: Uint8Array }> => {
      calls.push(request);
      return {
        status:
          request.method === 'PROPFIND'
            ? 207
            : request.method === 'MKCOL'
              ? 405
              : 201,
      };
    },
  );
  const service = new WebDAVSync(
    store,
    data,
    config => new WebDAVClient(config, transport),
    () => 1234567,
  );
  return { service, store, data, calls, transport };
}

test('uses exact original DAV folder/file under a server base path and accepts existing-directory status', async () => {
  const { service, calls } = setup();
  await service.login(credentials);
  await service.upload();
  expect(calls.map(({ method, url }) => ({ method, url }))).toEqual([
    { method: 'PROPFIND', url: credentials.url },
    { method: 'MKCOL', url: credentials.url + 'simple_live_app/' },
    { method: 'PUT', url: credentials.url + 'simple_live_app/backup.zip' },
  ]);
  expect(calls[2].body).toBeInstanceOf(Uint8Array);
  expect(service.getSnapshot()).toMatchObject({
    status: 'ready',
    user: '00123',
    lastUpload: 1234567,
  });
});

test('bad credentials do not persist and failure messages do not contain the submitted password', async () => {
  const { service, transport, store } = setup();
  transport.mockResolvedValue({ status: 401 });
  await expect(service.login(credentials)).rejects.toThrow('验证失败');
  expect(await store.getValue('WebDAVUri', '')).toBe('');
  expect(JSON.stringify(service.getSnapshot())).not.toContain(
    credentials.password,
  );
});

test('failed uploads and malformed downloads do not advance success timestamps', async () => {
  const { service, transport, store } = setup();
  await service.login(credentials);
  transport
    .mockResolvedValueOnce({ status: 405 })
    .mockRejectedValueOnce(new Error('request included fake-password'));
  await expect(service.upload()).rejects.toThrow('网络');
  expect(service.getSnapshot().lastUpload).toBe(0);
  transport
    .mockResolvedValueOnce({ status: 405 })
    .mockResolvedValueOnce({ status: 200, data: new Uint8Array([0, 1]) });
  await expect(service.recovery(allSyncData)).rejects.toThrow('ZIP');
  expect(service.getSnapshot().lastRecover).toBe(0);
  expect(await store.getValue('kWebDAVLastRecoverTime', 0)).toBe(0);
});

test('valid recovery commits selected data, then records success; logout preserves database and clears only DAV credentials', async () => {
  const { service, data, transport, store } = setup();
  await service.login(credentials);
  await store.setValue('followList', []);
  const backup = await data.snapshot();
  backup.settings = { DanmuSize: 24 };
  backup.shield = ['test'];
  transport
    .mockResolvedValueOnce({ status: 405 })
    .mockResolvedValueOnce({ status: 200, data: encodeSyncArchive(backup) });
  await service.recovery(allSyncData);
  expect(await store.getValue('DanmuSize', 0)).toBe(24);
  expect(service.getSnapshot().lastRecover).toBe(1234567);
  await service.logout();
  expect(await store.getValue('followList', ['invalid'])).toEqual([]);
  expect(await store.getValue('WebDAVUri', 'invalid')).toBe('');
  expect(service.getSnapshot().status).toBe('signedOut');
});

test('overlapping actions cannot send a duplicate backup while an upload is pending', async () => {
  const { service, transport } = setup();
  await service.login(credentials);
  let finish!: (value: { status: number }) => void;
  transport.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const first = service.upload();
  await Promise.resolve();
  await Promise.resolve();
  await expect(service.upload()).rejects.toThrow('正在处理');
  finish({ status: 405 });
  await first;
  expect(
    transport.mock.calls.filter(([request]) => request.method === 'PUT'),
  ).toHaveLength(1);
});

test('address validation preserves DAV base paths and rejects misplaced credentials or unsupported schemes', () => {
  expect(normalizeWebDAVURL(' https://dav.example.test/dav ')).toBe(
    credentials.url,
  );
  for (const url of [
    'ftp://dav.example.test',
    'https://user:password@dav.example.test',
    'https://dav.example.test/?token=test',
    'not a url',
  ])
    expect(() => normalizeWebDAVURL(url)).toThrow('WebDAV');
});

test('Basic authentication preserves UTF-8 usernames and passwords without native Buffer', () => {
  expect(basicAuthorization('测试账号', 'pässword')).toBe(
    'Basic ' + Buffer.from('测试账号:pässword', 'utf8').toString('base64'),
  );
});
