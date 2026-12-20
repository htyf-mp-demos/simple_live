import { strToU8 } from 'fflate';

export interface WebDAVCredentials {
  url: string;
  user: string;
  password: string;
}
export interface DAVRequest {
  method: 'PROPFIND' | 'MKCOL' | 'PUT' | 'GET';
  url: string;
  user: string;
  password: string;
  headers: Record<string, string>;
  body?: Uint8Array;
}
export type DAVTransport = (
  request: DAVRequest,
) => Promise<{ status: number; data?: Uint8Array }>;

export function normalizeWebDAVURL(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error('请输入有效的 WebDAV 服务器地址');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error(
      'WebDAV 地址请以 http:// 或 https:// 开头，账号密码请单独填写',
    );
  return url.href.replace(/\/+$/, '') + '/';
}

/** Basic Auth 按 UTF-8 编码，支持中文账号，不依赖 RN 全局 Buffer/btoa。 */
export function basicAuthorization(user: string, password: string): string {
  const bytes = strToU8(`${user}:${password}`);
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i],
      b = bytes[i + 1] || 0,
      c = bytes[i + 2] || 0;
    result +=
      alphabet[a >> 2] +
      alphabet[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '=') +
      (i + 2 < bytes.length ? alphabet[c & 63] : '=');
  }
  return `Basic ${result}`;
}

/** 与原版固定路径兼容；错误中不包含服务器地址或账号密码。 */
export class WebDAVClient {
  private readonly credentials: WebDAVCredentials;
  constructor(
    credentials: WebDAVCredentials,
    private readonly transport: DAVTransport,
  ) {
    this.credentials = {
      ...credentials,
      url: normalizeWebDAVURL(credentials.url),
    };
  }
  private async request(
    method: DAVRequest['method'],
    path = '',
    body?: Uint8Array,
  ) {
    let response;
    try {
      response = await this.transport({
        method,
        url: this.credentials.url + path,
        user: this.credentials.user,
        password: this.credentials.password,
        headers: {
          Authorization: basicAuthorization(
            this.credentials.user,
            this.credentials.password,
          ),
          'accept-charset': 'utf-8',
          'Content-Type': method === 'PUT' ? 'application/zip' : 'text/xml',
          ...(method === 'PROPFIND' ? { Depth: '0' } : {}),
        },
        body,
      });
    } catch {
      throw new Error('WebDAV 网络请求失败，请检查地址和网络后重试');
    }
    if ([401, 403].includes(response.status))
      throw new Error('WebDAV 账号密码验证失败，请重新输入');
    return response;
  }
  async ping(): Promise<void> {
    const response = await this.request('PROPFIND');
    if (response.status < 200 || response.status >= 300)
      throw new Error(`WebDAV 连接失败 (${response.status})`);
  }
  private async directory() {
    const response = await this.request('MKCOL', 'simple_live_app/');
    // 405 是 WebDAV 对已存在目录的标准响应。
    if (
      !(response.status >= 200 && response.status < 300) &&
      response.status !== 405
    )
      throw new Error(`WebDAV 目录创建失败 (${response.status})`);
  }
  async backup(bytes: Uint8Array): Promise<void> {
    await this.directory();
    const response = await this.request(
      'PUT',
      'simple_live_app/backup.zip',
      bytes,
    );
    if (response.status < 200 || response.status >= 300)
      throw new Error(`上传失败 (${response.status})`);
  }
  async recovery(): Promise<Uint8Array> {
    await this.directory();
    const response = await this.request('GET', 'simple_live_app/backup.zip');
    if (response.status === 404) throw new Error('云端尚无备份文件');
    if (
      response.status < 200 ||
      response.status >= 300 ||
      !response.data?.length
    )
      throw new Error(`备份下载失败 (${response.status})`);
    return response.data;
  }
}
