import { PagedList } from '../../src/services/PagedList';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

test('load-more failures retain rows and retry the same page', async () => {
  const getPage = jest
    .fn()
    .mockResolvedValueOnce({ items: ['first'], hasMore: true })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ items: ['second'], hasMore: false });
  const list = new PagedList<string>(getPage);
  await list.refresh();
  await list.loadMore();
  expect(list.getSnapshot()).toMatchObject({
    items: ['first'],
    nextPage: 2,
    error: 'offline',
  });
  await list.loadMore();
  expect(getPage.mock.calls.map(call => call[0])).toEqual([1, 2, 2]);
  expect(list.getSnapshot()).toMatchObject({
    items: ['first', 'second'],
    hasMore: false,
    error: null,
  });
  await list.loadMore();
  expect(getPage).toHaveBeenCalledTimes(3);
});

test('duplicate end-reached callbacks do not request or append a page twice', async () => {
  const pending = deferred<{ items: string[]; hasMore: boolean }>();
  const getPage = jest
    .fn()
    .mockResolvedValueOnce({ items: ['first'], hasMore: true })
    .mockReturnValue(pending.promise);
  const list = new PagedList<string>(getPage);
  await list.refresh();
  const next = list.loadMore();
  await list.loadMore();
  expect(getPage).toHaveBeenCalledTimes(2);
  pending.resolve({ items: ['second'], hasMore: true });
  await next;
  expect(list.getSnapshot().items).toEqual(['first', 'second']);
});

test('refresh invalidates an older in-flight page', async () => {
  const oldPage = deferred<{ items: string[]; hasMore: boolean }>();
  const getPage = jest
    .fn()
    .mockResolvedValueOnce({ items: ['old'], hasMore: true })
    .mockReturnValueOnce(oldPage.promise)
    .mockResolvedValueOnce({ items: ['fresh'], hasMore: false });
  const list = new PagedList<string>(getPage);
  await list.refresh();
  const oldRequest = list.loadMore();
  await list.refresh();
  oldPage.resolve({ items: ['stale'], hasMore: true });
  await oldRequest;
  expect(list.getSnapshot()).toMatchObject({
    items: ['fresh'],
    nextPage: 2,
    hasMore: false,
    loading: false,
  });
});

test('unmounted pages ignore late responses and can restart after effect replay', async () => {
  const pending = deferred<{ items: string[]; hasMore: boolean }>();
  const list = new PagedList<string>(() => pending.promise);
  const listener = jest.fn();
  const unsubscribe = list.subscribe(listener);
  const request = list.refresh();
  list.cancel();
  unsubscribe();
  listener.mockClear();
  pending.resolve({ items: ['late'], hasMore: false });
  await request;
  expect(listener).not.toHaveBeenCalled();
  expect(list.getSnapshot().items).toEqual([]);
  await list.refresh();
  expect(list.getSnapshot().items).toEqual(['late']);
});

test('first-page errors and valid empty responses remain distinct', async () => {
  const getPage = jest
    .fn()
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce({ items: [], hasMore: true });
  const list = new PagedList<string>(getPage);
  await list.refresh();
  expect(list.getSnapshot()).toMatchObject({
    error: 'network',
    nextPage: 1,
    loading: false,
  });
  await list.refresh();
  expect(list.getSnapshot()).toMatchObject({
    error: null,
    items: [],
    hasMore: false,
  });
});
