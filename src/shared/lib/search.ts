/** Кириллица, похожая на латиницу: «А-301» и «A-301» должны находиться одинаково */
const LOOKALIKE: Record<string, string> = {
  а: 'a',
  в: 'b',
  с: 'c',
  н: 'h',
  м: 'm',
  х: 'x',
  о: 'o',
  р: 'p',
  е: 'e',
  т: 't',
  к: 'k',
};

export const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replaceAll(/[\s\-._]/g, '')
    .replaceAll(/[авснмхоретк]/g, (char) => LOOKALIKE[char]);

export const searchWords = (query: string) =>
  query.trim().split(/\s+/).filter(Boolean).map(normalize);
