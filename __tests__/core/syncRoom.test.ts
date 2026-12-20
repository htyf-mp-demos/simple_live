import { AppDataStore } from '../../src/services/AppDataStore';
import { SyncDataService } from '../../src/services/syncData';
import {
  normalizeRoomId,
  RoomHub,
  SyncRoom,
} from '../../src/services/SyncRoom';

class FakeHub implements RoomHub {
  connectionId = 'self';
  start = jest.fn(async () => {});
  stop = jest.fn(async () => {});
  methods: { method: string; args: unknown[] }[] = [];
  events = new Map<string, (...args: unknown[]) => void>();
  closed?: () => void;
  reconnecting?: () => void;
  reconnected?: () => void;
  async invoke<T>(method: string, ...args: unknown[]): Promise<T> {
    this.methods.push({ method, args });
    return {
      isSuccess: true,
      message: '',
      data: method === 'CreateRoom' ? 'ABCDE' : null,
    } as T;
  }
  on(name: string, callback: (...args: unknown[]) => void) {
    this.events.set(name, callback);
  }
  onclose(callback: () => void) {
    this.closed = callback;
  }
  onreconnecting(callback: () => void) {
    this.reconnecting = callback;
  }
  onreconnected(callback: () => void) {
    this.reconnected = callback;
  }
}
const user = (id: string) => ({
  connectionId: id,
  shortId: id,
  platform: 'ios',
  version: '1',
  app: 'Simple Live',
  isCreator: id === 'self',
});
function setup(id = '') {
  const values = new Map<string, string>();
  const store = new AppDataStore(
    {
      getString: key => values.get(key),
      set: (key, value) => values.set(key, value),
    },
    async () => ({}),
  );
  const hub = new FakeHub(),
    exit = jest.fn();
  const room = new SyncRoom(
    id,
    () => hub,
    new SyncDataService(store),
    'ios',
    'test-version',
    exit,
  );
  return { room, hub, store, exit };
}
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('creates and joins with exact source hub arguments, then restores membership on reconnect', async () => {
  const { room, hub } = setup();
  await room.connect();
  expect(hub.methods[0]).toEqual({
    method: 'CreateRoom',
    args: ['Simple Live', 'ios', 'test-version'],
  });
  expect(room.getSnapshot()).toMatchObject({
    status: 'connected',
    roomId: 'ABCDE',
  });
  hub.reconnecting?.();
  expect(room.getSnapshot().status).toBe('reconnecting');
  hub.reconnected?.();
  await jest.advanceTimersByTimeAsync(0);
  expect(hub.methods[1]).toEqual({
    method: 'JoinRoom',
    args: ['ABCDE', 'Simple Live', 'ios', 'test-version'],
  });
  expect(room.getSnapshot().status).toBe('connected');
  room.dispose();
});

test('joining normalizes room IDs and does not create a creator expiry timer', async () => {
  const { room, hub, exit } = setup('abcde');
  await room.connect();
  expect(hub.methods[0].method).toBe('JoinRoom');
  expect(hub.methods[0].args[0]).toBe('ABCDE');
  await jest.advanceTimersByTimeAsync(601000);
  expect(exit).not.toHaveBeenCalled();
  room.dispose();
  expect(normalizeRoomId(' ab12c ')).toBe('AB12C');
  expect(() => normalizeRoomId(' ')).toThrow('不能为空');
});

test('sends exact wire content only with another device, and rejects empty account synchronization', async () => {
  const { room, hub } = setup('ABCDE');
  await room.connect();
  await expect(room.send('history', false)).rejects.toThrow('无设备连接');
  hub.events.get('onUserUpdated')?.([user('self'), user('other')]);
  await room.send('history', false);
  expect(hub.methods.at(-1)).toEqual({
    method: 'SendHistory',
    args: ['ABCDE', false, '[]'],
  });
  await expect(room.send('account', true)).rejects.toThrow('未登录');
  room.dispose();
});

test('receives source events and bad JSON cannot clear existing data', async () => {
  const { room, hub, store } = setup('ABCDE');
  await room.connect();
  hub.events.get('onShieldWordReceived')?.(true, '[" test "]');
  await jest.advanceTimersByTimeAsync(0);
  expect([...(await store.getShieldList())]).toEqual(['test']);
  hub.events.get('onShieldWordReceived')?.(true, '{bad');
  await jest.advanceTimersByTimeAsync(0);
  expect([...(await store.getShieldList())]).toEqual(['test']);
  expect(room.getSnapshot().message).toContain('失败');
  room.dispose();
  hub.events.get('onShieldWordReceived')?.(true, '[]');
  await jest.advanceTimersByTimeAsync(0);
  expect([...(await store.getShieldList())]).toEqual(['test']);
});

test('creator expiry uses elapsed time, closes exactly once, and cancels timers after leaving', async () => {
  const { room, hub, exit } = setup();
  await room.connect();
  await jest.advanceTimersByTimeAsync(599000);
  expect(room.getSnapshot().remaining).toBe(1);
  expect(exit).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1000);
  expect(exit).toHaveBeenCalledTimes(1);
  expect(hub.stop).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(20000);
  expect(exit).toHaveBeenCalledTimes(1);
});

test('closing before connection finishes cannot create a new room or revive the page', async () => {
  const { room, hub } = setup();
  let finish!: () => void;
  hub.start.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const connecting = room.connect();
  room.dispose();
  finish();
  await connecting;
  expect(hub.methods).toEqual([]);
  expect(room.getSnapshot().roomId).toBe('--');
});

test('destroying this room exits; unrelated room destruction is ignored', async () => {
  const { room, hub, exit } = setup('ABCDE');
  await room.connect();
  hub.events.get('onRoomDestroyed')?.('OTHER');
  expect(exit).not.toHaveBeenCalled();
  hub.events.get('onRoomDestroyed')?.('ABCDE');
  expect(exit).toHaveBeenCalledTimes(1);
  expect(hub.stop).toHaveBeenCalled();
});

test('server CreateRoom exceptions leave a retryable error without presenting SDK internals as UI text', async () => {
  const { room, hub } = setup();
  jest
    .spyOn(hub, 'invoke')
    .mockRejectedValueOnce(
      new Error(
        "An unexpected error occurred invoking 'CreateRoom' on the server.",
      ),
    );
  await room.connect();
  expect(room.getSnapshot()).toMatchObject({
    status: 'disconnected',
    roomId: '--',
    message: '创建房间失败，请稍后重试',
  });
  room.dispose();
});
