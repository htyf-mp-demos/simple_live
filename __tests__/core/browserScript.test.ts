import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import WebView from 'react-native-webview';
import { runInNewContext } from 'node:vm';
import {
  BrowserScriptClient,
  browserScriptSource,
} from '../../src/services/BrowserScript';
import BrowserScriptHost from '../../src/components/browser-script-host';

jest.mock('react-native', () => ({ View: 'View' }));
jest.mock('react-native-webview', () => ({
  __esModule: true,
  default: 'WebView',
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const request = {
  url: 'https://example.test/',
  jscode: 'function(callback){callback(null,"fixture");}',
};
const message = (id: number, data: unknown) =>
  JSON.stringify({ kind: 'simple-live-browser-result', id, error: null, data });
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('runs one page at a time and ignores stale or unrelated messages', async () => {
  const client = new BrowserScriptClient();
  const changes: Array<number | undefined> = [];
  const detach = client.attach(job => changes.push(job?.id));
  const a = client.execute(request),
    b = client.execute(request);
  client.receive(1, message(2, 'wrong'));
  client.receive(1, 'not JSON');
  client.receive(2, message(2, 'too soon'));
  expect(changes).toEqual([undefined, 1]);
  client.receive(1, message(1, 'first'));
  await expect(a).resolves.toEqual({ error: null, data: 'first' });
  expect(changes.at(-1)).toBe(2);
  client.receive(1, message(1, 'late'));
  client.receive(2, message(2, 'second'));
  await expect(b).resolves.toEqual({ error: null, data: 'second' });
  expect(changes.at(-1)).toBeUndefined();
  detach();
  expect(jest.getTimerCount()).toBe(0);
});

test('timeout releases the page and lets the next request finish', async () => {
  const client = new BrowserScriptClient();
  const detach = client.attach(() => {});
  const a = client.execute({ ...request, timeout: 10 });
  const b = client.execute({ ...request, timeout: 100 });
  jest.advanceTimersByTime(10);
  await expect(a).resolves.toMatchObject({ error: '网页脚本执行超时' });
  client.receive(1, message(1, 'late'));
  client.receive(2, message(2, 'next'));
  await expect(b).resolves.toMatchObject({ data: 'next' });
  detach();
  expect(jest.getTimerCount()).toBe(0);
});

test('unmount cancels active and queued pages and clears every timeout', async () => {
  const client = new BrowserScriptClient();
  const detach = client.attach(() => {});
  const results = Promise.allSettled([
    client.execute(request),
    client.execute(request),
  ]);
  detach();
  expect((await results).every(value => value.status === 'rejected')).toBe(
    true,
  );
  expect(jest.getTimerCount()).toBe(0);
});

test('injected callback preserves Unicode and only settles once', () => {
  const postMessage = jest.fn();
  runInNewContext(
    browserScriptSource({
      id: 4,
      request: {
        ...request,
        jscode:
          'function(callback){callback(null,"中文😀");callback(null,"late");}',
      },
    }),
    {
      window: { ReactNativeWebView: { postMessage } },
      setTimeout,
    },
  );
  jest.runOnlyPendingTimers();
  expect(postMessage).toHaveBeenCalledTimes(1);
  expect(JSON.parse(postMessage.mock.calls[0][0])).toEqual({
    kind: 'simple-live-browser-result',
    id: 4,
    error: null,
    data: '中文😀',
  });
});

test('owned hidden WebView disables native status bar management and disappears on result', async () => {
  const client = new BrowserScriptClient();
  let tree!: Renderer.ReactTestRenderer;
  let pending!: ReturnType<BrowserScriptClient['execute']>;
  await act(async () => {
    tree = Renderer.create(React.createElement(BrowserScriptHost, { client }));
  });
  await act(async () => {
    pending = client.execute(request);
  });
  const browser = tree.root.findByType(WebView);
  expect(browser.props.autoManageStatusBarEnabled).toBe(false);
  expect(browser.props.allowsFullscreenVideo).toBe(false);
  expect(browser.props.mediaPlaybackRequiresUserAction).toBe(true);
  await act(async () => {
    browser.props.onMessage({ nativeEvent: { data: message(1, 'done') } });
  });
  await expect(pending).resolves.toEqual({ error: null, data: 'done' });
  expect(tree.root.findAllByType(WebView)).toHaveLength(0);
  await act(async () => {
    tree.unmount();
  });
});

test('local hardware queries use inline HTML because native iOS treats non-HTTP URI sources as files', async () => {
  const client = new BrowserScriptClient();
  let tree!: Renderer.ReactTestRenderer;
  let pending!: ReturnType<BrowserScriptClient['execute']>;
  await act(async () => {
    tree = Renderer.create(React.createElement(BrowserScriptHost, { client }));
  });
  await act(async () => {
    pending = client.execute({ url: 'about:blank', jscode: request.jscode });
  });
  const browser = tree.root.findByType(WebView);
  expect(browser.props.source.uri).toBeUndefined();
  expect(typeof browser.props.source.html).toBe('string');
  await act(async () => {
    browser.props.onMessage({ nativeEvent: { data: message(1, 10) } });
  });
  await expect(pending).resolves.toMatchObject({ data: 10 });
  await act(async () => {
    tree.unmount();
  });
});
