import { readFileSync } from 'node:fs';
import { AppDataStore } from '../../src/services/AppDataStore';
import {
  allSyncData,
  SyncDataService,
  wireDate,
} from '../../src/services/syncData';
import {
  archiveFiles,
  decodeSyncArchive,
  encodeSyncArchive,
} from '../../src/services/syncArchive';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const base = {
  id: 'bilibili_1',
  roomId: '1',
  siteId: 'bilibili',
  userName: '测试主播',
  face: '',
};
const history = { ...base, updateTime: '2026-10-28T05:00:00.000Z' };
const follow = { ...base, addTime: '2026-10-28T05:00:00.000Z', tag: '全部' };
function setup(initial: Record<string, unknown> = {}) {
  const values = new Map<string, string>();
  let fail = false;
  const set = jest.fn((key: string, value: string) => {
    if (fail) throw new Error('disk full');
    values.set(key, value);
  });
  const store = new AppDataStore(
    { getString: key => values.get(key), set },
    async () => initial,
  );
  const changed = jest.fn(async () => {}),
    data = new SyncDataService(store, changed);
  return {
    store,
    data,
    values,
    changed,
    set,
    fail: () => {
      fail = true;
    },
  };
}

test('decodes independent standard-ZIP fixture using Flutter filenames, data envelopes and Dart timestamps', () => {
  const bytes = readFileSync('__tests__/fixtures/flutter-webdav.zip');
  const parsed = decodeSyncArchive(bytes);
  expect(parsed.follows?.[0]).toMatchObject({
    id: 'bilibili_1',
    addTime: '2026-10-28T04:00:00.123456Z',
  });
  expect(parsed.tags?.[0]).toMatchObject({
    tag: '游戏',
    userId: ['bilibili_1'],
  });
  expect(parsed.history?.[0].updateTime).toBe('2026-10-28T04:30:00.000000Z');
  expect(parsed.shield).toEqual(['测试屏蔽词', '/广告/']);
  expect(parsed.settings?.WebDAVUser).toBe('00123');
});

test('writes only six original archive names and envelopes; no runtime status fields are exported', async () => {
  const { data } = setup({
    followList: [{ ...follow, liveStatus: 2 }],
    historyList: [history],
    followTagList: [{ id: 'tag', tag: '游戏', userId: [base.id] }],
    DanmuShield_test: 'test',
    DanmuSize: 20,
  });
  const snapshot = await data.snapshot(),
    zip = unzipSync(encodeSyncArchive(snapshot));
  expect(Object.keys(zip).sort()).toEqual(Object.values(archiveFiles).sort());
  expect(JSON.parse(strFromU8(zip[archiveFiles.follows]))).toEqual({
    data: [follow],
  });
  expect(decodeSyncArchive(encodeSyncArchive(snapshot))).toEqual(snapshot);
});

test('WebDAV replaces follows and tags, retains newer history, merges shield and restores settings atomically', async () => {
  const { store, data, set } = setup({
    followList: [follow],
    followTagList: [{ id: 'old', tag: 'old', userId: [] }],
    historyList: [history],
    DanmuShield_local: 'local',
    DanmuSize: 16,
  });
  await store.initialize();
  set.mockClear();
  await data.restore(
    {
      follows: [],
      tags: [{ id: 'new', tag: 'new', userId: [] }],
      history: [
        { ...history, updateTime: '2026-10-27T05:00:00Z' },
        {
          ...history,
          id: 'huya_2',
          roomId: '2',
          siteId: 'huya',
          updateTime: '2026-10-29T05:00:00Z',
        },
      ],
      shield: ['remote'],
      settings: { DanmuSize: 24 },
    },
    allSyncData,
  );
  const result = await store.readValues();
  expect(result.followList).toEqual([]);
  expect(result.followTagList).toMatchObject([{ id: 'new' }]);
  expect(result.historyList).toMatchObject([{ id: 'huya_2' }, history]);
  expect(result.DanmuShield_local).toBe('local');
  expect(result.DanmuShield_remote).toBe('remote');
  expect(result.DanmuSize).toBe(24);
  expect(set).toHaveBeenCalledTimes(1);
});

test('unchecked account cannot be restored indirectly through Settings.json; other unchecked categories remain local', async () => {
  const { data, store } = setup({
    BilibiliCookie: 'local-fake-cookie',
    followList: [follow],
    DanmuShield_local: 'local',
  });
  await data.restore(
    {
      follows: [],
      shield: ['remote'],
      account: { cookie: 'remote-fake-cookie' },
      settings: { BilibiliCookie: 'indirect-fake-cookie', DanmuSize: 24 },
    },
    { ...allSyncData, account: false, follows: false, shield: false },
  );
  const values = await store.readValues();
  expect(values.BilibiliCookie).toBe('local-fake-cookie');
  expect(values.followList).toEqual([follow]);
  expect(values.DanmuShield_local).toBe('local');
  expect(values.DanmuShield_remote).toBeUndefined();
});

test('malformed selected files, missing identities and disk errors never partially overwrite local data', async () => {
  const { data, store, values, fail, changed } = setup({
    followList: [follow],
    historyList: [history],
  });
  await store.initialize();
  const original = values.get('state');
  await expect(
    data.restore(
      { follows: [], history: [{ ...history, updateTime: 'invalid' }] },
      allSyncData,
    ),
  ).rejects.toThrow('时间');
  await expect(
    data.receive('follows', JSON.stringify([{ ...follow, id: '' }]), true),
  ).rejects.toThrow('标识');
  expect(values.get('state')).toBe(original);
  expect(changed).not.toHaveBeenCalled();
  fail();
  await expect(data.receive('follows', '[]', true)).rejects.toThrow(
    'disk full',
  );
  expect(values.get('state')).toBe(original);
});

test('room/LAN merge and overwrite semantics keep unrelated categories untouched', async () => {
  const { data, store } = setup({
    followList: [follow],
    historyList: [history],
    DanmuShield_old: 'old',
  });
  await data.receive(
    'follows',
    JSON.stringify([
      { ...follow, id: 'douyu_2', siteId: 'douyu', roomId: '2' },
    ]),
    false,
  );
  expect((await data.snapshot()).follows).toHaveLength(2);
  await data.receive('follows', '[]', true);
  expect((await data.snapshot()).follows).toEqual([]);
  await data.receive('shield', '[" new ","new"]', true);
  expect([...(await store.getShieldList())]).toEqual(['new']);
  expect((await data.snapshot()).history).toEqual([history]);
});

test('unselected invalid account JSON is ignored, unknown archives are rejected, and corrupt ZIP cannot restore', () => {
  const bytes = zipSync({
    [archiveFiles.settings]: strToU8('{"data":{"DanmuSize":20}}'),
    [archiveFiles.account]: strToU8('invalid'),
  });
  expect(() => decodeSyncArchive(bytes)).toThrow('JSON');
  expect(decodeSyncArchive(bytes, { ...allSyncData, account: false })).toEqual({
    settings: { DanmuSize: 20 },
  });
  expect(() =>
    decodeSyncArchive(zipSync({ 'unrelated.json': strToU8('{}') })),
  ).toThrow('Simple Live');
  expect(() => decodeSyncArchive(strToU8('invalid'))).toThrow('ZIP');
});

test('Dart local and microsecond timestamps normalize without silently inventing dates', () => {
  expect(wireDate('2026-10-28 12:00:00.123456+08:00')).toBe(
    '2026-10-28T04:00:00.123456Z',
  );
  expect(wireDate('2026-10-28 12:00:00.123456')).toBe(
    new Date(2026, 9, 28, 12, 0, 0, 123)
      .toISOString()
      .replace('.123Z', '.123456Z'),
  );
  expect(() => wireDate('yesterday')).toThrow('时间');
});

test('invalid account types in settings cannot commit a backup that breaks the account client', async () => {
  const { data, store, values } = setup({
    BilibiliCookie: 'local-fake-cookie',
  });
  await store.initialize();
  const original = values.get('state');
  await expect(
    data.restore({ settings: { BilibiliCookie: 123 } }, allSyncData),
  ).rejects.toThrow('账号配置');
  expect(values.get('state')).toBe(original);
});

test('history merge retains the newer Dart timestamp when two records share the same millisecond', async () => {
  const local = {
    ...history,
    userName: '本地较新',
    updateTime: '2026-10-28T05:00:00.123900Z',
  };
  const { data } = setup({ historyList: [local] });
  await data.receive(
    'history',
    JSON.stringify([
      {
        ...history,
        userName: '远端较旧',
        updateTime: '2026-10-28 05:00:00.123100Z',
      },
    ]),
    false,
  );
  expect((await data.snapshot()).history).toEqual([local]);
});
