import type { FollowService } from '../../src/services/FollowService';
import type { AppDataStore } from '../../src/services/AppDataStore';
import { FollowUser } from '../../src/models/FollowUser';

let mockFailWrite = false;
jest.mock('../../src/services/storageNative', () => {
  const { AppDataStore } = require('../../src/services/AppDataStore');
  const values = new Map<string, string>();
  return {
    appDataStore: new AppDataStore(
      {
        getString: (key: string) => values.get(key),
        set: (key: string, value: string) => {
          if (mockFailWrite) throw Error('disk full');
          values.set(key, value);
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
  roomId: id,
  siteId: 'bilibili',
  userName: id,
  face: '',
  addTime: '2026-01-01',
  tag,
});
beforeEach(async () => {
  jest.resetModules();
  mockFailWrite = false;
  store = require('../../src/services/storageNative').appDataStore;
  await store.setValue('followList', [row('a'), row('b')]);
  service =
    require('../../src/services/FollowService').FollowService.getInstance();
  await service.loadData(false);
});
afterEach(() => service.destroy());

test('moving a follow to All removes custom membership and never persists system filter tags', async () => {
  const tag = await service.addFollowUserTag('游戏');
  await service.setItemTag(service.followList[0], tag.id);
  expect((await store.getValue<any[]>('followTagList', []))[0].userId).toEqual([
    'a',
  ]);
  expect((await store.getValue<FollowUser[]>('followList', []))[0].tag).toBe(
    '游戏',
  );
  await service.setItemTag(service.followList[0], '0');
  expect((await store.getValue<any[]>('followTagList', []))[0].userId).toEqual(
    [],
  );
  expect(service.followList[0].tag).toBe('全部');
  await expect(
    service.setItemTag(service.followList[0], '1'),
  ).rejects.toThrow();
  expect(
    (await store.getValue<any[]>('followTagList', [])).map(t => t.tag),
  ).toEqual(['游戏']);
});

test('rename and delete update persisted members and keep current live status', async () => {
  const tag = await service.addFollowUserTag('旧标签');
  await service.setItemTag(service.followList[0], tag.id);
  service.followList[0].liveStatus = 2;
  service.followList[0].liveStartTime = '123';
  await service.renameFollowTag(tag.id, '新标签');
  expect(service.followTagList[0]).toMatchObject({
    id: tag.id,
    tag: '新标签',
    userId: ['a'],
  });
  expect(service.followList[0]).toMatchObject({
    tag: '新标签',
    liveStatus: 2,
    liveStartTime: '123',
  });
  expect((await store.getValue<FollowUser[]>('followList', []))[0].tag).toBe(
    '新标签',
  );
  await service.delFollowUserTag(service.followTagList[0]);
  expect(service.followList[0]).toMatchObject({ tag: '全部', liveStatus: 2 });
  expect(await store.getValue('followTagList', [])).toEqual([]);
  expect((await store.getValue<FollowUser[]>('followList', []))[0].tag).toBe(
    '全部',
  );
});

test('tag ordering survives service recreation without changing IDs or membership', async () => {
  const a = await service.addFollowUserTag('A'),
    b = await service.addFollowUserTag('B'),
    c = await service.addFollowUserTag('C');
  await service.setItemTag(service.followList[0], b.id);
  await service.moveFollowTag(c.id, 0);
  await service.loadData(false);
  expect(service.followTagList.map(t => t.id)).toEqual([c.id, a.id, b.id]);
  expect(service.followTagList.map(t => t.order)).toEqual([0, 1, 2]);
  expect(service.followTagList[2].userId).toEqual(['a']);
});

test('blank, reserved and duplicate names are rejected without corrupting existing tags', async () => {
  for (const name of ['', '  ', '全部', '直播中', '未开播'])
    await expect(service.addFollowUserTag(name)).rejects.toThrow();
  const a = await service.addFollowUserTag('A'),
    b = await service.addFollowUserTag('B');
  await expect(service.addFollowUserTag(' A ')).rejects.toThrow('标签名重复');
  await expect(service.renameFollowTag(b.id, 'A')).rejects.toThrow(
    '标签名重复',
  );
  await expect(service.renameFollowTag(a.id, '全部')).rejects.toThrow();
  expect(service.followTagList.map(t => t.tag)).toEqual(['A', 'B']);
});

test('a queued drag rejects a changed ID order atomically without overwriting newer data', async () => {
  const a = await service.addFollowUserTag('A'),
    b = await service.addFollowUserTag('B'),
    c = await service.addFollowUserTag('C');
  const expectedIds = [a.id, b.id, c.id];
  const newer = service.moveFollowTag(c.id, 0);
  const stale = expect(
    service.moveFollowTag(b.id, 0, expectedIds),
  ).rejects.toThrow('标签列表已变更');
  await newer;
  const before = await store.readValues();
  await stale;
  expect(await store.readValues()).toEqual(before);
  expect(service.followTagList.map(t => t.id)).toEqual([c.id, a.id, b.id]);
});

test('a failed atomic rename leaves both member and tag snapshots unchanged', async () => {
  const tag = await service.addFollowUserTag('旧');
  await service.setItemTag(service.followList[0], tag.id);
  const before = await store.readValues();
  mockFailWrite = true;
  await expect(service.renameFollowTag(tag.id, '新')).rejects.toThrow(
    'disk full',
  );
  expect(await store.readValues()).toEqual(before);
  expect(service.followTagList[0].tag).toBe('旧');
  expect(service.followList[0].tag).toBe('旧');
});

test('unfollow during an in-flight status refresh retires stale rows and removes tag membership atomically', async () => {
  const tag = await service.addFollowUserTag('游戏');
  await service.setItemTag(service.followList[0], tag.id);
  let finish!: (live: boolean) => void;
  const response = new Promise<boolean>(resolve => {
    finish = resolve;
  });
  let started!: () => void;
  const siteStarted = new Promise<void>(resolve => {
    started = resolve;
  });
  const { Sites } = require('../../src/app/sites');
  Sites.allSites.bilibili = {
    liveSite: {
      getLiveStatus: () => {
        started();
        return response;
      },
    },
  };
  const refresh = service.loadData();
  // Wait for the actual site call, then remove before its deferred response.
  await siteStarted;
  const removed = service.followList.find(item => item.id === 'a')!;
  await service.removeFollow(removed);
  finish(false);
  await refresh;
  expect(
    (await store.getValue<FollowUser[]>('followList', [])).map(item => item.id),
  ).toEqual(['b']);
  expect(service.followList.map(item => item.id)).toEqual(['b']);
  expect(service.followTagList[0].userId).toEqual([]);
  expect(service.updating).toBe(false);
});
