export interface DecodedImage {
  uri: string;
  width: number;
  height: number;
}

export interface SourceImagePorts {
  /** A native transport may already retry below JS. Defaults to the source's
   * four attempts when the transport exposes individual attempts. */
  transportAttempts?: number;
  find(url: string): Promise<string | undefined>;
  write(url: string, bytes: Uint8Array): Promise<string>;
  temporary(bytes: Uint8Array): Promise<string>;
  removeTemporary(uri: string): Promise<void>;
  decode(uri: string): Promise<{ width: number; height: number }>;
  request(url: string): Promise<{ status: number; bytes: Uint8Array }>;
  delay(milliseconds: number): Promise<void>;
}

interface Entry {
  result: Promise<DecodedImage>;
  image?: DecodedImage;
  temporary?: string;
  listeners: number;
  invalid: boolean;
}

export interface ImageLease {
  result: Promise<DecodedImage>;
  release(): void;
  invalidate(): void;
}

/** ExtendedImage.network's shared pending/decoded cache and raw disk cache.
 * HTTP cache headers do not control the source disk cache. Its first pass
 * reads or writes raw bytes BEFORE decoding; a failed pass gets an independent
 * network fallback, which does not overwrite the raw cache. A transport error
 * retries four times per pass (100ms,100ms,0); HTTP/codec errors do not.
 */
export class SourceImageCache {
  private entries = new Map<string, Entry>();
  private retained = new Map<string, Entry>();
  private retainedBytes = 0;

  constructor(
    private readonly ports: SourceImagePorts,
    private readonly limits = { entries: 1000, bytes: 100 << 20 },
  ) {}

  peek(url: string): DecodedImage | undefined {
    return this.entries.get(url)?.image;
  }

  acquire(url: string): ImageLease {
    let entry = this.entries.get(url);
    if (!entry) {
      const current: Entry = {
        listeners: 0,
        invalid: false,
        result: Promise.resolve()
          .then(() => this.load(url, current))
          .then(
            image => {
              current.image = image;
              if (!current.invalid) this.retain(url, current);
              this.retire(url, current);
              return image;
            },
            () => {
              if (this.entries.get(url) === current) this.entries.delete(url);
              throw new Error('Image unavailable');
            },
          ),
      };
      entry = current;
      this.entries.set(url, current);
    } else if (this.retained.has(url)) {
      this.retained.delete(url);
      this.retained.set(url, entry);
    }
    entry.listeners++;
    const current = entry;
    let released = false;
    return {
      result: current.result,
      release: () => {
        if (released) return;
        released = true;
        current.listeners--;
        this.retire(url, current);
      },
      invalidate: () => {
        current.invalid = true;
        if (this.entries.get(url) === current) this.entries.delete(url);
        this.forget(url, current);
        this.retire(url, current);
      },
    };
  }

  private size(entry: Entry) {
    return entry.image ? entry.image.width * entry.image.height * 4 : 0;
  }

  private forget(url: string, entry: Entry) {
    if (this.retained.get(url) !== entry) return;
    this.retained.delete(url);
    this.retainedBytes -= this.size(entry);
  }

  private retain(url: string, entry: Entry) {
    const size = this.size(entry);
    if (size <= this.limits.bytes && this.limits.entries > 0) {
      this.retained.set(url, entry);
      this.retainedBytes += size;
    }
    while (
      this.retained.size > this.limits.entries ||
      this.retainedBytes > this.limits.bytes
    ) {
      const [key, oldest] = this.retained.entries().next().value!;
      this.forget(key, oldest);
      this.retire(key, oldest);
    }
  }

  private retire(url: string, entry: Entry) {
    // A request keeps running without a mounted row, as the source image
    // cache does. Live images also survive keep-alive LRU eviction.
    if (entry.listeners || !entry.image || this.retained.get(url) === entry)
      return;
    if (this.entries.get(url) === entry) this.entries.delete(url);
    if (entry.temporary) {
      const uri = entry.temporary;
      entry.temporary = undefined;
      void this.ports.removeTemporary(uri).catch(() => {});
    }
  }

  private async network(url: string): Promise<Uint8Array | undefined> {
    const attempts = this.ports.transportAttempts ?? 4;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const response = await this.ports.request(url);
        return response.status === 200 && response.bytes.length
          ? response.bytes
          : undefined;
      } catch {
        if (attempt < Math.min(3, attempts)) await this.ports.delay(100);
      }
    }
    return undefined;
  }

  private async decoded(uri: string): Promise<DecodedImage> {
    const size = await this.ports.decode(uri);
    if (
      !Number.isFinite(size.width) ||
      size.width <= 0 ||
      !Number.isFinite(size.height) ||
      size.height <= 0
    )
      throw new Error('Image unavailable');
    return { uri, ...size };
  }

  private async load(url: string, entry: Entry): Promise<DecodedImage> {
    try {
      let uri = await this.ports.find(url);
      if (!uri) {
        const bytes = await this.network(url);
        if (bytes) uri = await this.ports.write(url, bytes);
      }
      if (uri) return await this.decoded(uri);
    } catch {
      // Source independently attempts the network after a disk/codec error.
    }
    const bytes = await this.network(url);
    if (!bytes) throw new Error('Image unavailable');
    const uri = await this.ports.temporary(bytes);
    try {
      const image = await this.decoded(uri);
      entry.temporary = uri;
      return image;
    } catch {
      await this.ports.removeTemporary(uri).catch(() => {});
      throw new Error('Image unavailable');
    }
  }
}
