// A minimal ZIP writer: stores files uncompressed (MP4s are already
// compressed, so deflating them gains nothing). No dependencies, no ZIP64, so
// it refuses anything over the classic limits rather than writing a broken
// file. Files are read one at a time to keep memory use down.

const LIMIT = 0xffffffff;
const MAX_FILES = 0xffff;

let table = null;
function crcTable() {
  if (table) return table;
  table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}

/** CRC-32 of bytes (a Uint8Array). */
export function crc32(bytes, start = 0xffffffff) {
  const t = crcTable();
  let c = start;
  for (let i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return c;
}
export const crcFinal = (c) => (c ^ 0xffffffff) >>> 0;

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

/** A safe name inside the zip: no folders, no control characters, not empty. */
export function zipEntryName(name) {
  const cleaned = String(name ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/^\.+/, "").trim();
  return cleaned || "file";
}

/**
 * @param {{ name: string, blob: Blob }[]} files
 * @param {{ now?: Date }} [opts]
 * @returns {Promise<Blob>} application/zip
 */
export async function createZip(files, { now = new Date() } = {}) {
  if (files.length === 0) throw new Error("There is nothing to put in the zip.");
  if (files.length > MAX_FILES) throw new Error("Too many files for a zip.");
  const enc = new TextEncoder();
  const { time, day } = dosDateTime(now);
  const parts = [];
  const central = [];
  let offset = 0;
  const seen = new Set();

  for (const f of files) {
    let name = zipEntryName(f.name);
    for (let n = 2; seen.has(name.toLowerCase()); n++) name = zipEntryName(f.name).replace(/(\.[^.]*)?$/, `-${n}$1`);
    seen.add(name.toLowerCase());
    const nameBytes = enc.encode(name);
    const size = f.blob.size;
    if (size > LIMIT || offset + size > LIMIT) throw new Error("Those files are too large for one zip. Download them one by one instead.");
    const data = new Uint8Array(await f.blob.arrayBuffer());
    const crc = crcFinal(crc32(data));

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, time, true);
    local.setUint16(12, day, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, nameBytes, data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, day, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, size, true);
    c.setUint32(24, size, true);
    c.setUint16(28, nameBytes.length, true);
    c.setUint32(42, offset, true); // local header offset
    central.push(c.buffer, nameBytes);

    offset += 30 + nameBytes.length + size;
  }

  const centralSize = central.reduce((n, p) => n + (p.byteLength ?? p.length), 0);
  if (offset + centralSize + 22 > LIMIT) throw new Error("Those files are too large for one zip. Download them one by one instead.");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}
