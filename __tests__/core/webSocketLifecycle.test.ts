import { WebScoketUtils } from '../../src/pages/home/core/common/webSocketUtils';

class Socket {
  static OPEN: number | undefined = 1;
  static instances: Socket[] = [];
  readyState = 0;
  binaryType = '';
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  sent: unknown[] = [];
  constructor(readonly url: string) {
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
  send(value: unknown) {
    this.sent.push(value);
  }
}
const original = globalThis.WebSocket;
let transport: WebScoketUtils;
beforeEach(() => {
  jest.useFakeTimers();
  Socket.instances = [];
  Socket.OPEN = 1;
  Object.assign(globalThis, { WebSocket: Socket });
});
afterEach(() => {
  transport?.close();
  jest.useRealTimers();
  globalThis.WebSocket = original;
});
function connect(
  config: ConstructorParameters<typeof WebScoketUtils>[0] = {
    url: 'wss://primary.test',
  },
) {
  transport = new WebScoketUtils(config);
  const promise = transport.connect();
  promise.catch(() => {});
  return { promise, socket: Socket.instances.at(-1)! };
}
async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

test('recovery follows source 5 second delay and opening alone does not reset the five retry limit', async () => {
  const { promise, socket } = connect();
  socket.open();
  await promise;
  let current = socket;
  for (let attempt = 1; attempt <= 5; attempt++) {
    current.lost();
    const before = Socket.instances.length;
    jest.advanceTimersByTime(4999);
    expect(Socket.instances).toHaveLength(before);
    jest.advanceTimersByTime(1);
    expect(Socket.instances).toHaveLength(before + 1);
    current = Socket.instances.at(-1)!;
    current.open();
  }
  current.lost();
  jest.advanceTimersByTime(60000);
  expect(Socket.instances).toHaveLength(6);
  expect(jest.getTimerCount()).toBe(0);
});

test('receiving a binary message resets the source retry budget', async () => {
  const { promise, socket } = connect();
  socket.open();
  await promise;
  let current = socket;
  for (let attempt = 0; attempt < 5; attempt++) {
    current.lost();
    jest.advanceTimersByTime(5000);
    current = Socket.instances.at(-1)!;
    current.open();
  }
  current.onmessage?.({ data: new Uint8Array([1]) });
  await flush();
  current.lost();
  jest.advanceTimersByTime(5000);
  expect(Socket.instances).toHaveLength(7);
});

test('initial handshake timeout has one immediate fallback and settles the connect promise after its 10 second timeout', async () => {
  const { promise } = connect({
    url: 'wss://primary.test',
    backupUrl: 'wss://backup.test',
  });
  let rejected = false;
  void promise.catch(() => {
    rejected = true;
  });
  jest.advanceTimersByTime(10000);
  expect(Socket.instances.map(x => x.url)).toEqual([
    'wss://primary.test',
    'wss://backup.test',
  ]);
  jest.advanceTimersByTime(10000);
  await flush();
  expect(rejected).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});

test('manual close settles an in-flight connect and ignores a queued old close callback', async () => {
  const { promise, socket } = connect();
  let settled = false;
  void promise.catch(() => {
    settled = true;
  });
  const lateClose = socket.onclose;
  transport.close();
  lateClose?.({ code: 1001, reason: 'late old event' });
  await flush();
  jest.advanceTimersByTime(60000);
  expect(settled).toBe(true);
  expect(Socket.instances).toHaveLength(1);
  expect(jest.getTimerCount()).toBe(0);
});

test('late Blob conversion cannot publish into a closed session', async () => {
  const receive = jest.fn();
  const { promise, socket } = connect({
    url: 'wss://primary.test',
    onMessage: receive,
  });
  socket.open();
  await promise;
  let finish!: (value: ArrayBuffer) => void;
  socket.onmessage?.({
    data: {
      arrayBuffer: () =>
        new Promise<ArrayBuffer>(resolve => {
          finish = resolve;
        }),
    },
  });
  await flush();
  transport.close();
  finish(new ArrayBuffer(1));
  await flush();
  expect(receive).not.toHaveBeenCalled();
});

test('binary views and asynchronous Blob data retain arrival order and exact byte ranges', async () => {
  const received: number[][] = [];
  const { promise, socket } = connect({
    url: 'wss://primary.test',
    onMessage: bytes => received.push([...new Uint8Array(bytes)]),
  });
  socket.open();
  await promise;
  let finish!: (value: ArrayBuffer) => void;
  socket.onmessage?.({
    data: {
      arrayBuffer: () =>
        new Promise<ArrayBuffer>(resolve => {
          finish = resolve;
        }),
    },
  });
  await flush();
  socket.onmessage?.({ data: new Uint8Array([99, 2, 3, 99]).subarray(1, 3) });
  finish(new Uint8Array([1]).buffer);
  await flush();
  expect(received).toEqual([[1], [2, 3]]);
});

test('duplicate old failure events schedule one recovery, and send does not depend on constructor static constants', async () => {
  const { promise, socket } = connect();
  socket.open();
  await promise;
  Socket.OPEN = undefined;
  transport.send(new Uint8Array([7]));
  expect(socket.sent).toHaveLength(1);
  const lateClose = socket.onclose;
  socket.lost();
  lateClose?.({ code: 1001, reason: 'duplicate' });
  jest.advanceTimersByTime(5000);
  expect(Socket.instances).toHaveLength(2);
});

test('a native socket stuck in closing without a close event recovers at the source heartbeat check', async () => {
  const beat = jest.fn();
  const { promise, socket } = connect({
    url: 'wss://primary.test',
    heartBeatTime: 45000,
    onHeartBeat: beat,
  });
  socket.open();
  await promise;
  socket.readyState = 2;
  jest.advanceTimersByTime(45000);
  expect(beat).not.toHaveBeenCalled();
  jest.advanceTimersByTime(5000);
  expect(Socket.instances).toHaveLength(2);
});
