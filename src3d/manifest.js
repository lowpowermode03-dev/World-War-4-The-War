// WORLD WAR 4: THE WAR — asset manifest (pure data, engine-neutral).
// Provenance is recorded, never assumed. See docs/LIMITATIONS_AND_PIPELINE.md.

export const ASSET_MANIFEST = {
  characters: {
    soldier: {
      id: "soldier",
      label: "Vanguard Soldier (three.js example asset)",
      url: "assets/models/Soldier.glb",
      sizeBytes: 2160468,
      rig: "mixamo-humanoid",
      animations: ["Idle", "Walk", "Run"],
      license: "three.js repository (MIT, see repo LICENSE); model originates from Mixamo sample content redistributed in the three.js repo — verify upstream Mixamo terms before any commercial production use.",
      source: "https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/Soldier.glb (verified download, glTF magic + JSON chunk inspected)",
    },
  },
  vehicles: {},
  weapons: {},
  textures: {},
  // Paths checked into this repo that a future art drop would fill.
  // e.g. textures: { fabricWoodland: { albedo: "assets/textures/woodland_albedo.png",
  //   normal: "assets/textures/woodland_normal.png", roughness: ".../woodland_roughness.png",
  //   license: "Poly Haven CC0 (manual download, see docs/LIMITATIONS_AND_PIPELINE.md)" } }
};

// Canonical joint names used across the game (procedural rig + retargeting).
export const CANONICAL_JOINTS = [
  "hips", "spine", "chest", "neck", "head",
  "shoulderL", "upperArmL", "forearmL", "handL",
  "shoulderR", "upperArmR", "forearmR", "handR",
  "thighL", "shinL", "footL", "thighR", "shinR", "footR",
];
// Authored-rig bone name → canonical joint (Mixamo convention shown).
export const BONE_ALIASES = {
  mixamo: {
    "mixamorig:Hips": "hips", "mixamorig:Spine": "spine", "mixamorig:Spine1": "spine",
    "mixamorig:Spine2": "chest", "mixamorig:Neck": "neck", "mixamorig:Head": "head",
    "mixamorig:LeftShoulder": "shoulderL", "mixamorig:LeftArm": "upperArmL",
    "mixamorig:LeftForeArm": "forearmL", "mixamorig:LeftHand": "handL",
    "mixamorig:RightShoulder": "shoulderR", "mixamorig:RightArm": "upperArmR",
    "mixamorig:RightForeArm": "forearmR", "mixamorig:RightHand": "handR",
    "mixamorig:LeftUpLeg": "thighL", "mixamorig:LeftLeg": "shinL", "mixamorig:LeftFoot": "footL",
    "mixamorig:RightUpLeg": "thighR", "mixamorig:RightLeg": "shinR", "mixamorig:RightFoot": "footR",
  },
};

