import {
  HubConnectionBuilder,
  HttpClient,
  HttpRequest,
  HttpResponse,
  HttpTransportType,
  LogLevel,
} from '@microsoft/signalr';
import { createSignalRWebSocket } from '../../src/services/signalRWebSocket';

/** Mirrors the observed host bridge: readyState works, constructor static constants are absent. */
class BridgedSocket {
  readyState = 0;
  binaryType = '';
  onopen?: () => void;
  onclose?: (event: {
    code: number;
    wasClean: boolean;
    reason: string;
  }) => void;
  onmessage?: (event: { data: string }) => void;
  constructor(_url: string) {
    queueMicrotask(() => {
      this.readyState = 1;
      this.onopen?.();
    });
  }
  send(data: string) {
    if (data.includes('"protocol"'))
      queueMicrotask(() => this.onmessage?.({ data: '{}\u001e' }));
  }
  close() {
    this.readyState = 3;
    this.onclose?.({ code: 1000, wasClean: true, reason: '' });
  }
}
class Negotiation extends HttpClient {
  async send(_request: HttpRequest): Promise<HttpResponse> {
    return new HttpResponse(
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
}
function connection(
  WebSocket:
    | typeof BridgedSocket
    | ReturnType<typeof createSignalRWebSocket<typeof BridgedSocket>>,
) {
  const options = {
    transport: HttpTransportType.WebSockets,
    httpClient: new Negotiation(),
    WebSocket,
  };
  return new HubConnectionBuilder()
    .withUrl('https://example.test/sync', options)
    .configureLogging(LogLevel.None)
    .build();
}

test('real SDK reproduces missing constructor.OPEN failure observed in iOS host', async () => {
  const hub = connection(BridgedSocket);
  await expect(hub.start()).rejects.toBe('WebSocket is not in the OPEN state');
  await hub.stop();
});

test('local constructor adapter preserves delegate events and lets the real SDK complete the handshake', async () => {
  const constructor = createSignalRWebSocket(BridgedSocket),
    hub = connection(constructor);
  expect(constructor.OPEN).toBe(1);
  expect('OPEN' in BridgedSocket).toBe(false);
  await hub.start();
  expect(hub.state).toBe('Connected');
  expect(hub.connectionId).toBe('fake-id');
  await hub.stop();
});
