import {
  SourceImageCache,
  SourceImagePorts,
} from '../../src/services/SourceImageCache';

let cache: SourceImageCache;
export const imagePorts: SourceImagePorts = {
  find: jest.fn(async () => undefined),
  write: jest.fn(
    async url => `file://owned-image-cache/${encodeURIComponent(url)}`,
  ),
  temporary: jest.fn(async () => 'file://owned-image-cache/fallback'),
  removeTemporary: jest.fn(async () => {}),
  decode: jest.fn(async () => ({ width: 1920, height: 1080 })),
  request: jest.fn(async () => ({ status: 200, bytes: new Uint8Array([1]) })),
  delay: jest.fn(async () => {}),
};
export function resetImageBoundary() {
  jest.clearAllMocks();
  cache = new SourceImageCache(imagePorts);
}
export function currentImageCache() {
  return cache;
}
resetImageBoundary();
