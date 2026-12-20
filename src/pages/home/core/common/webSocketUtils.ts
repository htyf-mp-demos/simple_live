export interface WebSocketConfig {
  url: string;
  backupUrl?: string;
  headers?: Record<string, string>;
  onOpen?: () => void;
  onMessage?: (data: ArrayBuffer) => void;
  onError?: (error: unknown) => void;
  onClose?: (message?: string) => void;
  onReconnect?: () => void;
  heartBeatTime?: number;
  onHeartBeat?: () => void;
}

type SocketStatus =
  | 'closed'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed';

/** 原版连接策略：10 秒握手、主/备一次尝试、5 秒重连、最多 5 次，收到数据才重置次数。 */
export class WebScoketUtils {
  status: SocketStatus = 'closed';
  private ws?: WebSocket;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private connectTimer?: ReturnType<typeof setTimeout>;
  private heartbeatTimer?: ReturnType<typeof setInterval>;
  private reconnectAttempts = 0;
  private generation = 0;
  private active = false;
  private everOpened = false;
  private disposeAttempt?: () => void;
  private pending?: { resolve: () => void; reject: (error: Error) => void };

  constructor(private readonly config: WebSocketConfig) {}

  connect(): Promise<void> {
    this.close();
    this.active = true;
    this.everOpened = false;
    this.reconnectAttempts = 0;
    this.status = 'connecting';
    const promise = new Promise<void>((resolve, reject) => {
      this.pending = { resolve, reject };
    });
    this.openAttempt(this.config.url, true);
    return promise;
  }

  send(data: ArrayBuffer | Uint8Array): void {
    // RN 宿主包装器不一定复制构造函数静态常量，实例状态 1 才是 OPEN。
    if (this.ws?.readyState === 1) this.ws.send(data);
  }

  close(): void {
    this.active = false;
    this.generation++;
    this.clearTimers();
    this.disposeAttempt?.();
    this.disposeAttempt = undefined;
    this.settle(new Error('弹幕连接已取消'));
    this.status = 'closed';
  }

  private settle(error?: Error): void {
    const pending = this.pending;
    this.pending = undefined;
    if (error) pending?.reject(error);
    else pending?.resolve();
  }

  private clearTimers(): void {
    if (this.reconnectTimer !== undefined) clearTimeout(this.reconnectTimer);
    if (this.connectTimer !== undefined) clearTimeout(this.connectTimer);
    if (this.heartbeatTimer !== undefined) clearInterval(this.heartbeatTimer);
    this.reconnectTimer = this.connectTimer = this.heartbeatTimer = undefined;
  }

  private openAttempt(url: string, allowFallback: boolean): void {
    const generation = this.generation;
    let socket: WebSocket | undefined;
    let retired = false;
    let opened = false;
    let converting = false;
    const queue: unknown[] = [];
    const current = () =>
      !retired &&
      this.active &&
      generation === this.generation &&
      (!socket || socket === this.ws);
    const retire = () => {
      retired = true;
      queue.length = 0;
      this.clearTimers();
      if (socket) {
        socket.onopen =
          socket.onmessage =
          socket.onerror =
          socket.onclose =
            null;
        if (this.ws === socket) this.ws = undefined;
        try {
          socket.close();
        } catch {
          /* 已关闭或尚未完成原生握手。 */
        }
      }
      if (this.disposeAttempt === retire) this.disposeAttempt = undefined;
    };
    const fail = (message: string, error?: unknown) => {
      if (!current()) return;
      retire();
      if (!opened && allowFallback) {
        // 原版初次握手失败立即尝试备用地址（未配置时仍使用原地址）。
        this.openAttempt(this.config.backupUrl || this.config.url, false);
        return;
      }
      if (error !== undefined) this.config.onError?.(error);
      if (!this.active || generation !== this.generation) return;
      this.settle(new Error(message));
      if (this.everOpened && this.reconnectAttempts < 5) {
        this.reconnectAttempts++;
        this.status = 'reconnecting';
        this.config.onReconnect?.();
        if (!this.active || generation !== this.generation) return;
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = undefined;
          if (this.active && generation === this.generation)
            this.openAttempt(this.config.url, true);
        }, 5000);
      } else {
        this.active = false;
        this.status = 'failed';
        this.config.onClose?.(
          this.everOpened ? '重连超过最大次数，与服务器断开连接' : message,
        );
      }
    };
    const deliver = (buffer: ArrayBuffer) => {
      if (!current()) return;
      // 与原版 receiveMessage 一致：仅 open 握手不能证明连接恢复。
      this.reconnectAttempts = 0;
      this.config.onMessage?.(buffer);
    };
    const processQueue = () => {
      if (converting || !current()) return;
      while (queue.length && current()) {
        const data = queue.shift();
        try {
          if (data instanceof ArrayBuffer) {
            deliver(data);
          } else if (ArrayBuffer.isView(data)) {
            const copy = new Uint8Array(data.byteLength);
            copy.set(
              new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
            );
            deliver(copy.buffer);
          } else if (data && typeof (data as Blob).arrayBuffer === 'function') {
            converting = true;
            void (data as Blob)
              .arrayBuffer()
              .then(buffer => {
                if (current()) deliver(buffer);
              })
              .catch(error => {
                if (current()) this.config.onError?.(error);
              })
              .finally(() => {
                converting = false;
                processQueue();
              });
            return;
          }
        } catch (error) {
          converting = false;
          if (current()) this.config.onError?.(error);
        }
      }
    };
    this.disposeAttempt = retire;
    try {
      socket = new WebSocket(url, [], { headers: this.config.headers } as any);
      this.ws = socket;
      socket.binaryType = 'arraybuffer';
      this.connectTimer = setTimeout(() => fail('弹幕服务器连接超时'), 10000);
      socket.onopen = () => {
        if (!current()) return;
        opened = true;
        this.everOpened = true;
        this.status = 'connected';
        if (this.connectTimer !== undefined) clearTimeout(this.connectTimer);
        this.connectTimer = undefined;
        try {
          this.config.onOpen?.();
        } catch (error) {
          fail('弹幕服务器初始化失败', error);
          return;
        }
        if (!current()) return;
        const interval = this.config.heartBeatTime;
        if (interval && interval > 0 && Number.isFinite(interval)) {
          this.heartbeatTimer = setInterval(() => {
            if (!current()) return;
            // 部分 iOS 关闭握手停在 CLOSING 且无 onclose，不能继续显示已连接。
            if (socket?.readyState !== 1) {
              fail('弹幕连接已断开');
              return;
            }
            try {
              this.config.onHeartBeat?.();
            } catch (error) {
              fail('弹幕心跳发送失败', error);
            }
          }, interval);
        }
        this.settle();
      };
      socket.onmessage = event => {
        if (!current()) return;
        queue.push(event.data);
        processQueue();
      };
      socket.onerror = error => fail('弹幕服务器连接失败', error);
      socket.onclose = event =>
        fail(`连接关闭: ${event.code} ${event.reason || ''}`);
    } catch (error) {
      fail('弹幕服务器连接失败', error);
    }
  }
}
