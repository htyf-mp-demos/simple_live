import axios from 'axios';
import { BilibiliSite } from '../../src/pages/home/core/api/bilibiliSite';
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = axios.get as jest.Mock;
let site: BilibiliSite;
beforeEach(() => {
  get.mockReset();
  BilibiliSite.kImgKey = '';
  BilibiliSite.kSubKey = '';
  site = new BilibiliSite();
  jest
    .spyOn(site, 'getHeader')
    .mockResolvedValue({ cookie: '', 'user-agent': 'test', referer: 'test' });
});

test('nonzero room API code is reported instead of dereferencing missing room_info', async () => {
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get.mockResolvedValueOnce({ data: { code: -352, message: '请求被拦截' } });
  await expect(site.getRoomDetail('1')).rejects.toThrow(/-352.*请求被拦截/);
});

test('failed recommendations are an error, not a successful empty page', async () => {
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get.mockResolvedValueOnce({ data: { code: -500, message: '服务异常' } });
  await expect(site.getRecommendRooms(1)).rejects.toThrow(/-500/);
  expect(get).toHaveBeenCalledTimes(1);
});

test('legitimate empty recommendations still complete pagination', async () => {
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get.mockResolvedValueOnce({ data: { code: 0, data: { list: [] } } });
  await expect(site.getRecommendRooms(1)).resolves.toEqual({
    hasMore: false,
    items: [],
  });
});

test('recommendation rejection refreshes the cached signing parameters once and retries the same page', async () => {
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get
    .mockResolvedValueOnce({ data: { code: -352, message: '-352' } })
    .mockResolvedValueOnce({
      data: {
        code: -101,
        data: {
          wbi_img: {
            img_url: 'https://i.test/' + 'c'.repeat(32) + '.png',
            sub_url: 'https://i.test/' + 'd'.repeat(32) + '.png',
          },
        },
      },
    })
    .mockResolvedValueOnce({
      data: {
        code: 0,
        data: {
          list: [
            {
              roomid: 123,
              title: 'Live',
              cover: 'https://i.test/cover.jpg',
              uname: 'Anchor',
              online: 42,
            },
          ],
        },
      },
    });
  await expect(site.getRecommendRooms(2)).resolves.toEqual({
    hasMore: true,
    items: [
      {
        roomId: '123',
        title: 'Live',
        cover: 'https://i.test/cover.jpg@400w.jpg',
        userName: 'Anchor',
        online: 42,
      },
    ],
  });
  const calls = get.mock.calls;
  expect(calls.map(call => new URL(call[0]).pathname)).toEqual([
    '/xlive/web-interface/v1/second/getListByArea',
    '/x/web-interface/nav',
    '/xlive/web-interface/v1/second/getListByArea',
  ]);
  expect(calls[0][1].params.page).toBe('2');
  expect(calls[2][1].params.page).toBe('2');
  expect(calls[0][1].params.w_rid).not.toBe(calls[2][1].params.w_rid);
  expect(calls[0][1].headers).toEqual(calls[2][1].headers);
});

test('a repeated recommendation rejection stops after one refresh and preserves the final server error', async () => {
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get
    .mockResolvedValueOnce({ data: { code: -352, message: '-352' } })
    .mockResolvedValueOnce({
      data: {
        code: -101,
        data: {
          wbi_img: {
            img_url: 'https://i.test/' + 'c'.repeat(32) + '.png',
            sub_url: 'https://i.test/' + 'd'.repeat(32) + '.png',
          },
        },
      },
    })
    .mockResolvedValueOnce({ data: { code: -352, message: 'still rejected' } });
  await expect(site.getRecommendRooms(1)).rejects.toThrow(
    /-352.*still rejected/,
  );
  expect(get).toHaveBeenCalledTimes(3);
});

test('a second request signed before cache invalidation still joins the single refresh and retries', async () => {
  const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => {
      resolve = done;
    });
    return { promise, resolve };
  };
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  const firstResponse = deferred<unknown>(),
    navResponse = deferred<unknown>();
  const firstSent = deferred<void>(),
    secondSigned = deferred<void>();
  const resumeSecond = deferred<void>(),
    navSent = deferred<void>(),
    secondSent = deferred<void>();
  const originalKeys = site.getWbiKeys.bind(site);
  let reads = 0;
  jest.spyOn(site, 'getWbiKeys').mockImplementation(async () => {
    const read = ++reads,
      keys = await originalKeys();
    if (read === 2) {
      secondSigned.resolve();
      await resumeSecond.promise;
    }
    return keys;
  });
  const pages = new Map<string, number>();
  get.mockImplementation((url: string, options: any) => {
    if (url.endsWith('/nav')) {
      navSent.resolve();
      return navResponse.promise;
    }
    const page = options.params.page;
    pages.set(page, (pages.get(page) ?? 0) + 1);
    if (pages.get(page) === 1) {
      if (page === '1') {
        firstSent.resolve();
        return firstResponse.promise;
      }
      secondSent.resolve();
      return { data: { code: -352, message: '-352' } };
    }
    return { data: { code: 0, data: { list: [] } } };
  });
  const first = site.getRecommendRooms(1);
  await firstSent.promise;
  const second = site.getRecommendRooms(2).then(
    value => ({ value }),
    error => ({ error }),
  );
  await secondSigned.promise;
  firstResponse.resolve({ data: { code: -352, message: '-352' } });
  await navSent.promise;
  expect(BilibiliSite.kImgKey).toBe('');
  resumeSecond.resolve();
  await secondSent.promise;
  // Deliver the second rejection while the refresh is still pending.
  await Promise.resolve();
  navResponse.resolve({
    data: {
      code: -101,
      data: {
        wbi_img: {
          img_url: 'https://i.test/' + 'c'.repeat(32) + '.png',
          sub_url: 'https://i.test/' + 'd'.repeat(32) + '.png',
        },
      },
    },
  });
  await expect(first).resolves.toEqual({ hasMore: false, items: [] });
  await expect(second).resolves.toEqual({
    value: { hasMore: false, items: [] },
  });
  expect(pages).toEqual(
    new Map([
      ['1', 2],
      ['2', 2],
    ]),
  );
  expect(get.mock.calls.filter(([url]) => url.endsWith('/nav'))).toHaveLength(
    1,
  );
});

test('explicit Bilibili cookies are sent without native shared-store cookie merging', async () => {
  // RN0.86 XHR defaults credentials=true. RCTNetworking preloads the host
  // cookie store, then addValue appends our explicit Cookie using a comma.
  // Model that native boundary with disposable values, not real cookies.
  jest.restoreAllMocks();
  site = new BilibiliSite();
  site.setUserCookie(
    'SESSDATA=owned-test; buvid3=app-current; buvid4=app-current4',
  );
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  get.mockImplementation((url: string, options: any) => {
    const supplied = options.headers.cookie;
    const wireCookie =
      options.withCredentials === false
        ? supplied
        : 'buvid3=host-old, ' + supplied;
    if (url.endsWith('/nav'))
      return {
        data: {
          code: -101,
          data: {
            wbi_img: {
              img_url: 'https://i.test/' + 'c'.repeat(32) + '.png',
              sub_url: 'https://i.test/' + 'd'.repeat(32) + '.png',
            },
          },
        },
      };
    return {
      data: wireCookie.includes('host-old')
        ? { code: -352, message: 'conflicting cookie' }
        : {
            code: 0,
            data: {
              list: [
                {
                  roomid: 123,
                  title: 'Live',
                  cover: '',
                  uname: 'Anchor',
                  online: 42,
                },
              ],
            },
          },
    };
  });
  await expect(site.getRecommendRooms(1)).resolves.toMatchObject({
    items: [{ roomId: '123' }],
  });
  expect(site.cookie).toBe(
    'SESSDATA=owned-test; buvid3=app-current; buvid4=app-current4',
  );
});

test('anonymous bootstrap, signing and recommendation all keep the explicit Cookie boundary', async () => {
  jest.restoreAllMocks();
  site = new BilibiliSite();
  get.mockImplementation((url: string, options: any) => {
    if (options.withCredentials !== false)
      throw Error('Native shared cookies would be enabled');
    if (url.endsWith('/spi'))
      return { data: { code: 0, data: { b_3: 'owned3', b_4: 'owned4' } } };
    if (url.endsWith('/nav'))
      return {
        data: {
          code: -101,
          data: {
            wbi_img: {
              img_url: 'https://i.test/' + 'c'.repeat(32) + '.png',
              sub_url: 'https://i.test/' + 'd'.repeat(32) + '.png',
            },
          },
        },
      };
    return { data: { code: 0, data: { list: [] } } };
  });
  await expect(site.getRecommendRooms(1)).resolves.toEqual({
    hasMore: false,
    items: [],
  });
  expect(get.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
    '/x/frontend/finger/spi',
    '/x/web-interface/nav',
    '/xlive/web-interface/v1/second/getListByArea',
  ]);
});

test.each(['searchRooms', 'searchAnchors'] as const)(
  '%s preserves the server failure so the search page can retry',
  async method => {
    get.mockResolvedValueOnce({ data: { code: -352, message: '请求被拦截' } });
    await expect(site[method]('测试', 1)).rejects.toThrow(/-352.*请求被拦截/);
  },
);

test.each([
  ['searchRooms', { live_room: [] }],
  ['searchAnchors', []],
] as const)(
  '%s accepts an actual empty search response',
  async (method, result) => {
    get.mockResolvedValueOnce({ data: { code: 0, data: { result } } });
    await expect(site[method]('测试', 1)).resolves.toEqual({
      hasMore: false,
      items: [],
    });
  },
);

test('WBI key network failures remain retryable, without fabricated signing keys', async () => {
  get.mockRejectedValueOnce(new Error('offline'));
  await expect(site.getWbiKeys()).rejects.toThrow('offline');
  get.mockResolvedValueOnce({
    data: {
      data: {
        wbi_img: {
          img_url: 'https://i.test/abcdefghijklmnopqrstuvwxyz123456.png',
          sub_url: 'https://i.test/123456abcdefghijklmnopqrstuvwxyz.png',
        },
      },
    },
  });
  await expect(site.getWbiKeys()).resolves.toMatchObject({
    img_key: 'abcdefghijklmnopqrstuvwxyz123456',
  });
});

test('simultaneous page loads share one WBI key request', async () => {
  get.mockResolvedValue({
    data: {
      data: {
        wbi_img: {
          img_url: 'https://i.test/abcdefghijklmnopqrstuvwxyz123456.png',
          sub_url: 'https://i.test/123456abcdefghijklmnopqrstuvwxyz.png',
        },
      },
    },
  });
  await Promise.all([site.getWbiKeys(), site.getWbiKeys(), site.getWbiKeys()]);
  expect(get).toHaveBeenCalledTimes(1);
});

test('CDN prioritization preserves server stream order, so FLV is not accidentally reversed behind HLS', async () => {
  get.mockResolvedValueOnce({
    data: {
      code: 0,
      data: {
        playurl_info: {
          playurl: {
            stream: [
              {
                format: [
                  {
                    codec: [
                      {
                        base_url: '/live.flv',
                        url_info: [
                          { host: 'https://mcdn.example', extra: '?test=1' },
                          { host: 'https://cdn.example', extra: '?test=1' },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                format: [
                  {
                    codec: [
                      {
                        base_url: '/live.m3u8',
                        url_info: [
                          { host: 'https://cdn.example', extra: '?test=2' },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      },
    },
  });
  const detail = { roomId: '1' } as Parameters<BilibiliSite['getPlayUrls']>[0];
  const result = await site.getPlayUrls(detail, { quality: '测试', data: 250 });
  expect(result.urls).toEqual([
    'https://cdn.example/live.flv?test=1',
    'https://cdn.example/live.m3u8?test=2',
    'https://mcdn.example/live.flv?test=1',
  ]);
});
