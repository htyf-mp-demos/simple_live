import axios from 'axios';
import { BilibiliSite } from '../../src/pages/home/core/api/bilibiliSite';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = axios.get as jest.Mock;
const ownedCookie = 'buvid3=owned-b3;buvid4=owned-b4;';
let site: BilibiliSite;
const room = () => ({
  data: {
    code: 0,
    data: {
      room_info: {
        room_id: 123,
        title: 'Owned room',
        cover: '',
        online: 42,
        live_status: 1,
        description: '',
        live_start_time: 1,
      },
      anchor_info: { base_info: { uname: 'Owned anchor', face: '' } },
    },
  },
});
const danmaku = () => ({
  data: {
    code: 0,
    data: {
      token: 'owned-test-token',
      host_list: [{ host: 'chat.example' }],
    },
  },
});
const keys = () => ({
  data: {
    code: -101,
    data: {
      wbi_img: {
        img_url: `https://i.test/${'c'.repeat(32)}.png`,
        sub_url: `https://i.test/${'d'.repeat(32)}.png`,
      },
    },
  },
});
const paths = () => get.mock.calls.map(call => new URL(call[0]).pathname);

beforeEach(() => {
  get.mockReset();
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  site = new BilibiliSite();
  site.setUserCookie(ownedCookie);
  jest.spyOn(site, 'getHeader').mockImplementation(async () => ({
    cookie: site.cookie,
    'user-agent': 'owned-test',
    referer: 'owned-test',
  }));
});

test('initial room rejection refreshes signing once and completes the actual room/danmaku chain', async () => {
  get
    .mockResolvedValueOnce({ data: { code: -352, message: 'first rejection' } })
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(room())
    .mockResolvedValueOnce(danmaku());
  await expect(site.getRoomDetail('1')).resolves.toMatchObject({
    roomId: '123',
    status: true,
    danmakuData: { roomId: 123, token: 'owned-test-token' },
  });
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/x/web-interface/nav',
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/xlive/web-room/v1/index/getDanmuInfo',
  ]);
  expect(get.mock.calls[0][1].params.room_id).toBe('1');
  expect(get.mock.calls[2][1].params.room_id).toBe('1');
  expect(get.mock.calls[0][1].params.w_rid).not.toBe(
    get.mock.calls[2][1].params.w_rid,
  );
  expect(get.mock.calls[3][1].params.id).toBe('123');
  expect(site.cookie).toBe(ownedCookie);
  expect(site.buvid3).toBe('owned-b3');
  for (const [, config] of get.mock.calls) {
    expect(config.withCredentials).toBe(false);
    expect(config.headers.cookie).toBe(ownedCookie);
  }
});

test('initial danmaku rejection recovers without repeating the successful room lookup', async () => {
  get
    .mockResolvedValueOnce(room())
    .mockResolvedValueOnce({
      data: { code: -352, message: 'first danmaku rejection' },
    })
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(danmaku());
  await expect(site.getRoomDetail('1')).resolves.toMatchObject({
    roomId: '123',
    danmakuData: { token: 'owned-test-token' },
  });
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/xlive/web-room/v1/index/getDanmuInfo',
    '/x/web-interface/nav',
    '/xlive/web-room/v1/index/getDanmuInfo',
  ]);
  expect(get.mock.calls[1][1].params.id).toBe('123');
  expect(get.mock.calls[3][1].params.id).toBe('123');
  expect(get.mock.calls[1][1].params.w_rid).not.toBe(
    get.mock.calls[3][1].params.w_rid,
  );
});

test('a persistent room rejection stops after one signing recovery and one public attempt', async () => {
  get
    .mockResolvedValueOnce({ data: { code: -352, message: 'first rejection' } })
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce({ data: { code: -352, message: 'still rejected' } });
  await expect(site.getRoomDetail('1')).rejects.toThrow(
    /房间.*-352.*still rejected/,
  );
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/x/web-interface/nav',
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/room/v1/Room/get_info',
  ]);
  expect(site.cookie).toBe(ownedCookie);
});

test('a failed signing refresh reports the original room rejection and leaves account/device state intact', async () => {
  get
    .mockResolvedValueOnce({
      data: { code: -352, message: 'original rejection' },
    })
    .mockRejectedValueOnce(new Error('owned nav outage'));
  await expect(site.getRoomDetail('1')).rejects.toThrow(
    /房间.*-352.*original rejection/,
  );
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/x/web-interface/nav',
    '/room/v1/Room/get_info',
  ]);
  expect(site.cookie).toBe(ownedCookie);
  expect(site.buvid4).toBe('owned-b4');
});

test('a late Home rejection reuses keys refreshed by room entry without another invalidation', async () => {
  const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => {
      resolve = done;
    });
    return { promise, resolve };
  };
  const firstRoom = deferred<unknown>(),
    firstHome = deferred<unknown>();
  const roomSent = deferred<void>(),
    homeSent = deferred<void>();
  let roomCalls = 0,
    homeCalls = 0;
  get.mockImplementation((url: string) => {
    if (url.endsWith('/nav')) return Promise.resolve(keys());
    if (url.endsWith('/getInfoByRoom')) {
      if (++roomCalls === 1) {
        roomSent.resolve();
        return firstRoom.promise;
      }
      return Promise.resolve(room());
    }
    if (url.endsWith('/getDanmuInfo')) return Promise.resolve(danmaku());
    if (url.endsWith('/getListByArea')) {
      if (++homeCalls === 1) {
        homeSent.resolve();
        return firstHome.promise;
      }
      return Promise.resolve({ data: { code: 0, data: { list: [] } } });
    }
    throw new Error('Unexpected endpoint');
  });
  const roomRequest = site.getRoomDetail('1');
  await roomSent.promise;
  const homeRequest = site.getRecommendRooms(2);
  await homeSent.promise;
  firstRoom.resolve({ data: { code: -352, message: 'old room signature' } });
  await expect(roomRequest).resolves.toMatchObject({ roomId: '123' });
  firstHome.resolve({
    data: { code: -352, message: 'late old Home signature' },
  });
  await expect(homeRequest).resolves.toEqual({ hasMore: false, items: [] });
  expect(
    paths().filter(value => value === '/x/web-interface/nav'),
  ).toHaveLength(1);
  expect([roomCalls, homeCalls]).toEqual([2, 2]);
  const homeConfigs = get.mock.calls
    .filter(call => call[0].endsWith('/getListByArea'))
    .map(call => call[1]);
  expect(homeConfigs[0].params.page).toBe('2');
  expect(homeConfigs[1].params.page).toBe('2');
  expect(homeConfigs[0].params.w_rid).not.toBe(homeConfigs[1].params.w_rid);
  expect(site.cookie).toBe(ownedCookie);
});

test('persistent danmaku rejection stops without restarting room entry', async () => {
  get
    .mockResolvedValueOnce(room())
    .mockResolvedValueOnce({
      data: { code: -352, message: 'first danmaku rejection' },
    })
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce({ data: { code: -352, message: 'still rejected' } });
  await expect(site.getRoomDetail('1')).rejects.toThrow(
    /弹幕.*-352.*still rejected/,
  );
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/xlive/web-room/v1/index/getDanmuInfo',
    '/x/web-interface/nav',
    '/xlive/web-room/v1/index/getDanmuInfo',
  ]);
});

test('other room API errors are not retried or masked as signature failures', async () => {
  get.mockResolvedValueOnce({
    data: { code: -500, message: 'service unavailable' },
  });
  await expect(site.getRoomDetail('1')).rejects.toThrow(
    /房间.*-500.*service unavailable/,
  );
  expect(get).toHaveBeenCalledTimes(1);
});
