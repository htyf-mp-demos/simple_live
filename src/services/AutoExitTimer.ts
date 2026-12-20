export interface AutoExitState {
  ready: boolean;
  enabled: boolean;
  global: boolean;
  delayed: boolean;
  minutes: number;
  seconds: number;
  graceSeconds: number;
  phase: 'idle' | 'running' | 'expiring' | 'closing' | 'closed' | 'closeFailed';
}

export type AutoExitDisplayState = Omit<AutoExitState, 'seconds'> & {
  remainingMinutes: number;
};

export function validExitMinutes(value: unknown, fallback = 60): number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 1439
    ? value
    : fallback;
}

/** 原版进入房间开始倒计时、10 秒关闭宽限和延迟关闭；只关闭当前小程序。 */
export class AutoExitTimer {
  private displayState?: AutoExitDisplayState;
  private state: AutoExitState = {
    ready: false,
    enabled: false,
    global: false,
    delayed: false,
    minutes: 60,
    seconds: 0,
    graceSeconds: 0,
    phase: 'idle',
  };
  private deadline = 0;
  private graceDeadline = 0;
  private interval?: ReturnType<typeof setInterval>;
  private disposed = false;
  private readonly listeners = new Set<() => void>();
  constructor(
    private readonly closeApp: () => Promise<unknown>,
    private readonly now = Date.now,
  ) {}
  getSnapshot = () => this.state;
  /** 设置弹层只显示剩余分钟；秒级 tick 不重建正在编辑的输入控件。 */
  getDisplaySnapshot = (): AutoExitDisplayState => {
    const { seconds, ...rest } = this.state;
    const next = { ...rest, remainingMinutes: Math.ceil(seconds / 60) };
    if (
      this.displayState &&
      Object.entries(next).every(([key, value]) =>
        Object.is(
          this.displayState?.[key as keyof AutoExitDisplayState],
          value,
        ),
      )
    )
      return this.displayState;
    this.displayState = next;
    return next;
  };
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  /** React 开发模式重新建立 effect 时，恢复同一房间的时钟，不重置截止时间。 */
  activate() {
    if (!this.disposed) return;
    this.disposed = false;
    if (this.state.phase === 'running' || this.state.phase === 'expiring') {
      this.interval = setInterval(this.tick, 1000);
      this.tick();
    }
  }
  private update(patch: Partial<AutoExitState>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        /* 观察者异常不能中断关闭计时。 */
      }
    }
  }
  configure(
    globalEnabled: boolean,
    globalMinutes: unknown,
    roomMinutes: unknown,
  ) {
    if (this.disposed || this.state.ready) return;
    this.update({
      ready: true,
      global: globalEnabled,
      minutes: validExitMinutes(globalEnabled ? globalMinutes : roomMinutes),
    });
    if (globalEnabled) this.start();
  }
  get editable() {
    return this.state.ready && (!this.state.global || this.state.delayed);
  }
  private start() {
    this.stopInterval();
    this.deadline = this.now() + this.state.minutes * 60000;
    this.update({
      enabled: true,
      seconds: this.state.minutes * 60,
      graceSeconds: 0,
      phase: 'running',
    });
    this.interval = setInterval(this.tick, 1000);
  }
  setEnabled(enabled: boolean) {
    if (!this.editable) throw new Error('已设置了全局定时关闭');
    if (enabled) this.start();
    else {
      this.stopInterval();
      this.update({
        enabled: false,
        seconds: 0,
        graceSeconds: 0,
        phase: 'idle',
      });
    }
  }
  setMinutes(minutes: number) {
    if (!this.editable) throw new Error('已设置了全局定时关闭');
    if (validExitMinutes(minutes, 0) === 0)
      throw new Error('关闭时间必须为 1 分钟至 23 小时 59 分钟');
    this.update({ minutes });
    if (this.state.enabled) this.start();
  }
  /** 前台恢复时以绝对时间补算，避免 JS 计时器暂停造成倒计时漂移。 */
  tick = () => {
    if (this.disposed) return;
    if (this.state.phase === 'running') {
      const seconds = Math.max(
        0,
        Math.ceil((this.deadline - this.now()) / 1000),
      );
      if (seconds > 0) {
        if (seconds !== this.state.seconds) this.update({ seconds });
        return;
      }
      this.graceDeadline = this.now() + 10000;
      this.update({ phase: 'expiring', seconds: 0, graceSeconds: 10 });
    } else if (this.state.phase === 'expiring') {
      const graceSeconds = Math.max(
        0,
        Math.ceil((this.graceDeadline - this.now()) / 1000),
      );
      if (graceSeconds === 0) void this.close();
      else if (graceSeconds !== this.state.graceSeconds)
        this.update({ graceSeconds });
    }
  };
  delay() {
    if (this.state.phase !== 'expiring') return;
    this.update({ delayed: true });
    this.start();
  }
  close = async () => {
    if (
      this.disposed ||
      this.state.phase === 'closing' ||
      this.state.phase === 'closed'
    )
      return;
    this.stopInterval();
    this.update({ phase: 'closing', enabled: false, graceSeconds: 0 });
    try {
      const closed = await this.closeApp();
      if (closed === false) throw new Error('小程序未能关闭');
      this.update({ phase: 'closed' });
    } catch {
      this.update({ phase: 'closeFailed' });
    }
  };
  private stopInterval() {
    if (this.interval) clearInterval(this.interval);
    this.interval = undefined;
  }
  dispose = () => {
    this.disposed = true;
    this.stopInterval();
    this.listeners.clear();
  };
}
