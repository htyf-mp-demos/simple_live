// Keep this function self-contained: Douyu injects its source into an isolated eval.
export function standaloneMd5(input: unknown): string {
  const text = unescape(encodeURIComponent(String(input)));
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i));
  const bitLength = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 0; i < 8; i++) {
    bytes.push(Math.floor(bitLength / 2 ** (8 * i)) & 0xff);
  }

  const shifts = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5,
    9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
    16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10,
    15, 21,
  ];
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < bytes.length; offset += 64) {
    const words: number[] = [];
    for (let i = 0; i < 16; i++) {
      const pos = offset + i * 4;
      words[i] =
        bytes[pos] |
        (bytes[pos + 1] << 8) |
        (bytes[pos + 2] << 16) |
        (bytes[pos + 3] << 24);
    }
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const constant = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32);
      const sum = (a + f + constant + words[g]) | 0;
      const rotated = (sum << shifts[i]) | (sum >>> (32 - shifts[i]));
      a = d;
      d = c;
      c = b;
      b = (b + rotated) | 0;
    }
    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  let result = '';
  for (const word of [a0, b0, c0, d0]) {
    for (let i = 0; i < 4; i++) {
      result += ((word >>> (8 * i)) & 0xff).toString(16).padStart(2, '0');
    }
  }
  return result;
}

// Static source for htyf's isolated eval. Do not derive this with Function#toString:
// htyf functions are bytecode-backed and are intentionally not serializable.
export const standaloneMd5Source = String.raw`function(input) {
  var text = unescape(encodeURIComponent(String(input)));
  var bytes = [], i, offset;
  for (i = 0; i < text.length; i++) bytes.push(text.charCodeAt(i));
  var bitLength = bytes.length * 8;
  bytes.push(128);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (i = 0; i < 8; i++) bytes.push(Math.floor(bitLength / Math.pow(2, 8 * i)) & 255);
  var shifts = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  var a0 = 1732584193, b0 = 4023233417, c0 = 2562383102, d0 = 271733878;
  for (offset = 0; offset < bytes.length; offset += 64) {
    var words = [];
    for (i = 0; i < 16; i++) {
      var pos = offset + i * 4;
      words[i] = bytes[pos] | bytes[pos + 1] << 8 | bytes[pos + 2] << 16 | bytes[pos + 3] << 24;
    }
    var a = a0, b = b0, c = c0, d = d0;
    for (i = 0; i < 64; i++) {
      var f, g;
      if (i < 16) { f = b & c | ~b & d; g = i; }
      else if (i < 32) { f = d & b | ~d & c; g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = 7 * i % 16; }
      var constant = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
      var sum = a + f + constant + words[g] | 0;
      var rotated = sum << shifts[i] | sum >>> 32 - shifts[i];
      a = d; d = c; c = b; b = b + rotated | 0;
    }
    a0 = a0 + a | 0; b0 = b0 + b | 0; c0 = c0 + c | 0; d0 = d0 + d | 0;
  }
  var result = '';
  var state = [a0, b0, c0, d0];
  for (var w = 0; w < state.length; w++) {
    for (i = 0; i < 4; i++) result += ((state[w] >>> 8 * i) & 255).toString(16).padStart(2, '0');
  }
  return result;
}`;
