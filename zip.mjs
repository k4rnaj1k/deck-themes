// A small ZIP writer with fixed dates: the same files always give the same bytes, so the catalog's sha256 can be reproduced.
import { crc32, deflateRawSync } from "node:zlib";
export function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), body = deflateRawSync(data, { level: 9 }), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc32(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5a21, 12);
    h.writeUInt32LE(sum, 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); dir.push(c, n); at += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
