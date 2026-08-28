import { gzip } from 'pako';
import { ProtobufWriter } from '../../src/pages/home/core/common/protobuf';
import { DouyinDanmaku } from '../../src/pages/home/core/danmaku/douyinDanmaku';
import {
  encodePushFrame,
  getDouyinMsStub,
} from '../../src/pages/home/core/danmaku/douyinProto';

function nestedMessage(method: string, payload: Uint8Array) {
  const message = new ProtobufWriter();
  message.writeString(1, method);
  message.writeBytes(2, payload);
  return message.toUint8Array();
}

test('encodes Douyin heartbeat frame with the expected protobuf wire bytes', () => {
  expect(Array.from(encodePushFrame('hb'))).toEqual([0x3a, 0x02, 0x68, 0x62]);
});

test('builds the same Douyin MS-STUB input digest as the Dart source', () => {
  expect(getDouyinMsStub('123', '456')).toBe(
    'cc7c67b1b2ac2282e581f3c09fd079e8',
  );
});

test('decodes gzipped Douyin chat and online messages', () => {
  const user = new ProtobufWriter();
  user.writeString(3, '抖音观众');
  const chat = new ProtobufWriter();
  chat.writeBytes(2, user.toUint8Array());
  chat.writeString(3, '弹幕迁移成功');
  const online = new ProtobufWriter();
  online.writeInt(7, 98765);

  const response = new ProtobufWriter();
  response.writeBytes(1, nestedMessage('WebcastChatMessage', chat.toUint8Array()));
  response.writeBytes(
    1,
    nestedMessage('WebcastRoomUserSeqMessage', online.toUint8Array()),
  );
  const frame = encodePushFrame('hb', 42n, gzip(response.toUint8Array()));

  const messages: any[] = [];
  const danmaku = new DouyinDanmaku();
  danmaku.onMessage((message) => messages.push(message));
  danmaku.decodeMessage(
    frame.buffer.slice(frame.byteOffset, frame.byteOffset + frame.byteLength) as ArrayBuffer,
  );

  expect(messages).toEqual([
    expect.objectContaining({
      type: 'chat',
      userName: '抖音观众',
      content: '弹幕迁移成功',
    }),
    expect.objectContaining({ type: 'online', data: 98765 }),
  ]);
});
