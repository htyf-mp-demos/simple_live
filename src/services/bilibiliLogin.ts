export const BILIBILI_ACCOUNT_URL =
  'https://api.bilibili.com/x/member/web/account';
export const BILIBILI_QR_GENERATE_URL =
  'https://passport.bilibili.com/x/passport-login/web/qrcode/generate';
export const BILIBILI_QR_POLL_URL =
  'https://passport.bilibili.com/x/passport-login/web/qrcode/poll';

export type QRStatus =
  | 'loading'
  | 'unscanned'
  | 'scanned'
  | 'expired'
  | 'failed'
  | 'success';
export interface QRLoginSnapshot {
  status: QRStatus;
  url: string;
  message: string;
}
export interface QRLoginAPI {
  generate: () => Promise<{ key: string; url: string }>;
  poll: (key: string) => Promise<{ code: number; cookie?: string }>;
}

/** RN 可能合并 Set-Cookie 行；Expires 内的逗号不是 Cookie 边界。 */
export function cookieHeaderFromResponse(value: unknown): string {
  const lines = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? [value]
      : [];
  return lines
    .filter((line): line is string => typeof line === 'string')
    .flatMap(line => line.split(/,(?=\s*[^\s;,=]+\s*=)/))
    .map(line => line.split(';')[0].trim())
    .filter(line => /^[^\s;,=]+=[^\r\n]*$/.test(line))
    .join(';');
}

/** 三秒轮询，无并发请求；刷新、离开页面与完成登录使旧请求失效。 */
export class BilibiliQRLogin {
  private sequence = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private state: QRLoginSnapshot = { status: 'loading', url: '', message: '' };
  private listeners = new Set<() => void>();
  constructor(
    private readonly api: QRLoginAPI,
    private readonly login: (cookie: string) => Promise<boolean>,
    private readonly done: () => void,
  ) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<QRLoginSnapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }
  stop = () => {
    ++this.sequence;
    clearTimeout(this.timer);
  };
  start = async () => {
    this.stop();
    const sequence = this.sequence;
    this.update({ status: 'loading', url: '', message: '' });
    try {
      const { key, url } = await this.api.generate();
      if (sequence !== this.sequence) return;
      this.update({ status: 'unscanned', url });
      this.schedule(sequence, key);
    } catch {
      if (sequence === this.sequence)
        this.update({ status: 'failed', message: '二维码加载失败' });
    }
  };
  private schedule(sequence: number, key: string) {
    if (sequence === this.sequence)
      this.timer = setTimeout(() => {
        void this.poll(sequence, key);
      }, 3000);
  }
  private async poll(sequence: number, key: string) {
    try {
      const result = await this.api.poll(key);
      if (sequence !== this.sequence) return;
      if (result.code === 86038) {
        this.update({ status: 'expired', message: '' });
        return;
      }
      if (result.code === 0) {
        if (!result.cookie) {
          this.update({
            status: 'failed',
            message: '未获取到登录 Cookie，请刷新二维码重试',
          });
          return;
        }
        const verified = await this.login(result.cookie);
        if (sequence !== this.sequence) return;
        if (verified) {
          this.update({ status: 'success' });
          this.done();
        } else
          this.update({
            status: 'failed',
            message: '账号验证未完成，请在账号管理重试',
          });
        return;
      }
      if (result.code === 86090)
        this.update({ status: 'scanned', message: '' });
      else if (result.code === 86101)
        this.update({ status: 'unscanned', message: '' });
      else {
        this.update({ status: 'failed', message: '二维码登录失败，请重试' });
        return;
      }
    } catch {
      if (sequence === this.sequence)
        this.update({ message: '网络请求失败，正在重试' });
    }
    this.schedule(sequence, key);
  }
}

export function isBilibiliLoginDestination(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      ['m.bilibili.com', 'www.bilibili.com'].includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function normalizeDouyinCookie(input: string): string {
  const value = input.trim();
  return value && !value.startsWith('ttwid=') ? `ttwid=${value}` : value;
}
