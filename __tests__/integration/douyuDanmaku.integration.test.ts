import axios from 'axios';
import { DouyuSite } from '../../src/pages/home/core/api/douyuSite';
import { DouyuDanmaku } from '../../src/pages/home/core/danmaku/douyuDanmaku';

test('receives a real chat message from a current Douyu room', async () => {
  axios.defaults.adapter = 'fetch';
  const rooms = await new DouyuSite().getRecommendRooms();
  expect(rooms.items.length).toBeGreaterThan(0);

  const danmaku = new DouyuDanmaku();
  try {
    const message = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for Douyu chat message')),
        20000,
      );
      danmaku.onMessage(msg => {
        if (msg.type === 'chat') {
          clearTimeout(timer);
          resolve(msg);
        }
      });
    });
    await danmaku.connect(rooms.items[0].roomId);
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
