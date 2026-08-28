import { HuyaDanmaku } from '../../src/pages/home/core/danmaku/huyaDanmaku';
import { TarsWriter } from '../../src/pages/home/core/common/tars';

function pushPacket(uri: number, payload: Uint8Array) {
  const push = new TarsWriter();
  push.writeInt(0, 0);
  push.writeInt(uri, 1);
  push.writeBytes(payload, 2);
  push.writeInt(0, 3);
  const command = new TarsWriter();
  command.writeInt(7, 0);
  command.writeBytes(push.toUint8Array(), 1);
  return command.toUint8Array();
}

test('builds the same compact TARS join packet as the Dart implementation', () => {
  const packet = new HuyaDanmaku().getJoinData(123, 456, 789);
  expect(Array.from(packet)).toEqual([
    0x00, 0x01, 0x1d, 0x00, 0x00, 0x10, 0x00, 0x7b, 0x10, 0x01, 0x26,
    0x00, 0x36, 0x00, 0x41, 0x01, 0xc8, 0x51, 0x03, 0x15, 0x6c, 0x7c,
  ]);
});

test('decodes Huya chat and online push packets', () => {
  const messages: any[] = [];
  const danmaku = new HuyaDanmaku();
  danmaku.onMessage((message) => messages.push(message));

  const chat = new TarsWriter();
  chat.writeStruct(0, (sender) => {
    sender.writeInt(10, 0);
    sender.writeInt(20, 1);
    sender.writeString('主播观众', 2);
    sender.writeInt(1, 3);
  });
  chat.writeString('迁移成功', 3);
  chat.writeStruct(6, (bullet) => {
    bullet.writeInt(0xff6600, 0);
    bullet.writeInt(4, 1);
  });
  danmaku.decodeMessage(pushPacket(1400, chat.toUint8Array()));

  const online = new TarsWriter();
  online.writeInt(123456, 0);
  danmaku.decodeMessage(pushPacket(8006, online.toUint8Array()));

  expect(messages).toEqual([
    expect.objectContaining({
      type: 'chat',
      userName: '主播观众',
      content: '迁移成功',
      color: '#ff6600',
    }),
    { type: 'online', data: 123456 },
  ]);
});
