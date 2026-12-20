import { DouyuDanmaku } from '../../src/pages/home/core/danmaku/douyuDanmaku';

class NativeSocket {
  static OPEN: number | undefined = 1;
  static instances: NativeSocket[] = [];
  readyState = 0;
  binaryType = '';
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  sent: ArrayBuffer[] = [];
  constructor(readonly url: string) {
    NativeSocket.instances.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(data: ArrayBuffer) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason: '' });
  }
  serverClose() {
    this.readyState = 3;
    this.onclose?.({ code: 1001, reason: 'Stream end encountered' });
  }
}
const original = globalThis.WebSocket;
let client: DouyuDanmaku;
beforeEach(() => {
  jest.useFakeTimers();
  NativeSocket.instances = [];
  NativeSocket.OPEN = 1;
  Object.assign(globalThis, { WebSocket: NativeSocket });
  client = new DouyuDanmaku();
});
afterEach(async () => {
  await client.disconnect();
  jest.useRealTimers();
  globalThis.WebSocket = original;
});
const body = (packet: ArrayBuffer) =>
  new TextDecoder().decode(
    new Uint8Array(packet).subarray(12, packet.byteLength - 1),
  );
async function openRoom() {
  const connecting = client.connect('100');
  const socket = NativeSocket.instances.at(-1)!;
  socket.open();
  await connecting;
  return socket;
}

test('a native 1001 close reconnects after the source five seconds and rejoins the same room', async () => {
  const events: any[] = [];
  client.onMessage(msg => events.push(msg));
  const first = await openRoom();
  first.serverClose();
  jest.advanceTimersByTime(4999);
  expect(NativeSocket.instances).toHaveLength(1);
  jest.advanceTimersByTime(1);
  expect(NativeSocket.instances).toHaveLength(2);
  const next = NativeSocket.instances[1];
  next.open();
  expect(next.sent.map(body)).toEqual([
    'type@=loginreq/roomid@=100/',
    'type@=joingroup/rid@=100/gid@=-9999/',
  ]);
  expect(events.filter(x => x.type === 'ready')).toHaveLength(2);
  expect(events.some(x => /重连/.test(x.message || ''))).toBe(true);
});

test('the source heartbeat is sent at 45 seconds even if the native constructor omits static OPEN', async () => {
  NativeSocket.OPEN = undefined;
  const socket = await openRoom();
  jest.advanceTimersByTime(45000);
  expect(socket.sent.map(body)).toEqual([
    'type@=loginreq/roomid@=100/',
    'type@=joingroup/rid@=100/gid@=-9999/',
    'type@=mrkl/',
  ]);
});

test('manual disconnect suppresses close callbacks and cancels a pending reconnect', async () => {
  const events: any[] = [];
  client.onMessage(msg => events.push(msg));
  const socket = await openRoom();
  socket.serverClose();
  const count = events.length;
  await client.disconnect();
  socket.serverClose();
  jest.advanceTimersByTime(60000);
  expect(events).toHaveLength(count);
  expect(NativeSocket.instances).toHaveLength(1);
  expect(jest.getTimerCount()).toBe(0);
});
