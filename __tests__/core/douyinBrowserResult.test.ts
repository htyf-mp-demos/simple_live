import type { DouyinSite as Site } from '../../src/pages/home/core/api/douyinSite';

jest.mock('../../src/services/BrowserScript', () => ({
  browserScriptClient: { execute: jest.fn() },
}));
jest.mock('axios', () => ({
  __esModule: true,
  default: { head: jest.fn() },
}));
jest.mock('react-native', () => ({ Alert: { alert: jest.fn() } }));

let DouyinSite: typeof Site;
let browser: jest.Mock;
let head: jest.Mock;
beforeEach(() => {
  jest.resetModules();
  DouyinSite = require('../../src/pages/home/core/api/douyinSite').DouyinSite;
  browser = require('../../src/services/BrowserScript').browserScriptClient
    .execute;
  head = require('axios').default.head;
  head.mockResolvedValue({ headers: {} });
});
afterEach(() => jest.restoreAllMocks());

test.each([
  ['native result envelope', { error: null, data: 'ttwid=fixture' }],
  ['direct string', 'ttwid=fixture'],
  ['legacy cookie field', { cookie: 'ttwid=fixture' }],
])(
  '%s produces a string Cookie header and a reusable cache',
  async (_, result) => {
    browser.mockResolvedValue(result);
    const headers = await new DouyinSite().getRequestHeaders();
    expect(headers.cookie).toBe('ttwid=fixture');
    expect(
      Object.values(headers).every(value => typeof value === 'string'),
    ).toBe(true);
    expect(await DouyinSite.getDouyinDefaultCookie()).toBe('ttwid=fixture');
    expect(browser).toHaveBeenCalledTimes(1);
    expect(head).not.toHaveBeenCalled();
  },
);

test.each([
  { error: null, data: { unsupported: 'value' } },
  { error: 'script failed', data: 'ttwid=must-not-use' },
])(
  'failed or malformed browser output cannot poison the cookie cache',
  async result => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    browser.mockResolvedValueOnce(result).mockResolvedValueOnce({
      error: null,
      data: 'ttwid=retried',
    });
    expect(await DouyinSite.getDouyinDefaultCookie()).toBe('');
    expect(await DouyinSite.getDouyinDefaultCookie()).toBe('ttwid=retried');
    expect(browser).toHaveBeenCalledTimes(2);
  },
);

test('a missing browser string falls back to HTTP cookie headers without object coercion', async () => {
  browser.mockResolvedValue({ error: null, data: {} });
  head.mockResolvedValue({
    headers: { 'set-cookie': ['ttwid=fallback; Path=/'] },
  });
  expect((await new DouyinSite().getRequestHeaders()).cookie).toBe(
    'ttwid=fallback',
  );
});

test.each([
  'fixture-signature',
  { error: null, data: 'fixture-signature' },
  { error: null, data: { 'X-Bogus': 'fixture-signature' } },
])('signature output uses the same SDK string boundary', async result => {
  browser.mockResolvedValue(result);
  await expect(new DouyinSite().getSignature('1', '2')).resolves.toBe(
    'fixture-signature',
  );
});

test.each([
  { error: 'script failed', data: 'must-not-use' },
  { error: null, data: { unsupported: true } },
])(
  'a failed or malformed signing result remains a connection error',
  async result => {
    browser.mockResolvedValue(result);
    await expect(new DouyinSite().getSignature('1', '2')).rejects.toThrow(
      /签名/,
    );
  },
);
