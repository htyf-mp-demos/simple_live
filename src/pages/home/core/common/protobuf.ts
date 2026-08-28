export interface ProtobufField {
  number: number;
  wireType: number;
  value: bigint | Uint8Array;
}

export function encodeUtf8(value: string): Uint8Array {
  const encoded = encodeURIComponent(value);
  const bytes: number[] = [];
  for (let i = 0; i < encoded.length; i++) {
    if (encoded[i] === '%') {
      bytes.push(Number.parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(encoded.charCodeAt(i));
    }
  }
  return Uint8Array.from(bytes);
}

function decodeUtf8(value: Uint8Array): string {
  let encoded = '';
  for (const byte of value) encoded += `%${byte.toString(16).padStart(2, '0')}`;
  return decodeURIComponent(encoded);
}

function readVarint(data: Uint8Array, state: { offset: number }): bigint {
  let result = 0n;
  let shift = 0n;
  while (state.offset < data.length) {
    const byte = data[state.offset++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return result;
    shift += 7n;
    if (shift > 70n) throw new Error('Invalid protobuf varint');
  }
  throw new Error('Unexpected end of protobuf varint');
}

function writeVarint(value: bigint): number[] {
  const result: number[] = [];
  let remaining = value;
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining > 0n) byte |= 0x80;
    result.push(byte);
  } while (remaining > 0n);
  return result;
}

export function decodeFields(data: Uint8Array): ProtobufField[] {
  const fields: ProtobufField[] = [];
  const state = { offset: 0 };
  while (state.offset < data.length) {
    const key = readVarint(data, state);
    const number = Number(key >> 3n);
    const wireType = Number(key & 7n);
    if (wireType === 0) {
      fields.push({ number, wireType, value: readVarint(data, state) });
    } else if (wireType === 2) {
      const length = Number(readVarint(data, state));
      const end = state.offset + length;
      if (end > data.length) throw new Error('Invalid protobuf field length');
      fields.push({ number, wireType, value: data.slice(state.offset, end) });
      state.offset = end;
    } else if (wireType === 1) {
      state.offset += 8;
    } else if (wireType === 5) {
      state.offset += 4;
    } else {
      throw new Error(`Unsupported protobuf wire type ${wireType}`);
    }
  }
  return fields;
}

export function bytesField(fields: ProtobufField[], number: number) {
  return fields.find((field) => field.number === number && field.wireType === 2)
    ?.value as Uint8Array | undefined;
}

export function bytesFields(fields: ProtobufField[], number: number) {
  return fields
    .filter((field) => field.number === number && field.wireType === 2)
    .map((field) => field.value as Uint8Array);
}

export function stringField(fields: ProtobufField[], number: number) {
  const value = bytesField(fields, number);
  return value ? decodeUtf8(value) : '';
}

export function intField(fields: ProtobufField[], number: number) {
  const value = fields.find((field) => field.number === number && field.wireType === 0)
    ?.value;
  return typeof value === 'bigint' ? value : 0n;
}

export class ProtobufWriter {
  private data: number[] = [];

  writeInt(number: number, value: number | bigint) {
    if (BigInt(value) === 0n) return;
    this.data.push(...writeVarint(BigInt(number << 3)), ...writeVarint(BigInt(value)));
  }

  writeBytes(number: number, value: Uint8Array) {
    if (value.length === 0) return;
    this.data.push(
      ...writeVarint(BigInt((number << 3) | 2)),
      ...writeVarint(BigInt(value.length)),
      ...value,
    );
  }

  writeString(number: number, value: string) {
    this.writeBytes(number, encodeUtf8(value));
  }

  toUint8Array() {
    return Uint8Array.from(this.data);
  }
}
