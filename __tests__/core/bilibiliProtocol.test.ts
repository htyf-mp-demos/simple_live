/**
 * @jest-environment node
 * @jest-environment-options {"customExportConditions":["react-native","browser"]}
 */
import { brotliCompressSync, deflateSync } from 'node:zlib';
import { BilibiliDanmaku } from '../../src/pages/home/core/danmaku/bilibiliDanmaku';
import { HuyaDanmaku } from '../../src/pages/home/core/danmaku/huyaDanmaku';

class Socket {
  static OPEN = 1;
  static instance: Socket;
  readyState = 0;
  binaryType = '';
  sent: (ArrayBuffer | Uint8Array)[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  constructor() {
    Socket.instance = this;
  }
  send(bytes: ArrayBuffer | Uint8Array) {
    this.sent.push(bytes);
  }
  close() {
    this.readyState = 3;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
}
const original = globalThis.WebSocket;
let client: BilibiliDanmaku;
beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(globalThis, { WebSocket: Socket });
  client = new BilibiliDanmaku();
});
afterEach(async () => {
  await client.disconnect();
  globalThis.WebSocket = original;
  jest.useRealTimers();
});
function packet(
  operation: number,
  version: number,
  body: Uint8Array = new Uint8Array(),
) {
  const bytes = new Uint8Array(16 + body.length),
    view = new DataView(bytes.buffer);
  view.setUint32(0, bytes.length);
  view.setUint16(4, 16);
  view.setUint16(6, version);
  view.setUint32(8, operation);
  view.setUint32(12, 1);
  bytes.set(body, 16);
  return bytes;
}
const args = {
  roomId: 100,
  token: 'fixture-token',
  serverHost: 'chat.example.test',
  buvid: 'fixture-buvid',
  uid: 0,
  cookie: '',
};
async function open() {
  const promise = client.connect(args);
  Socket.instance.open();
  await promise;
  return Socket.instance;
}
const chat = (text: string) =>
  packet(
    5,
    0,
    new TextEncoder().encode(
      JSON.stringify({
        cmd: 'DANMU_MSG',
        info: [[0, 0, 0, 0xff6600], text, [1, '测试观众']],
      }),
    ),
  );

test('Bilibili negotiates the original Brotli protocol and only emits one ready event per socket open', async () => {
  const events: any[] = [];
  client.onMessage(message => events.push(message));
  const socket = await open();
  const join = JSON.parse(
    new TextDecoder().decode(
      new Uint8Array(socket.sent[0] as ArrayBuffer).subarray(16),
    ),
  );
  expect(join).toMatchObject({
    protover: 3,
    roomid: 100,
    uid: 0,
    key: 'fixture-token',
  });
  expect(events.filter(x => x.type === 'ready')).toHaveLength(1);
  socket.onmessage?.({
    data: packet(8, 1, new TextEncoder().encode('{"code":0}')),
  });
  expect(events.filter(x => x.type === 'ready')).toHaveLength(1);
});

test.each([
  { version: 2, compress: deflateSync },
  { version: 3, compress: brotliCompressSync },
])(
  'decodes protocol $version compressed nested chat and online packets',
  async ({ version, compress }) => {
    const events: any[] = [];
    client.onMessage(message => events.push(message));
    const socket = await open();
    const online = new Uint8Array(4);
    new DataView(online.buffer).setUint32(0, 98765);
    const inner = Buffer.concat([
      chat('欢迎来到直播间，测试弹幕🙂'),
      packet(3, 1, online),
    ]);
    const outer = packet(5, version, compress(inner));
    const padded = new Uint8Array(outer.length + 8);
    padded.set(outer, 4);
    socket.onmessage?.({ data: padded.subarray(4, padded.length - 4) });
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'chat',
          userName: '测试观众',
          content: '欢迎来到直播间，测试弹幕🙂',
          color: '#ff6600',
        }),
        expect.objectContaining({ type: 'online', data: 98765 }),
      ]),
    );
  },
);

test('Huya connection sends the same channel tuple as the original joinRoom call', async () => {
  const huya = new HuyaDanmaku();
  try {
    const pending = huya.connect({ ayyuid: 123, topSid: 456, subSid: 789 });
    Socket.instance.open();
    await pending;
    expect([...new Uint8Array(Socket.instance.sent[0])]).toEqual([
      ...huya.getJoinData(123, 456, 456),
    ]);
  } finally {
    await huya.disconnect();
  }
});

test('Brotli raw notification JSON remains readable without inner packet headers', async () => {
  const events: any[] = [];
  client.onMessage(message => events.push(message));
  const socket = await open();
  const raw = chat('原版通知').subarray(16);
  socket.onmessage?.({ data: packet(5, 3, brotliCompressSync(raw)) });
  expect(events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ type: 'chat', content: '原版通知' }),
    ]),
  );
});
