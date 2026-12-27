// Babylon battlefield bundle entry. The app dynamically imports the built
// bundle.js (see build note in docs/ENGINE_EVALUATION.md); game logic in
// src/ never touches engine types — it receives sim poses and renders them.
export { World3D, buildVehicle3D } from "./worldB.js";
