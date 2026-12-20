import axios from 'axios';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import { HTTP_NETWORK_CODES } from './httpLogEvent';
import type { HTTPLogEvent } from './httpLogEvent';
export type { HTTPLogEvent } from './httpLogEvent';
const listeners = new Set<(event: HTTPLogEvent) => void>();
/** Only this bundle's explicit calls are observed. Axios is host-shared. */
export function subscribeHTTPLog(listener: (event: HTTPLogEvent) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const biliOperations: Record<string, string> = {
  '/x/frontend/finger/spi': 'device-identity',
  '/x/web-interface/nav': 'signing/account',
  '/xlive/web-room/v1/index/getInfoByRoom': 'room-info',
  '/xlive/web-room/v1/index/getDanmuInfo': 'danmaku-info',
  '/xlive/web-room/v2/index/getRoomPlayInfo': 'play-info',
  '/xlive/web-interface/v1/second/getListByArea': 'recommendation',
};
function labels(url: string | undefined, method: string | undefined) {
  let site = 'HTTP',
    operation = 'request';
  try {
    const parsed = new URL(url || '');
    for (const domain of [
      'bilibili.com',
      'douyu.com',
      'huya.com',
      'douyin.com',
    ]) {
      if (
        parsed.hostname === domain ||
        parsed.hostname.endsWith('.' + domain)
      ) {
        site = domain;
        break;
      }
    }
    if (site === 'bilibili.com')
      operation = biliOperations[parsed.pathname] || operation;
  } catch {
    /* Relative/private URLs never become log content. */
  }
  const verb = (method || 'get').toUpperCase();
  return { site, operation, method: /^[A-Z]{3,7}$/.test(verb) ? verb : 'HTTP' };
}
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
function emit(
  event: HTTPLogEvent,
  observers: ((event: HTTPLogEvent) => void)[],
) {
  for (const listener of observers)
    if (listeners.has(listener)) {
      try {
        listener(event);
      } catch {
        /* Diagnostics cannot alter an API result. */
      }
    }
}
function observe<T>(
  url: string | undefined,
  method: string | undefined,
  work: () => Promise<T>,
): Promise<T> {
  if (!listeners.size) return work();
  return observeActive(url, method, work);
}
async function observeActive<T>(
  url: string | undefined,
  method: string | undefined,
  work: () => Promise<T>,
): Promise<T> {
  const observers = [...listeners],
    base = labels(url, method),
    started = Date.now();
  emit({ ...base, phase: 'request' }, observers);
  try {
    const value = await work();
    const response = value as AxiosResponse | undefined;
    emit(
      {
        ...base,
        phase: 'response',
        durationMs: Math.max(0, Date.now() - started),
        status: number(response?.status),
        apiCode: number(response?.data?.code),
      },
      observers,
    );
    return value;
  } catch (error) {
    const failure = error as { code?: string; response?: AxiosResponse };
    const code = failure?.code;
    emit(
      {
        ...base,
        phase: 'error',
        durationMs: Math.max(0, Date.now() - started),
        status: number(failure?.response?.status),
        apiCode: number(failure?.response?.data?.code),
        networkCode: HTTP_NETWORK_CODES.includes(code || '') ? code : 'NETWORK',
      },
      observers,
    );
    throw error;
  }
}

/** Delegate unchanged arguments/results/errors; never install host interceptors. */
const httpClient = {
  get<T = any, R = AxiosResponse<T>, D = any>(
    url: string,
    config?: AxiosRequestConfig<D>,
  ): Promise<R> {
    return observe(url, 'get', () => axios.get<T, R, D>(url, config));
  },
  head<T = any, R = AxiosResponse<T>, D = any>(
    url: string,
    config?: AxiosRequestConfig<D>,
  ): Promise<R> {
    return observe(url, 'head', () => axios.head<T, R, D>(url, config));
  },
  post<T = any, R = AxiosResponse<T>, D = any>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig<D>,
  ): Promise<R> {
    return observe(url, 'post', () => axios.post<T, R, D>(url, data, config));
  },
  request<T = any, R = AxiosResponse<T>, D = any>(
    config: AxiosRequestConfig<D>,
  ): Promise<R> {
    return observe(config.url, config.method, () =>
      axios.request<T, R, D>(config),
    );
  },
};
export default httpClient;
