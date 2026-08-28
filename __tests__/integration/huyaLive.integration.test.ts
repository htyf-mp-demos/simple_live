import axios from 'axios';
import { HuyaSite } from '../../src/pages/home/core/api/huyaSite';
import { expectContinuousStream } from './liveStreamTestHelper';

test('gets a current Huya room and signed playback URLs', async () => {
  axios.defaults.adapter = 'fetch';
  const site = new HuyaSite();
  const rooms = await site.getRecommendRooms();
  expect(rooms.items.length).toBeGreaterThan(0);
  const detail = await site.getRoomDetail(rooms.items[0].roomId);
  expect(detail.danmakuData).toEqual(
    expect.objectContaining({
      ayyuid: expect.any(Number),
      topSid: expect.any(Number),
      subSid: expect.any(Number),
    }),
  );
  const qualities = await site.getPlayQualities(detail);
  const result = await site.getPlayUrls(detail, qualities[0]);
  expect(result.urls.length).toBeGreaterThan(0);
  expect(result.urls[0]).toContain('wsSecret=');
  await expectContinuousStream(result.urls[0], result.headers, 12000);
}, 40000);
