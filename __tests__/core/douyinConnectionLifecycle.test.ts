import { DouyinDanmaku } from '../../src/pages/home/core/danmaku/douyinDanmaku';
class Socket {
  static OPEN = 1;
  static instances: Socket[] = [];
  readyState = 0;
  binaryType = '';
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor() {
    Socket.instances.push(this);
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
  send() {}
}
const original = globalThis.WebSocket;
const args = {
  webRid: '100',
  roomId: '100',
  userId: '200',
  cookie: 'fixture=value',
};
let client: DouyinDanmaku;
beforeEach(() => {
  jest.useFakeTimers();
  Socket.instances = [];
  Object.assign(globalThis, { WebSocket: Socket });
  client = new DouyinDanmaku();
});
afterEach(async () => {
  await client.disconnect();
  jest.useRealTimers();
  globalThis.WebSocket = original;
});
async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

test('the existing shared-transport consumer emits a reconnect state and ready again', async () => {
  const messages: any[] = [];
  client.onMessage(message => messages.push(message));
  client.setSignatureFunction(async () => 'fixture-signature');
  const pending = client.connect(args);
  await flush();
  Socket.instances[0].open();
  await pending;
  Socket.instances[0].lost();
  expect(
    messages.some(
      msg => msg.type === 'close' && /重连/.test(msg.message || ''),
    ),
  ).toBe(true);
  jest.advanceTimersByTime(5000);
  Socket.instances[1].open();
  expect(messages.filter(msg => msg.type === 'ready')).toHaveLength(2);
});

test('disconnect during signing cannot open a socket after the signature resolves', async () => {
  let finish!: (signature: string) => void;
  client.setSignatureFunction(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const pending = client.connect(args);
  void pending.catch(() => {});
  await client.disconnect();
  finish('fixture-signature');
  await flush();
  expect(Socket.instances).toHaveLength(0);
  await expect(pending).rejects.toThrow(/取消/);
});
