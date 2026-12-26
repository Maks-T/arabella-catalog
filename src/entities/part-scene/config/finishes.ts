/** Металл на сцене по цвету фурнитуры */
export const METALS: Record<string, { color: string; roughness: number; metalness?: number }> = {
  chrome: { color: '#e4e4e4', roughness: 0.1 },
  chrome_matte: { color: '#b9bdc1', roughness: 0.42 },
  black: { color: '#1e1f21', roughness: 0.55 },
  bronze: { color: '#7a5636', roughness: 0.3 },
  gold: { color: '#d9b048', roughness: 0.16 },
  gold_matte: { color: '#bfa267', roughness: 0.42 },
  gunmetal_grey: { color: '#55585e', roughness: 0.3 },
  white: { color: '#f4f4f2', roughness: 0.6, metalness: 0 },
};
