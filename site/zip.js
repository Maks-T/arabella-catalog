// Zip без сжатия: картинки и GLB уже сжаты
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (d) => { let c = ~0; for (const b of d) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
/** files: [[имя, Uint8Array]] */
export function makeZip(files) {
  const now = new Date(), enc = new TextEncoder(), local = [], central = [];
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let offset = 0;
  const head = (size, fields) => { const v = new DataView(new ArrayBuffer(size)); let p = 0; for (const [n, x] of fields) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return new Uint8Array(v.buffer); };
  for (const [name, data] of files) {
    const n = enc.encode(name), c = crc(data);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, c], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    local.push(head(30, [[4, 0x04034b50], ...common]), n, data);
    central.push(head(46, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const end = head(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0]]);
  const out = new Uint8Array(offset + size + 22);
  let p = 0;
  for (const part of [...local, ...central, end]) { out.set(part, p); p += part.length; }
  return out;
}
