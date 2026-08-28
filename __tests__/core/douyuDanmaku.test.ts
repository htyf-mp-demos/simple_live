import { DouyuDanmaku } from '../../src/pages/home/core/danmaku/douyuDanmaku';
import { DouyuSite } from '../../src/pages/home/core/api/douyuSite';
import md5 from 'md5';
import {
  standaloneMd5,
  standaloneMd5Source,
} from '../../src/pages/home/core/common/standaloneMd5';

test('serializes a complete Douyu login packet', () => {
  const body = 'type@=loginreq/roomid@=100/';
  const packet = (new DouyuDanmaku() as any).serializeDouyu(
    body,
  ) as ArrayBuffer;
  const view = new DataView(packet);

  expect(packet.byteLength).toBe(new TextEncoder().encode(body).length + 13);
  expect(view.getUint32(0, true)).toBe(packet.byteLength - 4);
  expect(view.getUint32(4, true)).toBe(packet.byteLength - 4);
  expect(view.getUint16(8, true)).toBe(689);
  expect(view.getUint8(packet.byteLength - 1)).toBe(0);
});

test('rewrites the dynamically decoded Douyu MD5 call without exposing its global name', async () => {
  const forbiddenName = 'Crypto' + 'JS';
  const html = `function ub98484234(rid) {
    var strc = "result = " + ${JSON.stringify(forbiddenName)} + ".MD5(rid).toString()";
    eval(strc);
    return result;
  }`;

  await expect(new DouyuSite().getPlayArgs(html, '100')).resolves.toBe(
    md5('100'),
  );
});

test.each(['', '100', '斗鱼直播', 'abc'.repeat(100)])(
  'matches the existing MD5 implementation for %p',
  value => {
    expect(standaloneMd5(value)).toBe(md5(value));
  },
);

test.each(['', '100', '斗鱼直播', 'abc'.repeat(100)])(
  'static injectable MD5 source matches for %p',
  value => {
    const injectedMd5 = new Function(`return (${standaloneMd5Source})`)();
    expect(injectedMd5(value)).toBe(md5(value));
  },
);
