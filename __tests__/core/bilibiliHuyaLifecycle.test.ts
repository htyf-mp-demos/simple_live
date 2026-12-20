import { BilibiliDanmaku } from '../../src/pages/home/core/danmaku/bilibiliDanmaku';
import { HuyaDanmaku } from '../../src/pages/home/core/danmaku/huyaDanmaku';

class Socket {
  static OPEN: number | undefined = 1;
  static instances: Socket[] = [];
  readyState = 0;
  binaryType = '';
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  sent: (Uint8Array | ArrayBuffer)[] = [];
  constructor(
    readonly url: string,
    _protocols?: unknown,
    readonly options?: unknown,
  ) {
    Socket.instances.push(this);
  }
  send(value: Uint8Array | ArrayBuffer) {
    this.sent.push(value);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  close() {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason: '' });
  }
  lost() {
    this.readyState = 3;
    this.onclose?.({ code: 1001, reason: 'Stream end' });
  }
}
const original = globalThis.WebSocket;
const cases = [
  {
    name: 'Bilibili',
    create: () => new BilibiliDanmaku(),
    args: {
      roomId: 100,
      token: 'fixture-token',
      serverHost: 'chat.example.test',
      buvid: 'fixture-buvid',
      uid: 0,
      cookie: '',
    },
  },
  {
    name: 'Huya',
    create: () => new HuyaDanmaku(),
    args: { ayyuid: 123, topSid: 456, subSid: 789 },
  },
];
let client: BilibiliDanmaku | HuyaDanmaku;
beforeEach(() => {
  jest.useFakeTimers();
  Socket.instances = [];
  Socket.OPEN = 1;
  Object.assign(globalThis, { WebSocket: Socket });
});
afterEach(async () => {
  await client?.disconnect();
  globalThis.WebSocket = original;
  jest.useRealTimers();
});
const bytes = (data: Uint8Array | ArrayBuffer) =>
  data instanceof Uint8Array ? [...data] : [...new Uint8Array(data)];

test.each(cases)(
  '$name rejoins the same room after a source five-second reconnect and emits ready on each open',
  async item => {
    client = item.create();
    const events: any[] = [];
    client.onMessage(message => events.push(message));
    const pending = client.connect(item.args);
    const old = Socket.instances[0];
    old.open();
    await pending;
    const login = bytes(old.sent[0]);
    old.lost();
    jest.advanceTimersByTime(4999);
    expect(Socket.instances).toHaveLength(1);
    jest.advanceTimersByTime(1);
    expect(Socket.instances).toHaveLength(2);
    Socket.instances[1].open();
    expect(bytes(Socket.instances[1].sent[0])).toEqual(login);
    expect(events.filter(message => message.type === 'ready')).toHaveLength(2);
    expect(events.some(message => /重连/.test(message.message || ''))).toBe(
      true,
    );
  },
);

test.each(cases)(
  '$name sends the source heartbeat at 60 seconds without requiring static OPEN',
  async item => {
    client = item.create();
    const pending = client.connect(item.args);
    Socket.instances[0].open();
    await pending;
    Socket.OPEN = undefined;
    jest.advanceTimersByTime(60000);
    expect(Socket.instances[0].sent).toHaveLength(2);
    const heartbeat = bytes(Socket.instances[0].sent[1]);
    if (item.name === 'Bilibili')
      expect(new DataView(Uint8Array.from(heartbeat).buffer).getUint32(8)).toBe(
        2,
      );
    else expect(heartbeat).toEqual([0, 20, 29, 0, 12, 44, 54, 0, 76]);
  },
);

test.each(cases)(
  '$name manual disconnect revokes callbacks, socket and reconnect timer',
  async item => {
    client = item.create();
    const events: any[] = [];
    client.onMessage(message => events.push(message));
    const pending = client.connect(item.args);
    const socket = Socket.instances[0];
    socket.open();
    await pending;
    socket.lost();
    const late = socket.onclose,
      count = events.length;
    await client.disconnect();
    late?.({ code: 1001, reason: 'late event' });
    jest.advanceTimersByTime(120000);
    expect(events).toHaveLength(count);
    expect(Socket.instances).toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
  },
);
