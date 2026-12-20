import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import type { HttpRequest, HttpResponse } from '@microsoft/signalr';

const source = readFileSync(
  require.resolve('@microsoft/signalr/dist/browser/signalr'),
  'utf8',
);
const injectURL = require('../../scripts/signalr-url-loader.cjs') as (
  source: string,
) => string;
class ReadOnlyNativeURL extends URL {
  get pathname() {
    return super.pathname;
  }
}
function sdk(injected: boolean) {
  const module = { exports: {} };
  const context = createContext({
    module,
    exports: module.exports,
    URL: ReadOnlyNativeURL,
    URLSearchParams,
    WebSocket: class {
      constructor() {
        throw new Error('intentional test websocket stop');
      }
    },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    require: (name: string) => {
      if (name === 'react-native-url-polyfill/js/URL')
        return { URL, URLSearchParams };
      throw new Error('Unexpected Node backend');
    },
  });
  context.self = context;
  runInContext(injected ? injectURL(source) : source, context);
  const api = module.exports as typeof import('@microsoft/signalr');
  const requests: string[] = [];
  const connection = new api.HubConnectionBuilder()
    .withUrl('https://example.test/sync', {
      transport: api.HttpTransportType.WebSockets,
      httpClient: new (class extends api.HttpClient {
        async send(request: HttpRequest): Promise<HttpResponse> {
          requests.push(request.url!);
          return new api.HttpResponse(
            200,
            'OK',
            JSON.stringify({
              negotiateVersion: 1,
              connectionId: 'fake-id',
              connectionToken: 'fake-token',
              availableTransports: [
                { transport: 'WebSockets', transferFormats: ['Text'] },
              ],
            }),
          );
        }
      })(),
    })
    .configureLogging(api.LogLevel.None)
    .build();
  return { connection, requests, context };
}

test('reproduces the real SDK negotiation failure with RN read-only URL.pathname', async () => {
  const { connection, requests } = sdk(false);
  await expect(connection.start()).rejects.toThrow('pathname');
  expect(requests).toEqual([]);
});

test('module-local URL injection lets the real SDK negotiate without changing the host URL', async () => {
  const { connection, requests, context } = sdk(true);
  await expect(connection.start()).rejects.toThrow(
    'intentional test websocket stop',
  );
  expect(requests).toEqual([
    'https://example.test/sync/negotiate?negotiateVersion=1',
  ]);
  expect(context.URL).toBe(ReadOnlyNativeURL);
});
