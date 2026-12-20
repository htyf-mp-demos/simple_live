import { AppDataStore } from '../../src/services/AppDataStore';
import {
  LANRequest,
  LANSyncClient,
  normalizeLANAddress,
} from '../../src/services/LANSyncClient';
import { SyncDataService } from '../../src/services/syncData';

function setup() {
  const values = new Map<string, string>(),
    requests: LANRequest[] = [];
  const store = new AppDataStore(
    {
      getString: key => values.get(key),
      set: (key, value) => values.set(key, value),
    },
    async () => ({}),
  );
  const transport = jest.fn(async (request: LANRequest): Promise<unknown> => {
    requests.push(request);
    return request.method === 'GET'
      ? {
          name: '测试设备',
          type: 'ios',
          version: '1',
          address: '192.168.1.2',
          port: 23234,
        }
      : { status: true };
  });
  return {
    client: new LANSyncClient(
      '192.168.1.2',
      transport,
      new SyncDataService(store),
    ),
    transport,
    requests,
  };
}

test('manual addresses retain standard source port and support explicit HTTP/IPv6 endpoints', () => {
  expect(normalizeLANAddress('192.168.1.2')).toBe('http://192.168.1.2:23234');
  expect(normalizeLANAddress('http://127.0.0.1:18768/')).toBe(
    'http://127.0.0.1:18768',
  );
  expect(normalizeLANAddress('[::1]')).toBe('http://[::1]:23234');
  for (const value of [
    '',
    'http://user:password@192.168.1.2',
    '192.168.1.2/path',
    'javascript:alert(1)',
  ])
    expect(() => normalizeLANAddress(value)).toThrow();
});

test('validates device identity, sends source follow/tag endpoints together and preserves overlay mode', async () => {
  const { client, requests } = setup();
  expect(await client.info()).toMatchObject({ name: '测试设备', port: 23234 });
  await client.send('follows', true);
  expect(requests.map(r => [r.method, r.url, r.body])).toEqual([
    ['GET', 'http://192.168.1.2:23234/info', undefined],
    ['POST', 'http://192.168.1.2:23234/sync/follow?overlay=1', '[]'],
    ['POST', 'http://192.168.1.2:23234/sync/tag?overlay=1', '[]'],
  ]);
});

test('unrelated endpoints, failed peer responses and missing account are not reported as success', async () => {
  const { client, transport } = setup();
  transport.mockResolvedValueOnce({ message: 'other web server' });
  await expect(client.info()).rejects.toThrow('有效');
  transport.mockResolvedValueOnce({ status: false });
  await expect(client.send('history', false)).rejects.toThrow('未完成');
  await expect(client.send('account', true)).rejects.toThrow('未登录');
});
