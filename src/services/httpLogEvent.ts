/** Closed disk/event contract: never retain a request/response/error object. */
export interface HTTPLogEvent {
  phase: 'request' | 'response' | 'error';
  site: string;
  operation: string;
  method: string;
  durationMs?: number;
  status?: number;
  apiCode?: number;
  networkCode?: string;
}
export const HTTP_NETWORK_CODES = [
  'ERR_NETWORK',
  'ECONNABORTED',
  'ETIMEDOUT',
  'ERR_CANCELED',
  'ERR_BAD_REQUEST',
  'ERR_BAD_RESPONSE',
  'ECONNRESET',
];
const finite = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;
export function safeHTTPLogEvent(event: HTTPLogEvent): HTTPLogEvent {
  return {
    phase: ['request', 'response', 'error'].includes(event.phase)
      ? event.phase
      : 'error',
    site: [
      'HTTP',
      'bilibili.com',
      'douyu.com',
      'huya.com',
      'douyin.com',
    ].includes(event.site)
      ? event.site
      : 'HTTP',
    operation: [
      'request',
      'device-identity',
      'signing/account',
      'room-info',
      'danmaku-info',
      'play-info',
      'recommendation',
    ].includes(event.operation)
      ? event.operation
      : 'request',
    method: [
      'GET',
      'POST',
      'HEAD',
      'PUT',
      'DELETE',
      'PATCH',
      'OPTIONS',
      'PROPFIND',
      'MKCOL',
    ].includes(event.method)
      ? event.method
      : 'HTTP',
    durationMs: finite(event.durationMs),
    status: finite(event.status),
    apiCode: finite(event.apiCode),
    networkCode: event.networkCode
      ? HTTP_NETWORK_CODES.includes(event.networkCode)
        ? event.networkCode
        : 'NETWORK'
      : undefined,
  };
}
