import axios from 'axios';
import client, {
  subscribeHTTPLog,
  HTTPLogEvent,
} from '../../src/services/httpClient';
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    head: jest.fn(),
    request: jest.fn(),
  },
}));
const get = axios.get as jest.Mock;
let cleanups: (() => void)[];
beforeEach(() => {
  get.mockReset();
  cleanups = [];
});
afterEach(() => {
  cleanups.forEach(stop => stop());
});
function observe() {
  const events: HTTPLogEvent[] = [];
  cleanups.push(subscribeHTTPLog(event => events.push(event)));
  return events;
}

test('disabled diagnostics preserve even the original promise identity and request arguments', async () => {
  const result = Promise.resolve({ status: 200 }),
    config = { withCredentials: false };
  get.mockReturnValueOnce(result);
  expect(client.get('https://api.live.bilibili.com/test', config)).toBe(result);
  await result;
  expect(get).toHaveBeenCalledWith(
    'https://api.live.bilibili.com/test',
    config,
  );
});

test('only app-owned wrapper calls emit safe request/response metadata; credentials and payload remain unchanged', async () => {
  const events = observe(),
    response = {
      status: 200,
      data: { code: -352, token: 'owned-private-response-token' },
    };
  get.mockResolvedValue(response);
  const url =
    'https://owned-user:owned-password@api.live.bilibili.com/xlive/web-room/v1/index/getInfoByRoom?token=owned-query-secret';
  const config = {
    headers: { cookie: 'owned-header-secret' },
    params: { room_id: '123', keyword: 'owned-search-secret' },
    withCredentials: false,
  };
  await expect(client.get(url, config)).resolves.toBe(response);
  expect(get).toHaveBeenLastCalledWith(url, config);
  expect(events).toHaveLength(2);
  expect(events[0]).toMatchObject({
    phase: 'request',
    operation: 'room-info',
    method: 'GET',
  });
  expect(events[1]).toMatchObject({
    phase: 'response',
    status: 200,
    apiCode: -352,
  });
  expect(JSON.stringify(events)).not.toMatch(
    /owned-|cookie|token|keyword|room_id/,
  );
  await axios.get('https://host-or-another-miniapp.test/');
  expect(events).toHaveLength(2);
});

test('errors preserve the original rejection while omitting private URLs/body/error text', async () => {
  const events = observe(),
    error = Object.assign(new Error('owned-secret-url'), {
      code: 'ECONNRESET',
      response: { status: 503, data: { message: 'owned-secret-message' } },
    });
  get.mockRejectedValueOnce(error);
  await expect(
    client.get(
      'https://private-owned-host.test/owned-private-path?key=owned-private-query',
    ),
  ).rejects.toBe(error);
  expect(events[1]).toMatchObject({
    phase: 'error',
    site: 'HTTP',
    operation: 'request',
    status: 503,
    networkCode: 'ECONNRESET',
  });
  expect(JSON.stringify(events)).not.toContain('owned-');
});

test('unsubscribe/re-enable does not attribute a late response to the new logging session', async () => {
  const oldEvents: HTTPLogEvent[] = [],
    newEvents: HTTPLogEvent[] = [];
  const stop = subscribeHTTPLog(event => oldEvents.push(event));
  cleanups.push(stop);
  let resolve!: (value: { status: number }) => void;
  get.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  const request = client.get('https://api.live.bilibili.com/test');
  stop();
  cleanups.push(subscribeHTTPLog(event => newEvents.push(event)));
  resolve({ status: 200 });
  await request;
  expect(oldEvents.map(event => event.phase)).toEqual(['request']);
  expect(newEvents).toEqual([]);
});

test('diagnostic consumer failures cannot fail a successful live request', async () => {
  cleanups.push(
    subscribeHTTPLog(() => {
      throw new Error('owned log failure');
    }),
  );
  const response = { status: 200 };
  get.mockResolvedValueOnce(response);
  await expect(client.get('https://api.live.bilibili.com/test')).resolves.toBe(
    response,
  );
});
