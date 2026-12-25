// Контуры из векторных чертежей PDF: путь SVG -> точки в единицах чертежа
import { readFileSync } from 'node:fs';
export function contours(file, steps = 8, min = 2) {
  const t = readFileSync(file, 'utf8').replace(/<defs>[\s\S]*?<\/defs>/g, '');
  return [...t.matchAll(/<path ([^>]*?)\/>/g)].map((m) => {
    const d = m[1].match(/ d="([^"]*)"/)[1];
    const tr = m[1].match(/transform="matrix\(([^)]*)\)/);
    const M = tr ? tr[1].split(',').map(Number) : [1, 0, 0, 1, 0, 0];
    const at = (x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];
    const subs = [];
    let cur, p;
    for (const s of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      const v = (s[2].match(/-?[\d.]+/g) ?? []).map(Number);
      if (s[1] === 'M') subs.push((cur = [(p = [v[0], v[1]])]));
      if (s[1] === 'L') cur.push((p = [v[0], v[1]]));
      if (s[1] === 'C') {
        const a = p;
        for (let i = 1; i <= steps; i++) {
          const k = i / steps, q = 1 - k;
          cur.push([0, 1].map((j) => q ** 3 * a[j] + 3 * q * q * k * v[j] + 3 * q * k * k * v[2 + j] + k ** 3 * v[4 + j]));
        }
        p = [v[4], v[5]];
      }
    }
    return subs.filter((c) => c.length > min).map((c) => c.map((q) => at(...q)));
  });
}
