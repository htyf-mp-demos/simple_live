import {
  AppDataStore,
  APP_STORAGE_ID,
  StringStorage,
} from '../../src/services/AppDataStore';

function memory() {
  const values = new Map<string, string>();
  const adapter: StringStorage = {
    getString: key => values.get(key),
    set: (key, value) => values.set(key, value),
  };
  return { values, adapter };
}

test('uses a stable app-specific namespace and preserves typed values across instance recreation', async () => {
  expect(APP_STORAGE_ID).toBe('htyf.plugin_live.storage.v1');
  const first = memory(),
    unrelated = memory();
  const store = new AppDataStore(first.adapter, async () => ({
    FirstRun: false,
  }));
  await store.setValue('WebDAVUser', '00123');
  await store.setValue('DanmuSize', 18);
  const next = new AppDataStore(first.adapter, async () => {
    throw Error('must not read legacy twice');
  });
  expect(await next.getValue('WebDAVUser', '')).toBe('00123');
  expect(await next.getValue('DanmuSize', 0)).toBe(18);
  expect(await next.getValue('FirstRun', true)).toBe(false);
  expect(unrelated.values.size).toBe(0);
});

test('recreated JS instances read current data before each write', async () => {
  const disk = memory();
  const a = new AppDataStore(disk.adapter, async () => ({}));
  const b = new AppDataStore(disk.adapter, async () => ({}));
  await Promise.all([a.initialize(), b.initialize()]);
  await a.setValue('DanmuSize', 22);
  await b.setValue('DanmuEnable', false);
  expect(await a.getValue('DanmuSize', 16)).toBe(22);
  expect(await a.getValue('DanmuEnable', true)).toBe(false);
});

test('initialization failure leaves no migration marker and can be retried', async () => {
  const disk = memory();
  const reader = jest
    .fn()
    .mockRejectedValueOnce(new Error('locked file'))
    .mockResolvedValueOnce({ followList: [{ id: 'bilibili_1' }] });
  const store = new AppDataStore(disk.adapter, reader);
  await expect(store.initialize()).rejects.toThrow('locked file');
  expect(disk.values.size).toBe(0);
  await store.initialize();
  expect(await store.getValue('followList', [])).toEqual([
    { id: 'bilibili_1' },
  ]);
});

test('late legacy reads cannot overwrite data initialized by another runtime', async () => {
  const disk = memory();
  let finish!: (value: Record<string, unknown>) => void;
  const a = new AppDataStore(
    disk.adapter,
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  const pending = a.initialize();
  const b = new AppDataStore(disk.adapter, async () => ({ DanmuSize: 16 }));
  await b.setValue('DanmuSize', 24);
  finish({ DanmuSize: 18 });
  await pending;
  expect(await a.getValue('DanmuSize', 0)).toBe(24);
});

test('configuration import/export matches settings and shield boxes while preserving database records', async () => {
  const disk = memory();
  const database = {
    followList: [{ id: 'bilibili_1' }],
    followTagList: [{ id: 'tag' }],
    historyList: [{ id: 'huya_2' }],
  };
  const store = new AppDataStore(disk.adapter, async () => ({
    ...database,
    DanmuSize: 16,
    DanmuShield_old: 'old',
  }));
  expect(await store.exportConfiguration()).toEqual({
    config: { DanmuSize: 16 },
    shield: { old: 'old' },
  });
  await store.importConfiguration({
    config: { DanmuEnable: false, WebDAVUser: '00123' },
    shield: { new: 'new', '/foo/': '/foo/' },
  });
  expect(await store.exportConfiguration()).toEqual({
    config: { DanmuEnable: false, WebDAVUser: '00123' },
    shield: { new: 'new', '/foo/': '/foo/' },
  });
  for (const [key, value] of Object.entries(database))
    expect(await store.getValue(key, [])).toEqual(value);
  await store.resetConfiguration();
  expect(await store.exportConfiguration()).toEqual({ config: {}, shield: {} });
  for (const [key, value] of Object.entries(database))
    expect(await store.getValue(key, [])).toEqual(value);
});

test('invalid imports and failed commits preserve the original snapshot', async () => {
  const disk = memory();
  let fail = false;
  const store = new AppDataStore(
    {
      getString: disk.adapter.getString,
      set: (key, value) => {
        if (fail) throw new Error('disk full');
        disk.adapter.set(key, value);
      },
    },
    async () => ({ DanmuSize: 16 }),
  );
  await store.initialize();
  const original = disk.values.get('state');
  await expect(
    store.importConfiguration({ config: {}, shield: { invalid: 42 } }),
  ).rejects.toThrow('屏蔽词');
  expect(disk.values.get('state')).toBe(original);
  fail = true;
  await expect(
    store.importConfiguration({ config: { DanmuSize: 22 }, shield: {} }),
  ).rejects.toThrow('disk full');
  expect(disk.values.get('state')).toBe(original);
});

test('corrupt current data is never replaced by defaults or a legacy snapshot', async () => {
  const disk = memory();
  disk.values.set('state', '{broken');
  const legacy = jest.fn().mockResolvedValue({});
  const store = new AppDataStore(disk.adapter, legacy);
  await expect(store.initialize()).rejects.toThrow('本地数据');
  expect(legacy).not.toHaveBeenCalled();
  expect(disk.values.get('state')).toBe('{broken');
});
