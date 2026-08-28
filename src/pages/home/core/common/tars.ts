const enum TarsType {
  Byte = 0,
  Short = 1,
  Int = 2,
  Long = 3,
  String1 = 6,
  String4 = 7,
  List = 9,
  StructBegin = 10,
  StructEnd = 11,
  Zero = 12,
  SimpleList = 13,
}

type Head = { tag: number; type: TarsType };

function utf8Encode(value: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i++) {
    let code = value.charCodeAt(i);
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      const next = value.charCodeAt(++i);
      code = 0x10000 + ((code & 0x3ff) << 10) + (next & 0x3ff);
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

function utf8Decode(bytes: Uint8Array): string {
  let encoded = '';
  for (const byte of bytes) encoded += `%${byte.toString(16).padStart(2, '0')}`;
  return decodeURIComponent(encoded);
}

export class TarsWriter {
  private bytes: number[] = [];

  private head(type: TarsType, tag: number) {
    if (tag < 15) {
      this.bytes.push((tag << 4) | type);
    } else if (tag < 256) {
      this.bytes.push(0xf0 | type, tag);
    } else {
      throw new Error(`TARS tag out of range: ${tag}`);
    }
  }

  private rawInt16(value: number) {
    this.bytes.push((value >>> 8) & 0xff, value & 0xff);
  }

  private rawInt32(value: number) {
    this.bytes.push(
      (value >>> 24) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 8) & 0xff,
      value & 0xff,
    );
  }

  writeInt(value: number, tag: number) {
    if (value === 0) {
      this.head(TarsType.Zero, tag);
    } else if (value >= -128 && value <= 127) {
      this.head(TarsType.Byte, tag);
      this.bytes.push(value & 0xff);
    } else if (value >= -32768 && value <= 32767) {
      this.head(TarsType.Short, tag);
      this.rawInt16(value);
    } else {
      this.head(TarsType.Int, tag);
      this.rawInt32(value);
    }
  }

  writeBoolean(value: boolean, tag: number) {
    this.writeInt(value ? 1 : 0, tag);
  }

  writeString(value: string, tag: number) {
    const data = utf8Encode(value);
    if (data.length <= 255) {
      this.head(TarsType.String1, tag);
      this.bytes.push(data.length);
    } else {
      this.head(TarsType.String4, tag);
      this.rawInt32(data.length);
    }
    this.bytes.push(...data);
  }

  writeBytes(value: Uint8Array, tag: number) {
    this.head(TarsType.SimpleList, tag);
    this.head(TarsType.Byte, 0);
    this.writeInt(value.length, 0);
    this.bytes.push(...value);
  }

  writeStruct(tag: number, callback: (writer: TarsWriter) => void) {
    this.head(TarsType.StructBegin, tag);
    callback(this);
    this.head(TarsType.StructEnd, 0);
  }

  toUint8Array() {
    return Uint8Array.from(this.bytes);
  }
}

export class TarsReader {
  private offset = 0;

  constructor(private readonly data: Uint8Array) {}

  private head(): Head {
    if (this.offset >= this.data.length) throw new Error('Unexpected end of TARS data');
    const value = this.data[this.offset++];
    let tag = value >>> 4;
    if (tag === 15) {
      if (this.offset >= this.data.length) throw new Error('Missing extended TARS tag');
      tag = this.data[this.offset++];
    }
    return { tag, type: value & 0x0f };
  }

  private intForType(type: TarsType): number {
    const view = new DataView(this.data.buffer, this.data.byteOffset, this.data.byteLength);
    if (type === TarsType.Zero) return 0;
    if (type === TarsType.Byte) return view.getInt8(this.offset++);
    if (type === TarsType.Short) {
      const value = view.getInt16(this.offset);
      this.offset += 2;
      return value;
    }
    if (type === TarsType.Int) {
      const value = view.getInt32(this.offset);
      this.offset += 4;
      return value;
    }
    if (type === TarsType.Long) {
      const value = Number(view.getBigInt64(this.offset));
      this.offset += 8;
      return value;
    }
    throw new Error(`TARS field is not an integer (type ${type})`);
  }

  private skip(type: TarsType) {
    if (type === TarsType.Zero) return;
    if (type === TarsType.Byte) this.offset += 1;
    else if (type === TarsType.Short) this.offset += 2;
    else if (type === TarsType.Int) this.offset += 4;
    else if (type === TarsType.Long) this.offset += 8;
    else if (type === TarsType.String1) this.offset += 1 + this.data[this.offset];
    else if (type === TarsType.String4) {
      const length = new DataView(this.data.buffer, this.data.byteOffset).getUint32(this.offset);
      this.offset += 4 + length;
    } else if (type === TarsType.SimpleList) {
      const element = this.head();
      if (element.type !== TarsType.Byte) throw new Error('Unsupported TARS simple-list type');
      const lengthHead = this.head();
      const length = this.intForType(lengthHead.type);
      this.offset += length;
    } else if (type === TarsType.List) {
      const lengthHead = this.head();
      const length = this.intForType(lengthHead.type);
      for (let i = 0; i < length; i++) this.skip(this.head().type);
    } else if (type === TarsType.StructBegin) {
      while (this.offset < this.data.length) {
        const nested = this.head();
        if (nested.type === TarsType.StructEnd) break;
        this.skip(nested.type);
      }
    } else if (type !== TarsType.StructEnd) {
      throw new Error(`Unsupported TARS type ${type}`);
    }
  }

  private find(tag: number): Head | undefined {
    while (this.offset < this.data.length) {
      const start = this.offset;
      const field = this.head();
      if (field.type === TarsType.StructEnd || field.tag > tag) {
        this.offset = start;
        return undefined;
      }
      if (field.tag === tag) return field;
      this.skip(field.type);
    }
    return undefined;
  }

  readInt(tag: number, fallback = 0) {
    const field = this.find(tag);
    return field ? this.intForType(field.type) : fallback;
  }

  readString(tag: number, fallback = '') {
    const field = this.find(tag);
    if (!field) return fallback;
    let length: number;
    if (field.type === TarsType.String1) length = this.data[this.offset++];
    else if (field.type === TarsType.String4) {
      length = new DataView(this.data.buffer, this.data.byteOffset).getUint32(this.offset);
      this.offset += 4;
    } else throw new Error(`TARS field ${tag} is not a string`);
    const result = utf8Decode(this.data.slice(this.offset, this.offset + length));
    this.offset += length;
    return result;
  }

  readBytes(tag: number) {
    const field = this.find(tag);
    if (!field) return new Uint8Array();
    if (field.type !== TarsType.SimpleList) throw new Error(`TARS field ${tag} is not bytes`);
    const element = this.head();
    if (element.type !== TarsType.Byte) throw new Error('Unsupported TARS byte-list type');
    const lengthHead = this.head();
    const length = this.intForType(lengthHead.type);
    const result = this.data.slice(this.offset, this.offset + length);
    this.offset += length;
    return result;
  }

  readStruct(tag: number) {
    const field = this.find(tag);
    if (!field) return undefined;
    if (field.type !== TarsType.StructBegin) throw new Error(`TARS field ${tag} is not a struct`);
    const start = this.offset;
    let depth = 1;
    while (this.offset < this.data.length && depth > 0) {
      const nested = this.head();
      if (nested.type === TarsType.StructBegin) depth++;
      else if (nested.type === TarsType.StructEnd) depth--;
      else this.skip(nested.type);
    }
    if (depth !== 0) throw new Error(`Unterminated TARS struct ${tag}`);
    return new TarsReader(this.data.slice(start, this.offset - 1));
  }
}
