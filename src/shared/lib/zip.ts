export type ZipFile = [name: string, data: Uint8Array];
type Field = [bytes: 2 | 4, value: number];

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let n = index;
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? 0xed_b8_83_20 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function crc32(data: Uint8Array) {
  let crc = ~0;
  for (const byte of data) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}

function record(fields: Field[]) {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [bytes]) => sum + bytes, 0)));
  let offset = 0;
  for (const [bytes, value] of fields) {
    if (bytes === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
    offset += bytes;
  }
  return new Uint8Array(view.buffer);
}

const dosTime = (d: Date) => (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
const dosDate = (d: Date) =>
  ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();

function concat(parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Zip без сжатия: картинки и GLB уже сжаты */
export function makeZip(files: ZipFile[], now = new Date()) {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const [name, data] of files) {
    const nameBytes = encoder.encode(name);
    const common: Field[] = [
      [2, 20], // версия формата
      [2, 0x8_00], // имена в UTF-8
      [2, 0], // без сжатия
      [2, dosTime(now)],
      [2, dosDate(now)],
      [4, crc32(data)],
      [4, data.length],
      [4, data.length],
      [2, nameBytes.length],
      [2, 0],
    ];
    const header = record([[4, 0x04_03_4b_50], ...common]);
    local.push(header, nameBytes, data);
    central.push(
      record([[4, 0x02_01_4b_50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]),
      nameBytes
    );
    offset += header.length + nameBytes.length + data.length;
  }

  const end = record([
    [4, 0x06_05_4b_50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, central.reduce((sum, part) => sum + part.length, 0)],
    [4, offset],
    [2, 0],
  ]);
  return concat([...local, ...central, end]);
}
