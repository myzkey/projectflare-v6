/**
 * A ZIP archive of the given files, stored without compression (every unzip tool reads it). Names are UTF-8,
 * flagged as such, so Japanese file names survive.
 */
export function createZip(files: Array<{ name: string; data: Uint8Array }>, now = new Date()): Blob {
  const encoder = new TextEncoder();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;
    // Version 2.0, flag 0x0800 (UTF-8 names), method 0 (stored).
    const local = header(30 + name.length, (view) => {
      view.setUint32(0, 0x04034b50, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 0x0800, true);
      view.setUint16(8, 0, true);
      view.setUint16(10, time, true);
      view.setUint16(12, date, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, size, true);
      view.setUint32(22, size, true);
      view.setUint16(26, name.length, true);
      view.setUint16(28, 0, true);
    });
    local.set(name, 30);
    central.push(
      (() => {
        const entry = header(46 + name.length, (view) => {
          view.setUint32(0, 0x02014b50, true);
          view.setUint16(4, 20, true);
          view.setUint16(6, 20, true);
          view.setUint16(8, 0x0800, true);
          view.setUint16(10, 0, true);
          view.setUint16(12, time, true);
          view.setUint16(14, date, true);
          view.setUint32(16, crc, true);
          view.setUint32(20, size, true);
          view.setUint32(24, size, true);
          view.setUint16(28, name.length, true);
          view.setUint32(42, offset, true);
        });
        entry.set(name, 46);
        return entry;
      })(),
    );
    parts.push(local, file.data as Uint8Array<ArrayBuffer>);
    offset += local.length + size;
  }

  const centralSize = central.reduce((total, entry) => total + entry.length, 0);
  const end = header(22, (view) => {
    view.setUint32(0, 0x06054b50, true);
    view.setUint16(8, files.length, true);
    view.setUint16(10, files.length, true);
    view.setUint32(12, centralSize, true);
    view.setUint32(16, offset, true);
  });
  return new Blob([...parts, ...central, end] as BlobPart[], { type: "application/zip" });
}

function header(length: number, write: (view: DataView) => void) {
  const bytes = new Uint8Array(length);
  write(new DataView(bytes.buffer));
  return bytes;
}

let table: Uint32Array | null = null;

/** CRC-32 (the ZIP one: polynomial 0xEDB88320). */
export function crc32(data: Uint8Array) {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of data) crc = (table[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
