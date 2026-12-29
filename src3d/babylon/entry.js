// Babylon battlefield bundle entry. The app dynamically imports the built
// bundle.js (see build note in docs/ENGINE_EVALUATION.md); game logic in
// src/ never touches engine types — it receives sim poses and renders them.
// EngineFactory uses pure engine classes. Register the runtime extensions needed
// by shadows, dynamic textures and WebGPU before constructing the scene.
import "@babylonjs/core/Engines/engine";
import "@babylonjs/core/Maths/math.vector";
export { World3D, buildVehicle3D } from "./worldB.js";
