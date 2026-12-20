import type { FollowService } from '../../src/services/FollowService';
import { FollowUser } from '../../src/models/FollowUser';
import type { Sites } from '../../src/app/sites';

jest.mock('../../src/services/LocalStorageService', () => ({
  LocalStorageService: {
    kAutoUpdateFollowEnable: 'enabled',
    kUpdateFollowDuration: 'duration',
    kUpdateFollowThreadCount: 'threads',
    getInstance: () => ({
      getValue: jest.fn(
        async (key: string, fallback: unknown) => mockSettings[key] ?? fallback,
      ),
    }),
  },
}));
jest.mock('../../src/services/DBService', () => ({
  DBService: {
    getInstance: () => ({
      getFollowList: async () => mockRows.map(row => ({ ...row })),
      getFollowTagList: async () => [],
    }),
  },
}));
jest.mock('../../src/app/sites', () => ({ Sites: { allSites: {} } }));
jest.mock('../../src/services/logicalCpuCount', () => ({
  readLogicalCpuCount: async () => 8,
}));
let mockSettings: Record<string, unknown>;
let mockRows: FollowUser[];
let service: FollowService;
let sites: typeof Sites;
const row = (id: string, siteId = 'a'): FollowUser => ({
  id,
  siteId,
  roomId: id,
  userName: id,
  face: '',
  tag: '全部',
  addTime: '2026-01-01T00:00:00Z',
});
const site = (getLiveStatus: (id: string) => Promise<boolean>) => ({
  id: 'test',
  name: 'test',
  logo: null,
  liveSite: {
    getLiveStatus,
    getRoomDetail: async () => ({ showTime: '2026-01-01' }),
  },
});
async function flush() {
  // Drain pending promises at the current fake time without assuming a microtask depth.
  await jest.advanceTimersByTimeAsync(0);
}
beforeEach(() => {
  jest.useFakeTimers();
  mockSettings = { threads: 2 };
  mockRows = [];
  jest.resetModules();
  service =
    require('../../src/services/FollowService').FollowService.getInstance();
  sites = require('../../src/app/sites').Sites;
  Object.keys(sites.allSites).forEach(k => delete sites.allSites[k]);
});
afterEach(() => {
  service.destroy();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('a free worker takes the next interleaved platform instead of waiting for a static chunk', async () => {
  mockRows = [
    row('a1'),
    row('a2'),
    row('b1', 'b'),
    row('b2', 'b'),
    row('c1', 'c'),
  ];
  const starts: string[] = [],
    finish = new Map<string, (value: boolean) => void>();
  const get = (id: string) => {
    starts.push(id);
    return new Promise<boolean>(resolve => finish.set(id, resolve));
  };
  for (const id of ['a', 'b', 'c']) sites.allSites[id] = site(get);
  const pending = service.loadData();
  await flush();
  expect(starts).toEqual(['a1', 'b1']);
  finish.get('b1')!(false);
  await flush();
  expect(starts).toEqual(['a1', 'b1', 'c1']);
  finish.get('c1')!(false);
  await flush();
  finish.get('a2')!(false);
  await flush();
  finish.get('b2')!(false);
  finish.get('a1')!(false);
  await pending;
  expect(service.updating).toBe(false);
  expect(service.notLiveList).toHaveLength(5);
});

test('automatic setting zero processes data with the source CPU-derived limit instead of starting zero workers', async () => {
  mockSettings.threads = 0;
  mockRows = Array.from({ length: 25 }, (_, i) => row(String(i)));
  let active = 0,
    max = 0;
  const finishes: Array<() => void> = [];
  sites.allSites.a = site(async () => {
    active++;
    max = Math.max(max, active);
    await new Promise<void>(resolve => finishes.push(resolve));
    active--;
    return false;
  });
  const pending = service.loadData();
  await flush();
  expect(max).toBe(20);
  while (service.updating) {
    finishes.splice(0).forEach(f => f());
    await flush();
  }
  await pending;
  expect(service.notLiveList).toHaveLength(25);
});

test('overlapping refresh requests share work and a local reload retires old results', async () => {
  mockRows = [row('old')];
  let finish!: (value: boolean) => void;
  const calls: string[] = [];
  sites.allSites.a = site(id => {
    calls.push(id);
    return new Promise(resolve => {
      finish = resolve;
    });
  });
  const a = service.loadData(),
    b = service.loadData();
  await flush();
  expect(calls).toEqual(['old']);
  mockRows = [row('new')];
  await service.loadData(false);
  finish(true);
  await Promise.all([a, b]);
  expect(service.followList.map(x => x.id)).toEqual(['new']);
  expect(service.updating).toBe(false);
});

test('a live detail failure has the same unknown status as the original outer catch', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockRows = [row('failed')];
  sites.allSites.a = site(async () => true);
  sites.allSites.a.liveSite.getRoomDetail = async () => {
    throw Error('offline');
  };
  await service.loadData();
  expect(service.followList[0].liveStatus).toBe(0);
  expect(service.liveList).toEqual([]);
});

test('destroy invalidates an in-flight timer preference read', async () => {
  mockSettings = { enabled: true, duration: 1 };
  service.initTimer();
  service.destroy();
  await flush();
  expect(jest.getTimerCount()).toBe(0);
});

test('saved periodic refresh uses minutes, disabling stops it, and the default is disabled', async () => {
  mockSettings = { threads: 1 };
  mockRows = [row('timer')];
  const calls: string[] = [];
  sites.allSites.a = site(async id => {
    calls.push(id);
    return false;
  });
  service.initTimer();
  await flush();
  await jest.advanceTimersByTimeAsync(600000);
  expect(calls).toEqual([]);
  mockSettings.enabled = true;
  mockSettings.duration = 90;
  service.initTimer();
  await flush();
  await jest.advanceTimersByTimeAsync(5399999);
  expect(calls).toEqual([]);
  await jest.advanceTimersByTimeAsync(1);
  expect(calls).toEqual(['timer']);
  mockSettings.enabled = false;
  service.initTimer();
  await flush();
  expect(jest.getTimerCount()).toBe(0);
});
