import { safeHTTPLogEvent } from './httpLogEvent';
import type { HTTPLogEvent } from './httpLogEvent';

export interface LogFile {
  name: string;
  size: number;
  modifiedAt: number;
}
export interface LogFilesPort {
  append(name: string, content: string): Promise<void>;
  list(): Promise<LogFile[]>;
  clear(): Promise<void>;
}
export const isLogFileName = (name: string) =>
  /^\d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2}\.log$/.test(name);
function filename(date: Date) {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}-${two(date.getMinutes())}-${two(date.getSeconds())}.log`;
}

/** Opt-in persistent writer. Accepted writes are ordered before disable/clear. */
export class AppLog {
  private enabled = false;
  private current?: string;
  private pending: Promise<void> = Promise.resolve();
  private failure?: Error;
  constructor(
    private files: LogFilesPort,
    private system: { platform: string; osVersion: string; appVersion: string },
    private now: () => Date = () => new Date(),
  ) {}
  get isEnabled() {
    return this.enabled;
  }
  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const task = this.pending.then(work);
    this.pending = task.then(
      () => {},
      () => {},
    );
    return task;
  }
  setEnabled(enabled: boolean): Promise<void> {
    if (this.enabled === enabled) return this.flush();
    this.enabled = enabled;
    if (!enabled) {
      this.current = undefined;
      return this.flush();
    }
    const date = this.now(),
      name = filename(date);
    this.current = name;
    return this.enqueue(async () => {
      try {
        await this.files.append(
          name,
          [
            'System Info:',
            `Current Time: ${date.toISOString()}`,
            `Platform: ${this.system.platform}`,
            `Version: ${this.system.osVersion}`,
            `App Version: ${this.system.appVersion}`,
            'End System Info',
            '',
          ].join('\r\n'),
        );
        this.failure = undefined;
      } catch {
        this.failure = new Error('日志文件写入失败');
        throw this.failure;
      }
    });
  }
  recordHTTP(event: HTTPLogEvent) {
    const name = this.current;
    if (!this.enabled || !name) return;
    const safe = safeHTTPLogEvent(event),
      date = this.now();
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()]
      .map(value => String(value).padStart(2, '0'))
      .join(':');
    const text = `[${safe.phase === 'error' ? 'ERROR' : 'INFO'}] ${time}：[HTTP ${safe.phase}] ${JSON.stringify(safe)}\r\n`;
    void this.enqueue(async () => {
      try {
        await this.files.append(name, text);
      } catch {
        this.failure = new Error('日志文件写入失败');
      }
    });
  }
  async flush() {
    await this.pending;
    if (this.failure) throw this.failure;
  }
  async listFiles(): Promise<LogFile[]> {
    await this.flush();
    return (await this.files.list())
      .filter(file => isLogFileName(file.name))
      .sort(
        (a, b) => b.modifiedAt - a.modifiedAt || b.name.localeCompare(a.name),
      );
  }
  /** Copy a complete prefix between writes, then release the queue before UI. */
  copySnapshot<T>(name: string, copy: () => Promise<T>): Promise<T> {
    if (!isLogFileName(name))
      return Promise.reject(new Error('日志文件名不正确'));
    return this.enqueue(async () => {
      if (this.failure) throw this.failure;
      return copy();
    });
  }
  clear(): Promise<void> {
    if (this.enabled) return Promise.reject(new Error('请先关闭日志记录'));
    return this.enqueue(async () => {
      await this.files.clear();
      this.failure = undefined;
    });
  }
}
