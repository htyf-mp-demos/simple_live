import axios from 'axios';
import { AbortError } from '@microsoft/signalr';
import { SignalRHttpClient } from '../../src/services/SignalRHttpClient';
jest.mock('@microsoft/signalr/dist/browser/signalr', () =>
  jest.requireActual('@microsoft/signalr'),
);
jest.mock('axios', () => ({
  __esModule: true,
  default: { request: jest.fn() },
}));
const request = axios.request as jest.Mock;
beforeEach(() => request.mockReset());

test('negotiation always returns text JSON and forwards the source HTTP request without Node transport', async () => {
  request.mockResolvedValue({
    status: 200,
    statusText: 'OK',
    data: { connectionToken: 'fake-token' },
  });
  const response = await new SignalRHttpClient().send({
    method: 'POST',
    url: 'https://example.test/sync/negotiate',
    content: '',
    headers: { 'X-SignalR-User-Agent': 'test' },
  });
  expect(response.content).toBe('{"connectionToken":"fake-token"}');
  expect(request).toHaveBeenCalledWith(
    expect.objectContaining({
      method: 'POST',
      timeout: 15000,
      responseType: 'text',
      data: '',
      headers: { 'X-SignalR-User-Agent': 'test' },
    }),
  );
});

test('aborting a SignalR request aborts XHR and detaches the SDK callback', async () => {
  let reject!: (error: Error) => void;
  request.mockImplementation(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  const signal: { aborted: boolean; onabort: (() => void) | null } = {
    aborted: false,
    onabort: null,
  };
  const sending = new SignalRHttpClient().send({
    url: 'https://example.test/sync/negotiate',
    abortSignal: signal,
  });
  signal.onabort?.();
  expect(request.mock.calls[0][0].signal.aborted).toBe(true);
  reject(new Error('cancelled'));
  await expect(sending).rejects.toThrow(AbortError);
  expect(signal.onabort).toBeNull();
});

test('already aborted requests send nothing and HTTP errors preserve status without leaking response content', async () => {
  const client = new SignalRHttpClient();
  await expect(
    client.send({
      url: 'https://example.test',
      abortSignal: { aborted: true, onabort: null },
    }),
  ).rejects.toThrow(AbortError);
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValue({ status: 503, data: 'private upstream response' });
  await expect(client.send({ url: 'https://example.test' })).rejects.toThrow(
    'HTTP 503',
  );
});

test('network failure is retryable and does not surface transport request details', async () => {
  request.mockRejectedValue(new Error('request contained fake-password'));
  await expect(
    new SignalRHttpClient().send({ url: 'https://example.test' }),
  ).rejects.toThrow('请检查网络后重试');
});
