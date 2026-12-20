import { Image } from 'react-native';
import * as files from '@dr.pogodin/react-native-fs';
import axios from './httpClient';
import md5 from 'md5';
import { bytesToBase64 } from '../utils/bytesToBase64';
import { SourceImageCache } from './SourceImageCache';

// This mini-program owns only this directory. Host/global image caches and
// cookies are never cleared or modified.
const directory = `${files.CachesDirectoryPath}/htyf_plugin_live_images`;
const rawPath = (url: string) => `${directory}/${md5(url)}`;
let sequence = 0;
const instance = Math.random().toString(36).slice(2);
const temporaryPath = () =>
  `${directory}/temporary-${instance}-${Date.now()}-${++sequence}`;
const localURI = (path: string) => `file://${path}`;
const pathOf = (uri: string) => uri.slice('file://'.length);
async function write(path: string, bytes: Uint8Array) {
  await files.mkdir(directory);
  await files.writeFile(path, bytesToBase64(bytes), 'base64');
  return localURI(path);
}

export const sourceImageCache = new SourceImageCache({
  // The iOS host's NSURLSession makes three wire attempts for one lost-
  // connection call (six owned native probes). Layering the Dart retry loop
  // on it caused24 requests. Let the native transport retry each pass. Its
  // six total requests differ from Dart's eight; acceptance records this
  // platform adaptation explicitly, rather than claiming exact wire parity.
  transportAttempts: 1,
  async find(url) {
    const path = rawPath(url);
    return (await files.exists(path)) ? localURI(path) : undefined;
  },
  async write(url, bytes) {
    const staging = temporaryPath();
    try {
      await write(staging, bytes);
      await files.moveFile(staging, rawPath(url));
      return localURI(rawPath(url));
    } catch {
      await files.unlink(staging).catch(() => {});
      throw new Error('Image cache unavailable');
    }
  },
  temporary(bytes) {
    return write(temporaryPath(), bytes);
  },
  async removeTemporary(uri) {
    await files.unlink(pathOf(uri));
  },
  async decode(uri) {
    // Actual native codec validation, including corrupt-body failures. The
    // renderer receives a local file only after decoding has succeeded.
    const prefetched = await Image.prefetch(uri);
    if (!prefetched) throw new Error('Image unavailable');
    return new Promise((resolve, reject) =>
      Image.getSize(uri, (width, height) => resolve({ width, height }), reject),
    );
  },
  async request(url) {
    const response = await axios.get<ArrayBuffer>(url, {
      withCredentials: false,
      responseType: 'arraybuffer',
      validateStatus: () => true,
    });
    return { status: response.status, bytes: new Uint8Array(response.data) };
  },
  delay: milliseconds =>
    new Promise(resolve => setTimeout(resolve, milliseconds)),
});
