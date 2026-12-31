// A zip archive's bytes, written and read with Node's zlib: the Figma plugin travels as one (Studio's
// download, `shadgentic plugin`). Deflated entries only, no zip64, no encryption: what this writes.

import { crc32, deflateRawSync, inflateRawSync } from "node:zlib"

/** A zip of `files` (forward-slash names, folders implied by the names). */
export function zip(files: readonly { name: string; data: Buffer }[]): Buffer {
  const local: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8")
    const packed = deflateRawSync(f.data)
    const sum = crc32(f.data)
    // Version 2.0, UTF-8 names (bit 11), deflate, DOS date 1980-01-01 00:00.
    const l = Buffer.alloc(30)
    l.writeUInt32LE(0x04034b50, 0)
    l.writeUInt16LE(20, 4)
    l.writeUInt16LE(0x0800, 6)
    l.writeUInt16LE(8, 8)
    l.writeUInt16LE(0x21, 12)
    l.writeUInt32LE(sum, 14)
    l.writeUInt32LE(packed.length, 18)
    l.writeUInt32LE(f.data.length, 22)
    l.writeUInt16LE(name.length, 26)
    local.push(l, name, packed)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt16LE(20, 4)
    c.writeUInt16LE(20, 6)
    c.writeUInt16LE(0x0800, 8)
    c.writeUInt16LE(8, 10)
    c.writeUInt16LE(0x21, 14)
    c.writeUInt32LE(sum, 16)
    c.writeUInt32LE(packed.length, 20)
    c.writeUInt32LE(f.data.length, 24)
    c.writeUInt16LE(name.length, 28)
    c.writeUInt32LE(offset, 42)
    central.push(c, name)
    offset += l.length + name.length + packed.length
  }
  const dir = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(dir.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, dir, end])
}

/** The files in a zip, by name. Throws on anything this doesn't read (a damaged or unexpected archive). */
export function unzip(buf: Buffer): Map<string, Buffer> {
  const at = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  if (at < 0 || at + 22 > buf.length) throw new Error("not a zip archive")
  const count = buf.readUInt16LE(at + 10)
  let p = buf.readUInt32LE(at + 16)
  const out = new Map<string, Buffer>()
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("damaged zip archive")
    const method = buf.readUInt16LE(p + 10)
    const sum = buf.readUInt32LE(p + 16)
    const size = buf.readUInt32LE(p + 20)
    const names = buf.readUInt16LE(p + 28)
    const extra = buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32)
    const name = buf.toString("utf8", p + 46, p + 46 + names)
    const l = buf.readUInt32LE(p + 42)
    if (buf.readUInt32LE(l) !== 0x04034b50) throw new Error("damaged zip archive")
    const start = l + 30 + buf.readUInt16LE(l + 26) + buf.readUInt16LE(l + 28)
    const raw = buf.subarray(start, start + size)
    const data = method === 8 ? inflateRawSync(raw) : method === 0 ? Buffer.from(raw) : undefined
    if (!data) throw new Error(`${name}: compressed in a way this can't read`)
    if (crc32(data) !== sum) throw new Error(`${name}: damaged`)
    if (!name.endsWith("/")) out.set(name, data)
    p += 46 + names + extra
  }
  return out
}
