import { record, SyncDataService, SyncKind } from './syncData';

export interface LANDevice {
  name: string;
  version: string;
  address: string;
  port: number;
  type: string;
}
export interface LANRequest {
  method: 'GET' | 'POST';
  url: string;
  body?: string;
}
export type LANTransport = (request: LANRequest) => Promise<unknown>;

export function normalizeLANAddress(input: string): string {
  const address = input.trim();
  if (!address) throw new Error('请输入地址');
  let url: URL;
  try {
    url = new URL(
      /^https?:\/\//i.test(address) ? address : `http://${address}`,
    );
  } catch {
    throw new Error('客户端地址格式不正确');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.pathname && url.pathname !== '/')
  )
    throw new Error('请输入客户端 IP 或 HTTP 地址');
  return `${url.protocol}//${url.hostname}:${url.port || '23234'}`;
}

export class LANSyncClient {
  readonly address: string;
  constructor(
    address: string,
    private readonly transport: LANTransport,
    private readonly data: SyncDataService,
  ) {
    this.address = normalizeLANAddress(address);
  }
  async info(): Promise<LANDevice> {
    const value = await this.transport({
      method: 'GET',
      url: this.address + '/info',
    });
    if (
      !record(value) ||
      !['name', 'version', 'address', 'type'].every(
        key => typeof value[key] === 'string',
      ) ||
      typeof value.port !== 'number'
    )
      throw new Error('不是有效的 Simple Live 客户端');
    return {
      name: String(value.name),
      version: String(value.version),
      address: String(value.address),
      type: String(value.type),
      port: value.port,
    };
  }
  private async sendOne(kind: SyncKind, overlay: boolean) {
    const paths: Record<SyncKind, string> = {
      follows: 'follow',
      tags: 'tag',
      history: 'history',
      shield: 'blocked_word',
      account: 'account/bilibili',
    };
    const body = await this.data.content(kind);
    if (kind === 'account' && !(JSON.parse(body) as { cookie: string }).cookie)
      throw new Error('未登录哔哩哔哩');
    const value = await this.transport({
      method: 'POST',
      url: `${this.address}/sync/${paths[kind]}?overlay=${overlay ? '1' : '0'}`,
      body,
    });
    if (!record(value) || value.status !== true)
      throw new Error('对方客户端未完成同步，请重试');
  }
  async send(kind: Exclude<SyncKind, 'tags'>, overlay: boolean): Promise<void> {
    await this.sendOne(kind, overlay);
    if (kind === 'follows') await this.sendOne('tags', overlay);
  }
}
