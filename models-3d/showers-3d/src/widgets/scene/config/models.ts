/**
 * GLB фурнитуры из public/models/hardware, собираются скриптом pnpm models.
 * Ключ: код товара (handle_knob) или вид детали (handle.knob, hinge, rod.round).
 * Детали без файла собираются в коде.
 */
export const LOCAL_MODELS: Record<string, string> = {
  hinge: 'hinge.glb',
  'hinge.wall': 'A-301.glb',
  'handle.knob': 'handle-knob.glb',
  'handle.bracket': 'handle-bracket.glb',
  'handle.holder': 'handle-holder.glb',
  'handle.sliding': 'handle-sliding.glb',
  'rod.round': 'rod-round.glb',
  'rod.rect': 'rod-rect.glb',
  'rod.square': 'rod-square.glb',
};

/**
 * Посадка петли у стены, м: glass — кромка стекла от оси вращения, wall — плоскость стены от неё же.
 * Без записи петля садится как прежняя: стекло в 2 мм от оси, стена в 3 мм.
 */
export const HINGE_FIT: Record<string, { glass: number; wall: number }> = {
  'A-301.glb': { glass: 0.01, wall: 0.02 },
};
