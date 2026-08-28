import { WebScoketUtils } from '../../src/pages/home/core/common/webSocketUtils';

class FakeWebSocket {
  static OPEN = 1;
  static instance: FakeWebSocket;
  readyState = FakeWebSocket.OPEN;
  binaryType = '';
  onopen?: () => void;
  onmessage?: (event: any) => void;
  onerror?: (error: any) => void;
  onclose?: () => void;

  constructor() {
    FakeWebSocket.instance = this;
  }

  send() {}
  close() {}
}

test('preserves typed-array WebSocket binary payloads', async () => {
  const original = globalThis.WebSocket;
  (globalThis as any).WebSocket = FakeWebSocket;
  try {
    let received: number[] = [];
    const socket = new WebScoketUtils({
      url: 'wss://example.test',
      onMessage: data => {
        received = Array.from(new Uint8Array(data));
      },
    });
    const connecting = socket.connect();
    FakeWebSocket.instance.onopen?.();
    await connecting;
    FakeWebSocket.instance.onmessage?.({
      data: new Uint8Array([0x08, 0xff, 0x00, 0x80]),
    });
    expect(received).toEqual([0x08, 0xff, 0x00, 0x80]);
    socket.close();
  } finally {
    globalThis.WebSocket = original;
  }
});
