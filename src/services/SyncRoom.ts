import { record, SyncDataService, SyncKind } from './syncData';

export interface RoomUser {
  connectionId: string;
  shortId: string;
  platform: string;
  version: string;
  app: string;
  isCreator: boolean;
}
export interface RoomHub {
  readonly connectionId: string | null;
  start(): Promise<void>;
  stop(): Promise<void>;
  invoke<T = unknown>(method: string, ...args: unknown[]): Promise<T>;
  on(method: string, callback: (...args: unknown[]) => void): void;
  onclose(callback: () => void): void;
  onreconnecting(callback: () => void): void;
  onreconnected(callback: () => void): void;
}
export interface RoomSnapshot {
  status: 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
  roomId: string;
  users: RoomUser[];
  remaining: number;
  busy: boolean;
  message: string;
  connectionId: string | null;
}
const actions: Record<Exclude<SyncKind, 'tags'>, string> = {
  follows: 'SendFavorite',
  history: 'SendHistory',
  shield: 'SendShieldWord',
  account: 'SendBiliAccount',
};
const received: Record<string, Exclude<SyncKind, 'tags'>> = {
  onFavoriteReceived: 'follows',
  onHistoryReceived: 'history',
  onShieldWordReceived: 'shield',
  onBiliAccountReceived: 'account',
};
const labels = {
  follows: '关注列表',
  history: '观看记录',
  shield: '弹幕屏蔽词',
  account: '哔哩哔哩账号',
};

class RoomResponseError extends Error {}

function response(value: unknown): {
  isSuccess: boolean;
  message: string;
  data: unknown;
} {
  if (!record(value) || typeof value.isSuccess !== 'boolean')
    throw new RoomResponseError('同步服务响应格式不正确');
  return {
    isSuccess: value.isSuccess,
    message:
      typeof value.message === 'string' ? value.message.slice(0, 160) : '',
    data: value.data,
  };
}
export function normalizeRoomId(value: string) {
  const id = value.trim().toUpperCase();
  if (id.length !== 5)
    throw new Error(id ? '请输入5位房间号' : '房间号不能为空');
  return id;
}

/** SignalR hub 方法、参数顺序和事件名与原版一致。关闭时使旧连接回调失效。 */
export class SyncRoom {
  private state: RoomSnapshot;
  private hub?: RoomHub;
  private listeners = new Set<() => void>();
  private sequence = 0;
  private timer?: ReturnType<typeof setInterval>;
  private incoming = Promise.resolve();
  constructor(
    private readonly initialRoom: string,
    private readonly factory: () => RoomHub,
    private readonly data: SyncDataService,
    private readonly platform: string,
    private readonly version: string,
    private readonly exit: () => void,
    private readonly now = Date.now,
  ) {
    this.state = {
      status: 'connecting',
      roomId: initialRoom || '--',
      users: [],
      remaining: 600,
      busy: false,
      message: '',
      connectionId: null,
    };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<RoomSnapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }
  private async join(hub: RoomHub, roomId: string) {
    const result = response(
      await hub.invoke(
        'JoinRoom',
        normalizeRoomId(roomId),
        'Simple Live',
        this.platform,
        this.version,
      ),
    );
    if (!result.isSuccess)
      throw new RoomResponseError(result.message || '加入房间失败');
  }

  connect = async () => {
    const sequence = ++this.sequence;
    clearInterval(this.timer);
    const previous = this.hub;
    if (previous) await previous.stop().catch(() => {});
    if (sequence !== this.sequence) return;
    let hub: RoomHub;
    try {
      hub = this.factory();
    } catch {
      this.update({ status: 'disconnected', message: '同步连接初始化失败' });
      return;
    }
    this.hub = hub;
    this.update({ status: 'connecting', users: [], message: '', busy: false });
    for (const [event, kind] of Object.entries(received))
      hub.on(event, (...args) => {
        if (sequence !== this.sequence) return;
        this.incoming = this.incoming
          .then(async () => {
            if (sequence !== this.sequence) return;
            if (typeof args[0] !== 'boolean' || typeof args[1] !== 'string')
              throw new Error('同步数据格式不正确');
            await this.data.receive(kind, args[1], args[0]);
            if (sequence === this.sequence)
              this.update({ message: `已同步${labels[kind]}` });
          })
          .catch(() => {
            if (sequence === this.sequence)
              this.update({ message: '接收同步数据失败，请重试' });
          });
      });
    hub.on('onUserUpdated', value => {
      if (sequence !== this.sequence || !Array.isArray(value)) return;
      const users = value
        .filter(record)
        .filter(row =>
          ['connectionId', 'shortId', 'platform', 'version', 'app'].every(
            key => typeof row[key] === 'string',
          ),
        )
        .map(row => ({
          connectionId: String(row.connectionId),
          shortId: String(row.shortId),
          platform: String(row.platform),
          version: String(row.version),
          app: String(row.app),
          isCreator: row.isCreator === true,
        }));
      this.update({ users });
    });
    hub.on('onRoomDestroyed', roomId => {
      if (sequence !== this.sequence || String(roomId) !== this.state.roomId)
        return;
      this.update({ message: '房间已被销毁' });
      this.dispose();
      this.exit();
    });
    hub.onclose(() => {
      if (sequence === this.sequence)
        this.update({ status: 'disconnected', busy: false, users: [] });
    });
    hub.onreconnecting(() => {
      if (sequence === this.sequence)
        this.update({ status: 'reconnecting', busy: false });
    });
    hub.onreconnected(() => {
      void (async () => {
        if (sequence !== this.sequence) return;
        try {
          await this.join(hub, this.state.roomId);
          if (sequence === this.sequence)
            this.update({
              status: 'connected',
              connectionId: hub.connectionId,
              message: '',
            });
        } catch {
          if (sequence === this.sequence)
            this.update({
              status: 'disconnected',
              message: '房间已失效，请重新加入',
              users: [],
            });
        }
      })();
    });
    let phase: 'connect' | 'create' | 'join' = 'connect';
    try {
      await hub.start();
      if (sequence !== this.sequence) {
        await hub.stop();
        return;
      }
      let roomId = this.initialRoom;
      if (roomId) {
        phase = 'join';
        await this.join(hub, roomId);
      } else {
        phase = 'create';
        const result = response(
          await hub.invoke(
            'CreateRoom',
            'Simple Live',
            this.platform,
            this.version,
          ),
        );
        if (!result.isSuccess || typeof result.data !== 'string')
          throw new RoomResponseError(result.message || '创建房间失败');
        roomId = normalizeRoomId(result.data);
      }
      if (sequence !== this.sequence) return;
      this.update({
        status: 'connected',
        roomId: roomId.toUpperCase(),
        connectionId: hub.connectionId,
        remaining: 600,
      });
      if (!this.initialRoom) {
        const deadline = this.now() + 600000;
        this.timer = setInterval(() => {
          const remaining = Math.max(
            0,
            Math.ceil((deadline - this.now()) / 1000),
          );
          this.update({ remaining });
          if (remaining === 0) {
            this.dispose();
            this.exit();
          }
        }, 1000);
      }
    } catch (error) {
      if (sequence === this.sequence)
        this.update({
          status: 'disconnected',
          message:
            error instanceof RoomResponseError
              ? error.message
              : phase === 'create'
                ? '创建房间失败，请稍后重试'
                : phase === 'join'
                  ? '加入房间失败，请检查房间号或稍后重试'
                  : '连接同步服务失败，请检查网络后重试',
          busy: false,
        });
    }
  };

  async send(kind: Exclude<SyncKind, 'tags'>, overlay: boolean): Promise<void> {
    if (this.state.status !== 'connected' || !this.hub)
      throw new Error('同步服务未连接');
    if (this.state.busy) throw new Error('正在发送，请稍候');
    if (this.state.users.length <= 1) throw new Error('无设备连接');
    this.update({ busy: true, message: '发送中…' });
    const sequence = this.sequence;
    try {
      const content = await this.data.content(kind);
      if (
        kind === 'account' &&
        !(JSON.parse(content) as { cookie: string }).cookie
      )
        throw new RoomResponseError('未登录哔哩哔哩');
      if (sequence !== this.sequence) return;
      const result = response(
        await this.hub.invoke(
          actions[kind],
          this.state.roomId,
          kind === 'account' || overlay,
          content,
        ),
      );
      if (!result.isSuccess)
        throw new RoomResponseError(result.message || '发送失败');
      if (sequence === this.sequence)
        this.update({ message: `已发送${labels[kind]}` });
    } catch (error) {
      if (sequence === this.sequence)
        this.update({
          message:
            error instanceof RoomResponseError
              ? error.message
              : '发送失败，请检查连接后重试',
        });
      throw new Error(this.state.message || '发送失败');
    } finally {
      if (sequence === this.sequence) this.update({ busy: false });
    }
  }

  dispose = () => {
    ++this.sequence;
    clearInterval(this.timer);
    void this.hub?.stop().catch(() => {});
  };
}
