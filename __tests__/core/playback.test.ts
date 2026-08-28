import {
  selectPlayUrl,
  vlcHeaderOptions,
} from '../../src/pages/home/core/common/playback';

test('selects the first usable CDN instead of assuming a third URL exists', () => {
  expect(selectPlayUrl({ urls: ['', 'https://cdn.example/live.flv'] })).toBe(
    'https://cdn.example/live.flv',
  );
});

test('maps stream request headers to VLC options', () => {
  expect(vlcHeaderOptions({
    'user-agent': 'live-agent',
    referer: 'https://live.example/',
    cookie: 'session=value',
  })).toEqual([
    '--http-user-agent=live-agent',
    '--http-referrer=https://live.example/',
    '--http-header=cookie: session=value',
  ]);
});
