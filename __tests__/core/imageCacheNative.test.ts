jest.mock('react-native', () => ({
  Image: {
    prefetch: jest.fn(async () => true),
    getSize: jest.fn((_uri, success) => success(2, 3)),
  },
}));
jest.mock('axios', () => ({
  __esModule: true,
  default: {
    get: jest.fn(async () => ({
      status: 200,
      data: new Uint8Array([0, 255, 128, 1]).buffer,
    })),
  },
}));
jest.mock('@dr.pogodin/react-native-fs', () => {
  const files = new Map<string, string>();
  return {
    CachesDirectoryPath: '/owned-cache',
    mkdir: jest.fn(async () => {}),
    exists: jest.fn(async path => files.has(path)),
    writeFile: jest.fn(async (path, value) => {
      files.set(path, value);
    }),
    moveFile: jest.fn(async (from, to) => {
      files.set(to, files.get(from)!);
      files.delete(from);
    }),
    unlink: jest.fn(async path => {
      files.delete(path);
    }),
  };
});

beforeEach(() => jest.resetModules());

test('iOS does not multiply native transport retries by another JS retry loop', async () => {
  const axios = require('axios').default;
  axios.get.mockRejectedValue(Error('native transport exhausted'));
  const cache = require('../../src/services/imageCacheNative').sourceImageCache;
  const request = cache.acquire('https://images.invalid/reset.png');
  await expect(request.result).rejects.toThrow('Image unavailable');
  request.release();
  expect(axios.get).toHaveBeenCalledTimes(2);
});

test('native requests isolate cookies and atomically persist exact binary bytes under an opaque own-directory key', async () => {
  const axios = require('axios').default;
  const files = require('@dr.pogodin/react-native-fs');
  const image = require('react-native').Image;
  const cache = require('../../src/services/imageCacheNative').sourceImageCache;
  const uri = 'https://images.invalid/a.png?private=opaque';
  const request = cache.acquire(uri);
  const decoded = await request.result;
  request.release();
  expect(axios.get).toHaveBeenCalledWith(
    uri,
    expect.objectContaining({
      withCredentials: false,
      responseType: 'arraybuffer',
    }),
  );
  expect(axios.get.mock.calls[0][1].validateStatus(404)).toBe(true);
  expect(files.writeFile).toHaveBeenCalledWith(
    expect.stringMatching(
      /^\/owned-cache\/htyf_plugin_live_images\/temporary-/,
    ),
    'AP+AAQ==',
    'base64',
  );
  expect(decoded).toMatchObject({
    uri: expect.stringMatching(
      /^file:\/\/\/owned-cache\/htyf_plugin_live_images\/[a-f0-9]{32}$/,
    ),
    width: 2,
    height: 3,
  });
  expect(image.prefetch).toHaveBeenCalledWith(decoded.uri);
  expect(image.getSize).toHaveBeenCalledWith(
    decoded.uri,
    expect.any(Function),
    expect.any(Function),
  );
  const returned = cache.acquire(uri);
  expect(await returned.result).toBe(decoded);
  returned.release();
  expect(axios.get).toHaveBeenCalledTimes(1);
});

test('native disk write failure removes staging and still decodes a network fallback', async () => {
  const files = require('@dr.pogodin/react-native-fs');
  const axios = require('axios').default;
  files.moveFile.mockRejectedValueOnce(Error('disk'));
  const cache = require('../../src/services/imageCacheNative').sourceImageCache;
  const request = cache.acquire('https://images.invalid/write-failure.png');
  const decoded = await request.result;
  request.release();
  expect(decoded.uri).toContain('/temporary-');
  expect(files.unlink).toHaveBeenCalledTimes(1);
  expect(axios.get).toHaveBeenCalledTimes(2);
});

test('actual prefetch failure cannot be reported as success merely because getSize could return dimensions', async () => {
  const image = require('react-native').Image;
  image.prefetch.mockResolvedValue(false);
  const files = require('@dr.pogodin/react-native-fs');
  const cache = require('../../src/services/imageCacheNative').sourceImageCache;
  const request = cache.acquire('https://images.invalid/corrupt.png');
  await expect(request.result).rejects.toThrow('Image unavailable');
  request.release();
  expect(image.getSize).not.toHaveBeenCalled();
  expect(files.unlink).toHaveBeenCalledTimes(1);
});
