import axios from 'axios';
import { BilibiliSite } from '../../src/pages/home/core/api/bilibiliSite';
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = axios.get as jest.Mock;
const ownedCookie = 'SESSDATA=owned-account;buvid3=owned-b3;buvid4=owned-b4;';
const rejection = () => ({ data: { code: -352, message: '-352' } });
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
const publicRoom = (overrides: object = {}) => ({
  data: {
    code: 0,
    data: {
      room_id: 7734200,
      short_id: 6,
      uid: 88,
      title: 'Public room',
      user_cover: 'https://i.test/cover.jpg',
      keyframe: 'https://i.test/keyframe.jpg',
      online: 42,
      live_status: 1,
      description: 'Public introduction',
      live_time: '2026-10-30 04:00:00',
      ...overrides,
    },
  },
});
const anchor = (overrides: object = {}) => ({
  data: {
    code: 0,
    data: {
      info: {
        uid: 88,
        uname: 'Public anchor',
        face: 'https://i.test/avatar.jpg',
        ...overrides,
      },
    },
  },
});
const danmaku = () => ({
  data: {
    code: 0,
    data: { token: 'owned-token', host_list: [{ host: 'chat.example.test' }] },
  },
});
const paths = () => get.mock.calls.map(([url]) => new URL(url).pathname);
let site: BilibiliSite;
beforeEach(() => {
  get.mockReset();
  BilibiliSite.kImgKey = 'a'.repeat(32);
  BilibiliSite.kSubKey = 'b'.repeat(32);
  site = new BilibiliSite();
  site.setUserCookie(ownedCookie);
  jest.spyOn(site, 'getHeader').mockImplementation(async () => ({
    cookie: site.cookie,
    'user-agent': 'owned-test',
    referer: 'https://live.bilibili.com/',
  }));
});

test('room7734200 persistent web -352 uses validated official public room and anchor data before danmaku', async () => {
  get
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(publicRoom())
    .mockResolvedValueOnce(anchor())
    .mockResolvedValueOnce(danmaku());
  await expect(site.getRoomDetail('7734200')).resolves.toMatchObject({
    roomId: '7734200',
    title: 'Public room',
    userName: 'Public anchor',
    introduction: 'Public introduction',
    status: true,
    showTime: '1793304000',
    danmakuData: { roomId: 7734200, token: 'owned-token' },
  });
  expect(paths()).toEqual([
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/x/web-interface/nav',
    '/xlive/web-room/v1/index/getInfoByRoom',
    '/room/v1/Room/get_info',
    '/live_user/v1/UserInfo/get_anchor_in_room',
    '/xlive/web-room/v1/index/getDanmuInfo',
  ]);
  expect(get.mock.calls[3][1].params).toEqual({ room_id: '7734200' });
  expect(get.mock.calls[4][1].params).toEqual({ roomid: '7734200' });
  expect(site.cookie).toBe(ownedCookie);
  expect(site.buvid3).toBe('owned-b3');
  for (const [, config] of get.mock.calls) {
    expect(config.withCredentials).toBe(false);
    expect(config.headers.cookie).toBe(ownedCookie);
  }
});

test('a public short room resolves to the real room for anchor and danmaku requests', async () => {
  get
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(publicRoom())
    .mockResolvedValueOnce(anchor())
    .mockResolvedValueOnce(danmaku());
  await expect(site.getRoomDetail('6')).resolves.toMatchObject({
    roomId: '7734200',
    url: 'https://live.bilibili.com/6',
  });
  expect(get.mock.calls[3][1].params.room_id).toBe('6');
  expect(get.mock.calls[4][1].params.roomid).toBe('7734200');
  expect(get.mock.calls[5][1].params.id).toBe('7734200');
});

test.each([
  [
    'refused public room',
    () => ({ data: { code: -352, message: '-352' } }),
    () => anchor(),
  ],
  [
    'different room',
    () => publicRoom({ room_id: 999, short_id: 9 }),
    () => anchor(),
  ],
  ['invalid room shape', () => publicRoom({ uid: null }), () => anchor()],
  ['mismatched owner', () => publicRoom(), () => anchor({ uid: 999 })],
  ['invalid anchor shape', () => publicRoom(), () => anchor({ uname: null })],
])(
  'fallback %s preserves the original web error and never returns invented room data',
  async (_name, roomReply, anchorReply) => {
    get
      .mockResolvedValueOnce(rejection())
      .mockResolvedValueOnce(keys())
      .mockResolvedValueOnce(rejection())
      .mockResolvedValueOnce(roomReply())
      .mockResolvedValueOnce(anchorReply());
    await expect(site.getRoomDetail('7734200')).rejects.toThrow(
      '哔哩哔哩房间接口 (-352)：-352',
    );
    expect(paths().filter(p => p === '/room/v1/Room/get_info')).toHaveLength(1);
    expect(paths()).not.toContain('/xlive/web-room/v1/index/getDanmuInfo');
    expect(site.cookie).toBe(ownedCookie);
  },
);

test('a public transport outage stops once and preserves the original room rejection', async () => {
  get
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(rejection())
    .mockRejectedValueOnce(new Error('owned public outage'));
  await expect(site.getRoomDetail('7734200')).rejects.toThrow(
    '哔哩哔哩房间接口 (-352)：-352',
  );
  expect(get).toHaveBeenCalledTimes(4);
});

test('room errors other than -352 do not start the public alternative', async () => {
  get.mockResolvedValueOnce({
    data: { code: 19002005, message: 'room not found' },
  });
  await expect(site.getRoomDetail('7734200')).rejects.toThrow(
    /19002005.*room not found/,
  );
  expect(get).toHaveBeenCalledTimes(1);
});

test('empty user cover uses the actual public keyframe and offline/invalid dates do not invent elapsed time', async () => {
  get
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(keys())
    .mockResolvedValueOnce(rejection())
    .mockResolvedValueOnce(
      publicRoom({
        user_cover: '',
        live_status: 0,
        live_time: '0000-00-00 00:00:00',
      }),
    )
    .mockResolvedValueOnce(anchor())
    .mockResolvedValueOnce(danmaku());
  await expect(site.getRoomDetail('7734200')).resolves.toMatchObject({
    cover: 'https://i.test/keyframe.jpg',
    status: false,
    showTime: undefined,
  });
});

test('public room metadata remains available when the failed web signing refresh is offline', async () => {
  get
    .mockResolvedValueOnce(rejection())
    .mockRejectedValueOnce(new Error('owned nav outage'))
    .mockResolvedValueOnce(publicRoom())
    .mockResolvedValueOnce(anchor());
  await expect(site.getRoomInfo('7734200')).resolves.toMatchObject({
    room_info: { room_id: 7734200, live_start_time: 1793304000 },
    anchor_info: { base_info: { uname: 'Public anchor' } },
  });
  expect(get).toHaveBeenCalledTimes(4);
});
