import axios from 'axios';
import { BilibiliSite } from '../../src/pages/home/core/api/bilibiliSite';
import { BilibiliDanmaku } from '../../src/pages/home/core/danmaku/bilibiliDanmaku';

test('receives a real chat message from a current Bilibili room', async () => {
  axios.defaults.adapter = 'fetch';
  const site = new BilibiliSite();
  const rooms = await site.getRecommendRooms();
  expect(rooms.items.length).toBeGreaterThan(0);
  const detail = await site.getRoomDetail(rooms.items[0].roomId);

  const danmaku = new BilibiliDanmaku();
  try {
    const message = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for Bilibili chat message')),
        20000,
      );
      danmaku.onMessage(msg => {
        if (msg.type === 'chat') {
          clearTimeout(timer);
          resolve(msg);
        }
      });
    });
    await danmaku.connect(detail.danmakuData);
    await expect(message).resolves.toEqual(
      expect.objectContaining({
        type: 'chat',
        content: expect.any(String),
      }),
    );
  } finally {
    await danmaku.disconnect();
  }
}, 30000);
