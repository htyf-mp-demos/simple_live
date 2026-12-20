import {
  SourceImageCache,
  SourceImagePorts,
} from '../../src/services/SourceImageCache';
import { bytesToBase64 } from '../../src/utils/bytesToBase64';

const valid = new Uint8Array([1, 2, 3]);
const bad = new Uint8Array([0]);
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
};
function fixture(limits?: { entries: number; bytes: number }) {
  const disk = new Map<string, string>();
  const files = new Map<string, Uint8Array>();
  const deleted: string[] = [];
  let sequence = 0;
  const ports: SourceImagePorts = {
    find: jest.fn(async url => disk.get(url)),
    write: jest.fn(async (url, bytes) => {
      const uri = 'file://raw/' + url;
      disk.set(url, uri);
      files.set(uri, bytes);
      return uri;
    }),
    temporary: jest.fn(async bytes => {
      const uri = 'file://temporary/' + ++sequence;
      files.set(uri, bytes);
      return uri;
    }),
    removeTemporary: jest.fn(async uri => {
      deleted.push(uri);
      files.delete(uri);
    }),
    decode: jest.fn(async uri => {
      if (files.get(uri)?.[0] !== 1) throw Error('Invalid bitmap');
      return { width: 2, height: 3 };
    }),
    request: jest.fn(async () => ({ status: 200, bytes: valid })),
    delay: jest.fn(async () => {}),
  };
  return {
    cache: new SourceImageCache(ports, limits),
    ports,
    disk,
    files,
    deleted,
  };
}

test('warm return keeps a success-once image, independently of HTTP caching or mounted rows', async () => {
  const { cache, ports } = fixture();
  jest
    .mocked(ports.request)
    .mockResolvedValueOnce({ status: 200, bytes: valid })
    .mockResolvedValue({ status: 404, bytes: bad });
  const first = cache.acquire('a');
  const image = await first.result;
  first.release();
  expect(cache.peek('a')).toBe(image);
  const returning = cache.acquire('a');
  expect(await returning.result).toBe(image);
  returning.release();
  expect(ports.request).toHaveBeenCalledTimes(1);
});

test('two mounted consumers and a late remount share one pending request even after both release', async () => {
  const { cache, ports } = fixture();
  const network = deferred<{ status: number; bytes: Uint8Array }>();
  jest.mocked(ports.request).mockImplementation(() => network.promise);
  const a = cache.acquire('a'),
    b = cache.acquire('a');
  a.release();
  b.release();
  b.release();
  const returned = cache.acquire('a');
  expect(returned.result).toBe(a.result);
  network.resolve({ status: 200, bytes: valid });
  await returned.result;
  returned.release();
  expect(ports.request).toHaveBeenCalledTimes(1);
});

test('a new cache reads persisted raw bytes without an HTTP request', async () => {
  const { cache, ports } = fixture();
  const first = cache.acquire('a');
  await first.result;
  first.release();
  const restarted = new SourceImageCache(ports);
  const returned = restarted.acquire('a');
  await expect(returned.result).resolves.toMatchObject({
    uri: 'file://raw/a',
    width: 2,
    height: 3,
  });
  returned.release();
  expect(ports.request).toHaveBeenCalledTimes(1);
});

test.each([404, 403, 500, 204])(
  'HTTP %i gets one cache-pass request and one independent fallback, no transport retries',
  async status => {
    const { cache, ports } = fixture();
    jest.mocked(ports.request).mockResolvedValue({ status, bytes: valid });
    const request = cache.acquire('a');
    await expect(request.result).rejects.toThrow('Image unavailable');
    request.release();
    expect(ports.request).toHaveBeenCalledTimes(2);
    expect(ports.delay).not.toHaveBeenCalled();
    expect(cache.peek('a')).toBeUndefined();
  },
);

test('a permanent transport error gets two independent groups of four attempts at 100/100/0ms', async () => {
  const { cache, ports } = fixture();
  const timeline: number[] = [];
  jest.mocked(ports.request).mockImplementation(async () => {
    timeline.push(0);
    throw Error('reset');
  });
  jest.mocked(ports.delay).mockImplementation(async milliseconds => {
    timeline.push(milliseconds);
  });
  const request = cache.acquire('a');
  await expect(request.result).rejects.toThrow('Image unavailable');
  request.release();
  expect(timeline).toEqual([0, 100, 0, 100, 0, 0, 0, 100, 0, 100, 0, 0]);
});

test('transport recovery stops retrying after the first success', async () => {
  const { cache, ports } = fixture();
  jest.mocked(ports.request).mockRejectedValueOnce(Error('reset'));
  const request = cache.acquire('a');
  await request.result;
  request.release();
  expect(ports.request).toHaveBeenCalledTimes(2);
  expect(ports.delay).toHaveBeenCalledTimes(1);
});

test('corrupt raw bytes stay persisted; decoded fallback is shared until evicted', async () => {
  const { cache, ports, files } = fixture();
  jest.mocked(ports.request).mockResolvedValueOnce({ status: 200, bytes: bad });
  const request = cache.acquire('a');
  const image = await request.result;
  request.release();
  expect(image.uri).toBe('file://temporary/1');
  expect(files.get('file://raw/a')).toBe(bad);
  expect(ports.request).toHaveBeenCalledTimes(2);
  const returned = cache.acquire('a');
  expect(await returned.result).toBe(image);
  returned.release();
  const restarted = new SourceImageCache(ports);
  const next = restarted.acquire('a');
  await next.result;
  next.release();
  expect(ports.request).toHaveBeenCalledTimes(3);
  expect(files.get('file://raw/a')).toBe(bad);
});

test('corrupt fallback also fails, removes only its temporary file, and later mounts retry', async () => {
  const { cache, ports, deleted, files } = fixture();
  jest.mocked(ports.request).mockResolvedValue({ status: 200, bytes: bad });
  const first = cache.acquire('a');
  await expect(first.result).rejects.toThrow();
  first.release();
  expect(deleted).toEqual(['file://temporary/1']);
  expect(files.get('file://raw/a')).toBe(bad);
  const returned = cache.acquire('a');
  await expect(returned.result).rejects.toThrow();
  returned.release();
  expect(ports.request).toHaveBeenCalledTimes(3);
});

test('disk write failure uses the independent network fallback', async () => {
  const { cache, ports } = fixture();
  jest.mocked(ports.write).mockRejectedValue(Error('disk full'));
  const request = cache.acquire('a');
  await expect(request.result).resolves.toMatchObject({
    uri: 'file://temporary/1',
  });
  request.release();
  expect(ports.request).toHaveBeenCalledTimes(2);
});

test('LRU eviction respects live images and removes transient files only after their last listener releases', async () => {
  const { cache, ports, disk, files, deleted } = fixture({
    entries: 1,
    bytes: 24,
  });
  disk.set('a', 'file://bad');
  files.set('file://bad', bad);
  const a = cache.acquire('a');
  const first = await a.result;
  const b = cache.acquire('b');
  await b.result;
  b.release();
  expect(cache.peek('a')).toBe(first);
  expect(deleted).toEqual([]);
  a.release();
  expect(cache.peek('a')).toBeUndefined();
  expect(deleted).toEqual([first.uri]);
  expect(ports.removeTemporary).toHaveBeenCalledTimes(1);
});

test('decoded byte budget counts width*height*4; oversized images remain live without being retained', async () => {
  const { cache } = fixture({ entries: 10, bytes: 23 });
  const request = cache.acquire('a');
  const image = await request.result;
  expect(cache.peek('a')).toBe(image);
  request.release();
  expect(cache.peek('a')).toBeUndefined();
});

test('LRU hits refresh recency and evicted raw images still load from disk', async () => {
  const { cache, ports } = fixture({ entries: 2, bytes: 100 });
  for (const key of ['a', 'b', 'a', 'c']) {
    const lease = cache.acquire(key);
    await lease.result;
    lease.release();
  }
  expect(cache.peek('a')).toBeDefined();
  expect(cache.peek('b')).toBeUndefined();
  const b = cache.acquire('b');
  await b.result;
  b.release();
  expect(ports.request).toHaveBeenCalledTimes(3);
});

test('invalidating an old lease cannot evict its replacement', async () => {
  const { cache } = fixture();
  const first = cache.acquire('a');
  await first.result;
  first.invalidate();
  const second = cache.acquire('a');
  const current = await second.result;
  first.invalidate();
  first.release();
  expect(cache.peek('a')).toBe(current);
  second.release();
});

test.each([0, 1, 2, 3, 4, 16384, 50000])(
  'binary encoder handles %i bytes without Buffer/btoa, including chunk boundaries',
  length => {
    const bytes = Uint8Array.from({ length }, (_, index) => index % 256);
    expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
  },
);
