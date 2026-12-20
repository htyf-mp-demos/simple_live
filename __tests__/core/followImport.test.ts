import type { FollowService } from '../../src/services/FollowService';
import type { AppDataStore } from '../../src/services/AppDataStore';
import { FollowUser } from '../../src/models/FollowUser';
let mockFailWrite = false;
jest.mock('../../src/services/storageNative', () => {
  const { AppDataStore } = require('../../src/services/AppDataStore');
  const data = new Map<string, string>();
  return {
    appDataStore: new AppDataStore(
      {
        getString: (key: string) => data.get(key),
        set: (key: string, value: string) => {
          if (mockFailWrite) throw Error('disk full');
          data.set(key, value);
        },
      },
      async () => ({}),
    ),
  };
});
jest.mock('../../src/app/sites', () => ({ Sites: { allSites: {} } }));
jest.mock('../../src/services/logicalCpuCount', () => ({
  readLogicalCpuCount: async () => 8,
}));
let service: FollowService, store: AppDataStore;
const row = (id: string, tag = '全部'): FollowUser => ({
  id,
  siteId: 'bilibili',
  roomId: id,
  userName: `用户${id}`,
  face: '',
  tag,
  addTime: '2026-10-29 00:00:00.123456',
});
beforeEach(async () => {
  jest.resetModules();
  mockFailWrite = false;
  store = require('../../src/services/storageNative').appDataStore;
  await store.setValue('followList', [row('old')]);
  await store.setValue('ThemeMode', 2);
  service =
    require('../../src/services/FollowService').FollowService.getInstance();
  await service.loadData(false);
});
afterEach(() => service.destroy());

test('source seven-field list merges rows and tags; repeated import preserves tag IDs and member uniqueness', async () => {
  const content = JSON.stringify([row('old', '游戏'), row('new', '游戏')]);
  await service.inputJson(content);
  expect(service.followList.map(item => item.id)).toEqual(['old', 'new']);
  const tags = await store.getValue<any[]>('followTagList', []);
  expect(tags).toHaveLength(1);
  expect(tags[0]).toMatchObject({ tag: '游戏', userId: ['old', 'new'] });
  await service.inputJson(content);
  expect(await store.getValue('followTagList', [])).toEqual(tags);
  expect(
    (await store.getValue<FollowUser[]>('followList', [])).map(item => item.id),
  ).toEqual(['old', 'new']);
  expect(await store.getValue('ThemeMode', 0)).toBe(2);
});

test('the entire list is validated before committing, including the last row', async () => {
  const before = await store.readValues();
  await expect(
    service.inputJson(
      JSON.stringify([
        row('good', '新标签'),
        { ...row('bad'), addTime: 'not-a-date' },
      ]),
    ),
  ).rejects.toThrow();
  expect(await store.readValues()).toEqual(before);
  expect(service.followList.map(item => item.id)).toEqual(['old']);
  for (const invalid of [
    '{}',
    'null',
    '[null]',
    JSON.stringify([{ ...row('missing'), id: '' }]),
  ])
    await expect(service.inputJson(invalid)).rejects.toThrow();
  expect(await store.readValues()).toEqual(before);
});

test('source date-only and six-digit dates survive export with only seven allowed fields', async () => {
  const a = {
    ...row('a'),
    addTime: '2026-01-01',
    tag: undefined,
    liveStatus: 2,
    extra: 'ignored',
  };
  await service.inputJson(JSON.stringify([a, row('b')]));
  const exported = JSON.parse(service.generateJson());
  expect(exported.find((item: any) => item.id === 'a')).toEqual({
    siteId: 'bilibili',
    id: 'a',
    roomId: 'a',
    userName: '用户a',
    face: '',
    addTime: '2026-01-01',
    tag: '全部',
  });
  expect(exported.find((item: any) => item.id === 'b').addTime).toBe(
    '2026-10-29 00:00:00.123456',
  );
  for (const item of exported)
    expect(Object.keys(item)).toEqual([
      'siteId',
      'id',
      'roomId',
      'userName',
      'face',
      'addTime',
      'tag',
    ]);
});

test('failed import preserves both saved lists and the current view', async () => {
  const before = await store.readValues();
  mockFailWrite = true;
  await expect(
    service.inputJson(JSON.stringify([row('new', '新标签')])),
  ).rejects.toThrow('disk full');
  expect(await store.readValues()).toEqual(before);
  expect(service.followList.map(item => item.id)).toEqual(['old']);
});
