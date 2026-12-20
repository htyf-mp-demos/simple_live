import { SearchClient, SearchSession } from '../../src/services/SearchSession';
const room = (id: string) => ({
  roomId: id,
  title: id,
  cover: '',
  userName: id,
  online: 0,
});
const anchor = (id: string) => ({
  roomId: id,
  avatar: '',
  userName: id,
  liveStatus: true,
});
function client(): SearchClient {
  return {
    searchRooms: jest.fn(async () => ({
      items: [room('room')],
      hasMore: true,
    })),
    searchAnchors: jest.fn(async () => ({
      items: [anchor('anchor')],
      hasMore: false,
    })),
  };
}

test('searches only the active platform and retains its results and pagination on platform switches', async () => {
  const a = client(),
    b = client(),
    session = new SearchSession({ a, b });
  await session.submit('query', 0);
  expect(a.searchRooms).toHaveBeenCalledWith('query', 1);
  expect(b.searchRooms).not.toHaveBeenCalled();
  const aPage = session.getSnapshot().pages.a.paging;
  await aPage.loadMore();
  await session.selectSite('b');
  await session.selectSite('a');
  expect(a.searchRooms).toHaveBeenCalledTimes(2);
  expect(a.searchRooms).toHaveBeenLastCalledWith('query', 2);
  expect(session.getSnapshot().pages.a.paging).toBe(aPage);
  expect(aPage.getSnapshot().items).toHaveLength(2);
  session.dispose();
});

test('mode and query replacements invalidate every platform old response, including a hidden page', async () => {
  const a = client(),
    b = client();
  let finishA!: (result: {
    items: ReturnType<typeof room>[];
    hasMore: boolean;
  }) => void;
  let finishB!: typeof finishA;
  jest.mocked(a.searchRooms).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishA = resolve;
      }),
  );
  jest.mocked(b.searchRooms).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishB = resolve;
      }),
  );
  const session = new SearchSession({ a, b });
  const first = session.submit('old', 0),
    second = session.selectSite('b');
  const oldPages = session.getSnapshot().pages;
  await session.submit('new', 1);
  finishA({ items: [room('staleA')], hasMore: false });
  finishB({ items: [room('staleB')], hasMore: false });
  await Promise.all([first, second]);
  expect(session.getSnapshot().pages.b.paging.getSnapshot().items).toEqual([
    { kind: 'anchor', value: anchor('anchor') },
  ]);
  expect(oldPages.a.paging.getSnapshot().items).toEqual([]);
  expect(oldPages.b.paging.getSnapshot().items).toEqual([]);
  await session.selectSite('a');
  expect(a.searchAnchors).toHaveBeenCalledWith('new', 1);
  session.dispose();
});

test('empty input matches source early return and nonempty input is preserved verbatim', async () => {
  const a = client(),
    session = new SearchSession({ a });
  await session.submit('  name  ', 0);
  const state = session.getSnapshot();
  expect(a.searchRooms).toHaveBeenCalledWith('  name  ', 1);
  await session.submit('', 1);
  expect(session.getSnapshot()).toBe(state);
  expect(a.searchAnchors).not.toHaveBeenCalled();
  session.dispose();
});

test('an empty result is retained while an errored empty platform retries when revisited', async () => {
  const a = client(),
    b = client();
  jest.mocked(a.searchRooms).mockRejectedValueOnce(Error('offline'));
  jest.mocked(b.searchRooms).mockResolvedValue({ items: [], hasMore: false });
  const session = new SearchSession({ a, b });
  await session.submit('query', 0);
  expect(session.getSnapshot().pages.a.paging.getSnapshot().error).toBe(
    'offline',
  );
  await session.selectSite('b');
  await session.selectSite('a');
  await session.selectSite('b');
  expect(a.searchRooms).toHaveBeenCalledTimes(2);
  expect(b.searchRooms).toHaveBeenCalledTimes(1);
  session.dispose();
});

test('leaving search cancels pending platform responses without emitting late results', async () => {
  const a = client();
  let finish!: (result: {
    items: ReturnType<typeof room>[];
    hasMore: boolean;
  }) => void;
  jest.mocked(a.searchRooms).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const session = new SearchSession({ a });
  const pending = session.submit('query', 0);
  const paging = session.getSnapshot().pages.a.paging,
    changed = jest.fn();
  paging.subscribe(changed);
  session.dispose();
  finish({ items: [room('late')], hasMore: false });
  await pending;
  expect(changed).not.toHaveBeenCalled();
  expect(paging.getSnapshot().items).toEqual([]);
});
