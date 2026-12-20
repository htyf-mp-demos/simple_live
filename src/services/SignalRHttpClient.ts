import axios from './httpClient';
import {
  AbortError,
  HttpClient,
  HttpError,
  HttpRequest,
  HttpResponse,
} from '@microsoft/signalr/dist/browser/signalr';

/** 使用小程序现有 XHR 通道，保证 SignalR 协商响应是 JSON 文本。 */
export class SignalRHttpClient extends HttpClient {
  async send(request: HttpRequest): Promise<HttpResponse> {
    if (request.abortSignal?.aborted) throw new AbortError();
    const controller = new AbortController();
    const signal = request.abortSignal;
    if (signal) signal.onabort = () => controller.abort();
    try {
      const response = await axios.request({
        method: request.method || 'GET',
        url: request.url,
        headers: request.headers,
        data: request.content,
        timeout: request.timeout || 15000,
        responseType:
          request.responseType === 'arraybuffer' ? 'arraybuffer' : 'text',
        transformResponse: [value => value],
        withCredentials: request.withCredentials,
        signal: controller.signal,
        validateStatus: () => true,
      });
      if (response.status < 200 || response.status >= 300)
        throw new HttpError(
          `同步服务 HTTP ${response.status}`,
          response.status,
        );
      const content =
        response.data instanceof ArrayBuffer
          ? response.data
          : typeof response.data === 'string'
            ? response.data
            : JSON.stringify(response.data ?? '');
      return new HttpResponse(
        response.status,
        response.statusText || '',
        content,
      );
    } catch (error) {
      if (controller.signal.aborted) throw new AbortError();
      if (error instanceof HttpError) throw error;
      throw new HttpError('连接同步服务失败，请检查网络后重试', 0);
    } finally {
      if (signal) signal.onabort = null;
    }
  }
}
