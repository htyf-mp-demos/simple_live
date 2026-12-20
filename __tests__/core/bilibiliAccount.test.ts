import { BilibiliAccount } from '../../src/services/BilibiliAccount';

function setup(initial = '') {
  let saved = initial;
  const deps = {
    readCookie: jest.fn(async () => saved),
    writeCookie: jest.fn(async (cookie: string) => {
      saved = cookie;
    }),
    applyCookie: jest.fn(),
    getUser: jest
      .fn<
        Promise<{ code: number; data?: { uname?: string; mid?: number } }>,
        [string]
      >()
      .mockResolvedValue({ code: 0, data: { uname: '测试用户', mid: 123 } }),
    clearWebCookies: jest.fn(async () => {}),
  };
  return { account: new BilibiliAccount(deps), deps, saved: () => saved };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}

test('saved cookies are unverified until the original account API succeeds, and UI never receives credentials', async () => {
  const { account, deps } = setup('test-session');
  await account.initialize();
  expect(account.getSnapshot()).toMatchObject({
    hasCookie: true,
    verified: false,
    name: '未登录',
  });
  const request = deferred<{
    code: number;
    data: { uname: string; mid: number };
  }>();
  deps.getUser.mockReturnValueOnce(request.promise);
  const loading = account.refresh();
  await Promise.resolve();
  expect(account.getSnapshot().checking).toBe(true);
  request.resolve({ code: 0, data: { uname: '测试用户', mid: 123 } });
  await loading;
  expect(account.getSnapshot()).toMatchObject({
    verified: true,
    checking: false,
    name: '测试用户',
    uid: 123,
  });
  expect(JSON.stringify(account.getSnapshot())).not.toContain('test-session');
  expect(deps.applyCookie).toHaveBeenLastCalledWith('test-session', 123);
});

test('invalid cookie never reports success and clears persisted/client/web session', async () => {
  const { account, deps, saved } = setup();
  deps.getUser.mockResolvedValue({ code: -101 });
  await account.setCookie(' invalid-test-cookie ');
  expect(saved()).toBe('');
  expect(account.getSnapshot()).toMatchObject({
    verified: false,
    hasCookie: false,
    checking: false,
  });
  expect(account.getSnapshot().message).toContain('登录已失效');
  expect(deps.applyCookie).toHaveBeenLastCalledWith('');
  expect(deps.clearWebCookies).toHaveBeenCalledTimes(1);
});

test('network failure preserves saved cookie and permits explicit retry', async () => {
  const { account, deps, saved } = setup();
  deps.getUser.mockRejectedValueOnce(new Error('network unavailable'));
  await account.setCookie('local-test-cookie');
  expect(saved()).toBe('local-test-cookie');
  expect(account.getSnapshot()).toMatchObject({
    verified: false,
    hasCookie: true,
    checking: false,
  });
  expect(account.getSnapshot().message).toContain('重试');
  await account.refresh();
  expect(account.getSnapshot()).toMatchObject({ verified: true, message: '' });
});

test('an old account request cannot restore a session after logout', async () => {
  const { account, deps } = setup('old-test-cookie');
  const request = deferred<{
    code: number;
    data: { uname: string; mid: number };
  }>();
  deps.getUser.mockReturnValueOnce(request.promise);
  const loading = account.refresh();
  await account.initialize();
  await account.logout();
  request.resolve({ code: 0, data: { uname: '旧用户', mid: 123 } });
  await loading;
  expect(account.getSnapshot()).toMatchObject({
    hasCookie: false,
    verified: false,
    uid: 0,
    name: '未登录',
  });
  expect(deps.applyCookie).toHaveBeenLastCalledWith('');
});

test('an old invalid response cannot clear a newly validated account', async () => {
  const { account, deps, saved } = setup('old-test-cookie');
  const old = deferred<{ code: number }>();
  deps.getUser.mockReturnValueOnce(old.promise);
  const loading = account.refresh();
  await account.initialize();
  await account.setCookie('new-test-cookie');
  old.resolve({ code: -101 });
  await loading;
  expect(saved()).toBe('new-test-cookie');
  expect(account.getSnapshot()).toMatchObject({
    verified: true,
    name: '测试用户',
  });
  expect(deps.clearWebCookies).not.toHaveBeenCalled();
});

test('malformed successful responses are not login success, and failed persistence is surfaced', async () => {
  const { account, deps } = setup();
  deps.getUser.mockResolvedValueOnce({ code: 0 });
  await account.setCookie('test-cookie');
  expect(account.getSnapshot()).toMatchObject({
    verified: false,
    hasCookie: true,
  });
  deps.writeCookie.mockRejectedValueOnce(new Error('disk full'));
  await expect(account.setCookie('other-test-cookie')).rejects.toThrow(
    'disk full',
  );
  expect(deps.applyCookie).not.toHaveBeenCalledWith('other-test-cookie');
});

test('sync reload applies newly persisted credentials and invalidates an old account request', async () => {
  const { account, deps } = setup('old-test-cookie');
  const old = deferred<{
    code: number;
    data: { uname: string; mid: number };
  }>();
  deps.getUser.mockReturnValueOnce(old.promise);
  const loading = account.refresh();
  await account.initialize();
  deps.readCookie.mockResolvedValueOnce('synced-test-cookie');
  await account.reload();
  old.resolve({ code: 0, data: { uname: '旧账号', mid: 987 } });
  await loading;
  expect(deps.applyCookie).toHaveBeenLastCalledWith('synced-test-cookie', 123);
  expect(account.getSnapshot()).toMatchObject({
    name: '测试用户',
    uid: 123,
    verified: true,
  });
});
