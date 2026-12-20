export interface AccountSnapshot {
  hasCookie: boolean;
  verified: boolean;
  checking: boolean;
  name: string;
  uid: number;
  message: string;
}

interface AccountDependencies {
  readCookie: () => Promise<string>;
  writeCookie: (cookie: string) => Promise<void>;
  applyCookie: (cookie: string, uid?: number) => void;
  getUser: (
    cookie: string,
  ) => Promise<{ code: number; data?: { uname?: string; mid?: number } }>;
  clearWebCookies: () => Promise<void>;
}

const signedOut: AccountSnapshot = {
  hasCookie: false,
  verified: false,
  checking: false,
  name: '未登录',
  uid: 0,
  message: '',
};

/** 与原版账号服务相同：失效清理、断网保留；旧请求不得覆盖切换后的账号。凭据不进入 UI 快照。 */
export class BilibiliAccount {
  private cookie = '';
  private revision = 0;
  private initializing?: Promise<void>;
  private state: AccountSnapshot = signedOut;
  private listeners = new Set<() => void>();

  constructor(private readonly dependencies: AccountDependencies) {}

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<AccountSnapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }

  initialize = (): Promise<void> => {
    if (!this.initializing)
      this.initializing = this.dependencies
        .readCookie()
        .then(cookie => {
          this.cookie = cookie;
          this.dependencies.applyCookie(cookie);
          this.update({ ...signedOut, hasCookie: !!cookie });
        })
        .catch(error => {
          this.initializing = undefined;
          throw error;
        });
    return this.initializing;
  };

  /** 同步恢复已原子写入的 Cookie；使旧账号请求失效，再从本机存储更新客户端。 */
  async reload(): Promise<void> {
    await this.initialize();
    const revision = ++this.revision;
    const cookie = await this.dependencies.readCookie();
    if (revision !== this.revision) return;
    this.cookie = cookie;
    this.dependencies.applyCookie(cookie);
    this.update({ ...signedOut, hasCookie: !!cookie });
    await this.refresh();
  }

  async setCookie(input: string): Promise<AccountSnapshot> {
    await this.initialize();
    const cookie = input.trim();
    if (!cookie) throw new Error('请输入 Cookie');
    await this.dependencies.writeCookie(cookie);
    ++this.revision;
    this.cookie = cookie;
    this.dependencies.applyCookie(cookie);
    this.update({ ...signedOut, hasCookie: true });
    return this.refresh();
  }

  async refresh(): Promise<AccountSnapshot> {
    await this.initialize();
    if (!this.cookie) return this.state;
    const revision = ++this.revision;
    const cookie = this.cookie;
    this.update({ checking: true, message: '' });
    try {
      const result = await this.dependencies.getUser(cookie);
      if (revision !== this.revision) return this.state;
      if (result.code !== 0) {
        this.update({ verified: false, checking: false });
        try {
          await this.logout();
          this.update({
            message: this.state.message || '哔哩哔哩登录已失效，请重新登录',
          });
        } catch {
          this.update({
            message: '哔哩哔哩登录已失效，本地状态清理失败，请重试退出',
          });
        }
      } else if (
        typeof result.data?.uname !== 'string' ||
        !Number.isFinite(result.data.mid) ||
        Number(result.data.mid) <= 0
      ) {
        throw new Error('Invalid account response');
      } else {
        const uid = Number(result.data.mid);
        this.dependencies.applyCookie(cookie, uid);
        this.update({
          verified: true,
          checking: false,
          name: result.data.uname,
          uid,
        });
      }
    } catch {
      if (revision === this.revision)
        this.update({
          checking: false,
          message: '获取哔哩哔哩用户信息失败，可前往账号管理重试',
        });
    }
    return this.state;
  }

  async logout(): Promise<void> {
    await this.initialize();
    ++this.revision;
    await this.dependencies.writeCookie('');
    this.cookie = '';
    this.dependencies.applyCookie('');
    this.update(signedOut);
    try {
      await this.dependencies.clearWebCookies();
    } catch {
      this.update({
        message: '账号已退出，网页登录 Cookie 清理失败，请重试退出',
      });
    }
  }
}
