import { WebDAVClient, WebDAVCredentials } from './WebDAVClient';
import { decodeSyncArchive, encodeSyncArchive } from './syncArchive';
import { SyncDataService, SyncSelection } from './syncData';
import { storageKeys } from './storageKeys';
import { SyncStorage } from './syncData';

export interface WebDAVSnapshot {
  status: 'checking' | 'signedOut' | 'ready' | 'busy' | 'error';
  user: string;
  message: string;
  lastUpload: number;
  lastRecover: number;
}

export class WebDAVSync {
  private state: WebDAVSnapshot = {
    status: 'checking',
    user: '',
    message: '',
    lastUpload: 0,
    lastRecover: 0,
  };
  private listeners = new Set<() => void>();
  private client?: WebDAVClient;
  private operation = 0;
  constructor(
    private readonly storage: SyncStorage,
    private readonly data: SyncDataService,
    private readonly createClient: (
      credentials: WebDAVCredentials,
    ) => WebDAVClient,
    private readonly now = Date.now,
  ) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<WebDAVSnapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }

  async initialize(): Promise<void> {
    if (this.state.status === 'busy') return;
    const id = ++this.operation;
    this.update({ status: 'checking', message: '' });
    try {
      const values = await this.storage.readValues();
      if (id !== this.operation) return;
      const url = values[storageKeys.kWebDAVUri];
      if (typeof url !== 'string' || !url) {
        this.update({ status: 'signedOut' });
        return;
      }
      this.client = this.createClient({
        url,
        user: String(values[storageKeys.kWebDAVUser] || ''),
        password: String(values[storageKeys.kWebDAVPassword] || ''),
      });
      this.update({
        user: String(values[storageKeys.kWebDAVUser] || ''),
        lastUpload: Number(values[storageKeys.kWebDAVLastUploadTime]) || 0,
        lastRecover: Number(values[storageKeys.kWebDAVLastRecoverTime]) || 0,
      });
      await this.client.ping();
      if (id === this.operation) this.update({ status: 'ready' });
    } catch (error) {
      if (id === this.operation)
        this.update({
          status: 'error',
          message: error instanceof Error ? error.message : 'WebDAV 连接失败',
        });
    }
  }

  async login(credentials: WebDAVCredentials): Promise<void> {
    if (this.state.status === 'busy') throw new Error('正在处理，请稍候');
    const id = ++this.operation;
    this.update({ status: 'busy', message: '正在验证账号' });
    try {
      const client = this.createClient(credentials);
      await client.ping();
      if (id !== this.operation) return;
      await this.storage.updateValues(current => ({
        ...current,
        [storageKeys.kWebDAVUri]: credentials.url.trim(),
        [storageKeys.kWebDAVUser]: credentials.user,
        [storageKeys.kWebDAVPassword]: credentials.password,
      }));
      this.client = client;
      this.update({
        status: 'ready',
        user: credentials.user,
        message: '登录成功！',
      });
    } catch (error) {
      if (id === this.operation)
        this.update({
          status: 'error',
          message: error instanceof Error ? error.message : 'WebDAV 登录失败',
        });
      throw new Error(this.state.message);
    }
  }

  async logout(): Promise<void> {
    if (this.state.status === 'busy') throw new Error('正在处理，请稍候');
    ++this.operation;
    await this.storage.updateValues(current => ({
      ...current,
      [storageKeys.kWebDAVUri]: '',
      [storageKeys.kWebDAVUser]: '',
      [storageKeys.kWebDAVPassword]: '',
    }));
    this.client = undefined;
    this.update({ status: 'signedOut', user: '', message: '' });
  }

  private async execute(
    message: string,
    task: (client: WebDAVClient) => Promise<void>,
  ): Promise<void> {
    if (this.state.status === 'busy') throw new Error('正在处理，请稍候');
    if (!this.client || this.state.status !== 'ready')
      throw new Error('请先登录 WebDAV');
    this.update({ status: 'busy', message });
    try {
      await task(this.client);
      this.update({ status: 'ready', message: '同步完成' });
    } catch (error) {
      this.update({
        status: 'ready',
        message: error instanceof Error ? error.message : 'WebDAV 同步失败',
      });
      throw new Error(this.state.message);
    }
  }
  upload = () =>
    this.execute('正在上传到云端', async client => {
      const bytes = encodeSyncArchive(await this.data.snapshot());
      await client.backup(bytes);
      const time = this.now();
      await this.storage.updateValues(current => ({
        ...current,
        [storageKeys.kWebDAVLastUploadTime]: time,
      }));
      this.update({ lastUpload: time });
    });
  recovery = (selection: SyncSelection) =>
    this.execute('正在恢复到本地', async client => {
      const data = decodeSyncArchive(await client.recovery(), selection);
      await this.data.restore(data, selection);
      const time = this.now();
      await this.storage.updateValues(current => ({
        ...current,
        [storageKeys.kWebDAVLastRecoverTime]: time,
      }));
      this.update({ lastRecover: time });
    });
}
