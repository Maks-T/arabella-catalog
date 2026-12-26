// Тянет за собой three.js: подключайте только из модулей, которые загружаются через import()
export { createPanes, disposeGeometry, extrudeProfile } from './lib/geometry';
export { loadPartScene } from './lib/load-model';
export { createStage, getStage, paintMetal, type Stage } from './lib/stage';
