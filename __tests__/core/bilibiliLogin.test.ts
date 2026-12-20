import {
  BilibiliQRLogin,
  cookieHeaderFromResponse,
  isBilibiliLoginDestination,
  normalizeDouyinCookie,
  QRLoginAPI,
} from '../../src/services/bilibiliLogin';

const generated = {
  key: 'test-key',
  url: 'https://passport.bilibili.com/test-login',
};
function setup() {
  const api: jest.Mocked<QRLoginAPI> = {
    generate: jest.fn().mockResolvedValue(generated),
    poll: jest.fn().mockResolvedValue({ code: 86101 }),
  };
  const login = jest.fn().mockResolvedValue(true),
    done = jest.fn();
  return {
    api,
    login,
    done,
    controller: new BilibiliQRLogin(api, login, done),
  };
}
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('QR scan, confirmation and success transitions call login once and stop polling', async () => {
  const { api, login, done, controller } = setup();
  api.poll
    .mockResolvedValueOnce({ code: 86090 })
    .mockResolvedValueOnce({ code: 0, cookie: 'fake=test' });
  await controller.start();
  expect(controller.getSnapshot()).toMatchObject({
    status: 'unscanned',
    url: generated.url,
  });
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().status).toBe('scanned');
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().status).toBe('success');
  expect(login).toHaveBeenCalledWith('fake=test');
  expect(done).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(9000);
  expect(api.poll).toHaveBeenCalledTimes(2);
});

test('expired QR stops, refresh generates a new QR, leaving page cancels polling', async () => {
  const { api, controller } = setup();
  api.poll.mockResolvedValueOnce({ code: 86038 });
  await controller.start();
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().status).toBe('expired');
  await jest.advanceTimersByTimeAsync(9000);
  expect(api.poll).toHaveBeenCalledTimes(1);
  await controller.start();
  expect(api.generate).toHaveBeenCalledTimes(2);
  controller.stop();
  await jest.advanceTimersByTimeAsync(9000);
  expect(api.poll).toHaveBeenCalledTimes(1);
});

test('slow requests cannot overlap and their result is ignored after refresh', async () => {
  const { api, controller, login } = setup();
  let resolve!: (value: { code: number; cookie: string }) => void;
  api.poll.mockReturnValueOnce(
    new Promise(r => {
      resolve = r;
    }),
  );
  await controller.start();
  await jest.advanceTimersByTimeAsync(12000);
  expect(api.poll).toHaveBeenCalledTimes(1);
  await controller.start();
  resolve({ code: 0, cookie: 'obsolete=test' });
  await Promise.resolve();
  await Promise.resolve();
  expect(login).not.toHaveBeenCalled();
  expect(controller.getSnapshot().status).toBe('unscanned');
  controller.stop();
});

test('network errors retry; successful code without cookie does not fake success', async () => {
  const { api, controller, login, done } = setup();
  api.poll
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ code: 0 });
  await controller.start();
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().message).toContain('正在重试');
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().status).toBe('failed');
  expect(login).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
});

test('failed account validation and QR generation remain retryable', async () => {
  const { api, controller, login, done } = setup();
  api.generate.mockRejectedValueOnce(new Error('offline'));
  await controller.start();
  expect(controller.getSnapshot().status).toBe('failed');
  login.mockResolvedValue(false);
  api.poll.mockResolvedValueOnce({ code: 0, cookie: 'fake=test' });
  await controller.start();
  await jest.advanceTimersByTimeAsync(3000);
  expect(controller.getSnapshot().status).toBe('failed');
  expect(done).not.toHaveBeenCalled();
});

test('Cookie headers support merged Expires attributes without leaking them into request cookies', () => {
  expect(
    cookieHeaderFromResponse([
      'a=one; Path=/; HttpOnly',
      'b=two; Domain=.bilibili.com',
    ]),
  ).toBe('a=one;b=two');
  expect(
    cookieHeaderFromResponse(
      'a=one; Expires=Wed, 21 Oct 2030 07:28:00 GMT, b=two; Path=/',
    ),
  ).toBe('a=one;b=two');
  expect(cookieHeaderFromResponse(undefined)).toBe('');
  expect(cookieHeaderFromResponse('a=one\r\nunsafe')).toBe('');
});

test('web capture only triggers for original HTTPS destinations; Douyin accepts raw/prefixed ttwid', () => {
  expect(isBilibiliLoginDestination('https://m.bilibili.com/')).toBe(true);
  expect(isBilibiliLoginDestination('https://www.bilibili.com/')).toBe(true);
  for (const value of [
    'http://m.bilibili.com',
    'https://m.bilibili.com.attacker.test',
    'https://passport.bilibili.com/login',
    'bilibili://login',
  ])
    expect(isBilibiliLoginDestination(value)).toBe(false);
  expect(normalizeDouyinCookie(' abc ')).toBe('ttwid=abc');
  expect(normalizeDouyinCookie(' ttwid=abc ')).toBe('ttwid=abc');
  expect(normalizeDouyinCookie(' ')).toBe('');
});
