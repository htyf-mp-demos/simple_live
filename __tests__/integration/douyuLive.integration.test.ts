import axios from 'axios';
import { DouyuSite } from '../../src/pages/home/core/api/douyuSite';
import { expectContinuousStream } from './liveStreamTestHelper';

test('gets a current Douyu room and a working playback URL', async () => {
  axios.defaults.adapter = 'fetch';
  const site = new DouyuSite();
  const rooms = await site.getRecommendRooms();
  expect(rooms.items.length).toBeGreaterThan(0);
  const detail = await site.getRoomDetail(rooms.items[0].roomId);
  expect(detail.data).toContain('sign=');
  const qualities = await site.getPlayQualities(detail);
  const result = await site.getPlayUrls(detail, qualities[0]);
  expect(result.urls.length).toBeGreaterThan(0);
  await expectContinuousStream(result.urls[0]);
}, 30000);
