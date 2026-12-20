import { browserScriptClient } from './BrowserScript';

let pending: Promise<number> | undefined;

/** WebKit's reported core count; blank local page, no network or native host changes. */
export function readLogicalCpuCount(): Promise<number> {
  if (pending) return pending;
  pending = browserScriptClient
    .execute({
      url: 'about:blank',
      jscode:
        'function(callback) { callback(null, navigator.hardwareConcurrency); }',
    })
    .then(result => {
      if (
        result.error ||
        !Number.isInteger(result.data) ||
        Number(result.data) < 1
      ) {
        throw new Error('当前 iOS 环境未提供 CPU 核心数，请选择手动并发数');
      }
      return Number(result.data);
    })
    .catch(error => {
      pending = undefined;
      throw error;
    });
  return pending;
}
