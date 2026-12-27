// Babylon.js proof-of-concept entry (bundled with esbuild; see docs/ENGINE_EVALUATION.md).
import { EngineFactory } from "@babylonjs/core/Engines/engineFactory";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera, FreeCamera } from "@babylonjs/core/Cameras/index";
import { Vector3, Color3, Color4, Matrix } from "@babylonjs/core/Maths/index";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader";
import "@babylonjs/loaders/glTF/glTFFileLoader";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";

const canvas = document.getElementById("renderCanvas");
const hud = document.getElementById("hud");
const keys = {};
let touchVec = { x: 0, y: 0 };
let mode = "third"; // third | first

function groundCanvasTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 1024;
  const x = c.getContext("2d");
  const tones = ["#6d7a52", "#7a8458", "#5f6d49", "#837653"];
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let fy = 0; fy < 6; fy++) for (let fx = 0; fx < 6; fx++) {
    x.fillStyle = tones[Math.floor(rnd() * tones.length)];
    x.fillRect((fx * 1024) / 6 - 4, (fy * 1024) / 6 - 4, 1024 / 6 + 8, 1024 / 6 + 8);
  }
  for (let i = 0; i < 8000; i++) { x.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,0.07)" : "rgba(255,255,240,0.05)"; x.fillRect(rnd() * 1024, rnd() * 1024, 2, 2); }
  // roads (matches the game's ROAD_SEGS, scaled to a 52.8 x 29.7 m field)
  const toU = (wx) => ((wx + 26.4) / 52.8) * 1024, toV = (wz) => ((wz + 14.85) / 29.7) * 1024;
  x.strokeStyle = "#8d8578"; x.lineCap = "round"; x.lineWidth = 13;
  for (const [x1, y1, x2, y2] of [[0, 470, 960, 470], [70, 0, 70, 540], [0, 240, 960, 260]]) {
    x.beginPath();
    x.moveTo(toU((x1 - 480) * 0.055), toV((y1 - 270) * 0.055));
    x.lineTo(toU((x2 - 480) * 0.055), toV((y2 - 270) * 0.055));
    x.stroke();
  }
  // mud patches (same seeded look as the Three.js layer)
  for (const [mx, my, rx, ry] of [[250, 300, 90, 55], [560, 180, 110, 60], [720, 380, 80, 50], [420, 430, 100, 55]]) {
    const cx = toU((mx - 480) * 0.055), cy = toV((my - 270) * 0.055);
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, rx * 0.055 * (1024 / 52.8));
    g.addColorStop(0, "rgba(52,40,28,0.96)"); g.addColorStop(1, "rgba(80,64,44,0)");
    x.fillStyle = g; x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.beginPath(); x.arc(0, 0, rx * 0.055 * (1024 / 52.8), 0, 7); x.fill(); x.restore();
  }
  return c;
}

async function init() {
  const engine = await EngineFactory.CreateAsync(canvas, {
    antialias: true, stencil: true, adaptToDeviceRatio: true, powerPreference: "high-performance",
  });
  const isWebGPU = engine.getClassName?.().includes("WebGPU") || String(engine.getVersion?.()).length > 0;
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.72, 0.8, 0.88, 1);

  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.75; hemi.groundColor = new Color3(0.35, 0.38, 0.3);
  const sun = new DirectionalLight("sun", new Vector3(-0.7, -1.4, -0.5), scene);
  sun.intensity = 2.0; sun.position = new Vector3(24, 38, 12);
  const shadows = new ShadowGenerator(2048, sun);
  shadows.setDarkness(0.35);
  shadows.useBlurExponentialShadowMap = true;

  // --- terrain with PBR material + canvas albedo/roughness ---
  const ground = MeshBuilder.CreateGround("ground", { width: 52.8, height: 29.7, subdivisions: 48 }, scene);
  const gc = groundCanvasTexture();
  const alb = new DynamicTexture("groundAlb", { width: 1024, height: 1024 }, scene, false);
  alb.getContext().drawImage(gc, 0, 0);
  alb.update();
  alb.uScale = alb.vScale = 1;
  const gmat = new PBRMaterial("groundPBR", scene);
  gmat.albedoTexture = alb; gmat.roughness = 0.95; gmat.metallic = 0;
  gmat.environmentIntensity = 0.5;
  ground.material = gmat; ground.receiveShadows = true;

  // --- buildings (facade-ish PBR boxes) ---
  const wallMat = new PBRMaterial("wall", scene);
  wallMat.albedoColor = new Color3(0.6, 0.56, 0.49); wallMat.roughness = 0.92;
  const roofMat = new PBRMaterial("roof", scene);
  roofMat.albedoColor = new Color3(0.3, 0.28, 0.25); roofMat.roughness = 1;
  const rng = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 14; i++) {
    const w = 2.4 + rng(i) * 2.2, d = 2.2 + rng(i + 40) * 2, h = 3 + rng(i + 80) * 4;
    const b = MeshBuilder.CreateBox("b" + i, { width: w, height: h, depth: d }, scene);
    b.position.set(-22 + rng(i + 9) * 44, h / 2, -12 + rng(i + 21) * 24);
    b.rotation.y = rng(i + 3) * 0.4;
    b.material = wallMat; b.receiveShadows = true; b150shadows(shadows, b);
    const roof = MeshBuilder.CreateBox("r" + i, { width: w * 1.05, height: 0.16, depth: d * 1.05 }, scene);
    roof.position.set(b.position.x, h + 0.08, b.position.z); roof.rotation.y = b.rotation.y;
    roof.material = roofMat;
  }
  function b150shadows(sg, m) { sg.addShadowCaster(m); }

  // --- basic vehicle: MBT-ish from primitives with PBR camo ---
  const tank = new TransformNode("tank", scene);
  const tankMat = new PBRMaterial("tankCamo", scene);
  tankMat.albedoColor = new Color3(0.36, 0.4, 0.28); tankMat.roughness = 0.72; tankMat.metallic = 0.25;
  const darkMat = new PBRMaterial("darkMetal", scene);
  darkMat.albedoColor = new Color3(0.16, 0.16, 0.17); darkMat.roughness = 0.45; darkMat.metallic = 0.8;
  const hull = MeshBuilder.CreateBox("hull", { width: 2.6, height: 0.95, depth: 5.4 }, scene);
  hull.position.y = 1.15; hull.material = tankMat; hull.parent = tank; shadows.addShadowCaster(hull);
  const turret = MeshBuilder.CreateBox("turret", { width: 1.9, height: 0.75, depth: 2.6 }, scene);
  turret.position.set(0, 2.0, 0.3); turret.material = tankMat; turret.parent = tank; shadows.addShadowCaster(turret);
  const barrel = MeshBuilder.CreateCylinder("barrel", { diameter: 0.14, height: 3.4 }, scene);
  barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 2.35, 2.9); barrel.material = darkMat; barrel.parent = tank;
  tank.position.set(-8, 0, -6); tank.rotation.y = 0.7;

  // --- THE SOLDIER: real GLB through Babylon's glTF loader ---
  const root = new TransformNode("soldierRoot", scene);
  let groups = {};
  let soldierReady = false;
  SceneLoader.ImportMeshAsync("", "../assets/models/", "Soldier.glb", scene).then((res) => {
    // normalize authored cm scale to ~1.78 m and ground the feet
    res.meshes.forEach((m) => { m.parent = root; if (m.material && m.material.isPBRMaterial) { m.material.environmentIntensity = 0.6; } });
    root.computeWorldMatrix(true);
    const min = new Vector3(1e9, 1e9, 1e9), max = new Vector3(-1e9, -1e9, -1e9);
    res.meshes.forEach((m) => {
      if (m.getHierarchyBoundingVectors) {
        const bb = m.getHierarchyBoundingVectors();
        min.minimizeInPlace(bb.min); max.maximizeInPlace(bb.max);
      }
    });
    const h = Math.max(0.01, max.y - min.y);
    const s = 1.78 / h;
    root.scaling.setAll(s);
    root.position.y = -min.y * s;
    baseY = root.position.y;
    res.meshes.forEach((m) => { m.receiveShadows = false; shadows.addShadowCaster(m); });
    for (const g of scene.animationGroups) groups[g.name.toLowerCase()] = g;
    soldierReady = true;
    hud.dataset.soldier = "loaded";
  }).catch((e) => { hud.dataset.soldier = "FAILED " + String(e).slice(0, 80); });

  // --- first-person view-model: simple weapon + gloved hands proxy ---
  const fpGroup = new TransformNode("fp", scene);
  const fpMat = new PBRMaterial("fpCamo", scene);
  fpMat.albedoColor = new Color3(0.36, 0.4, 0.33); fpMat.roughness = 0.9;
  const fpGun = MeshBuilder.CreateBox("fpGun", { width: 0.07, height: 0.11, depth: 0.62 }, scene);
  fpGun.material = darkMat; fpGun.parent = fpGroup;
  const fpHand = MeshBuilder.CreateBox("fpHand", { width: 0.09, height: 0.07, depth: 0.16 }, scene);
  fpHand.material = fpMat; fpHand.parent = fpGroup; fpHand.position.set(0.02, -0.09, 0.18);
  fpGroup.isEnabled = false;

  // --- cameras ---
  const arcCam = new ArcRotateCamera("arc", -Math.PI / 2, 1.1, 8, new Vector3(0, 1.4, 0), scene);
  arcCam.attachControl(canvas, true);
  arcCam.upperBetaLimit = 1.45; arcCam.lowerBetaLimit = 0.15;
  const fpCam = new FreeCamera("fpCam", new Vector3(0, 1.62, 0), scene);
  fpCam.attachControl(canvas, false);
  scene.activeCamera = arcCam;

  const soldierPos = new Vector3(0, 0, 0);
  let baseY = 0;
  let yaw = Math.PI, weights = { cur: null, curW: 1, next: null, nextW: 0 };
  const setAnim = (name) => {
    const g = groups[name]; if (!g || weights.cur === g) return;
    g.setWeightForAllAnimatables(0);
    g.start(true, 1.0);
    if (weights.cur) { /* fade handled below */ weights.next = g; weights.nextW = 0; }
    else { g.setWeightForAllAnimatables(1); weights.cur = g; weights.curW = 1; }
  };

  window.addEventListener("keydown", (e) => { keys[e.key.toLowerCase()] = true; if (e.key.toLowerCase() === "c") toggleMode(); });
  window.addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
  document.getElementById("btn-mode")?.addEventListener("click", toggleMode);
  function toggleMode() {
    mode = mode === "third" ? "first" : "third";
    fpGroup.isEnabled = mode === "first";
    scene.activeCamera = mode === "first" ? fpCam : arcCam;
    document.getElementById("btn-mode").textContent = mode === "first" ? "View: First-person (C)" : "View: Third-person (C)";
  }
  // touch joystick
  const joy = document.getElementById("joy"), nub = document.getElementById("joy-nub");
  let joyId = null;
  const joyMove = (e) => {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    touchVec = { x: dx, y: dy };
    nub.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  };
  joy.addEventListener("pointerdown", (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = () => { joyId = null; touchVec = { x: 0, y: 0 }; nub.style.transform = ""; };
  joy.addEventListener("pointerup", joyEnd); joy.addEventListener("pointercancel", joyEnd);

  let bobPh = 0;
  engine.runRenderLoop(() => {
    const dt = Math.min(0.05, engine.getDeltaTime() / 1000);
    // movement (camera-relative in third person; tank-relative yaw in first)
    const fwdIn = (keys["w"] ? 1 : 0) - (keys["s"] ? 1 : 0) - touchVec.y;
    const strIn = (keys["d"] ? 1 : 0) - (keys["a"] ? 1 : 0) + touchVec.x;
    const run = keys["shift"] ? 1.8 : 1;
    const speed = Math.hypot(fwdIn, strIn) > 0.05 ? 3.4 * run : 0;
    if (speed > 0) {
      const camYaw = arcCam.alpha;
      let mx = Math.sin(camYaw) * fwdIn + Math.cos(camYaw) * strIn;
      let mz = Math.cos(camYaw) * fwdIn - Math.sin(camYaw) * strIn;
      const ml = Math.hypot(mx, mz) || 1; mx = (mx / ml) * speed * dt; mz = (mz / ml) * speed * dt;
      soldierPos.x += mx; soldierPos.z += mz;
      soldierPos.x = Math.max(-25, Math.min(25, soldierPos.x));
      soldierPos.z = Math.max(-13, Math.min(13, soldierPos.z));
      const targetYaw = Math.atan2(mx, mz);
      root.rotation.y += ((((targetYaw - root.rotation.y) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8);
      bobPh += dt * speed * 2.2;
    }
    root.position.x = soldierPos.x; root.position.z = soldierPos.z;
    root.position.y = baseY + (speed > 0 ? Math.abs(Math.sin(bobPh)) * 0.03 : 0);
    // animations crossfade
    if (soldierReady) {
      setAnim(speed > 5 ? "run" : speed > 0.3 ? "walk" : "idle");
      if (weights.next) {
        weights.nextW = Math.min(1, weights.nextW + dt * 5);
        weights.next.setWeightForAllAnimatables(weights.nextW);
        if (weights.cur) weights.cur.setWeightForAllAnimatables(1 - weights.nextW);
        if (weights.nextW >= 1) { weights.cur?.stop(); weights.cur = weights.next; weights.next = null; }
      }
    }
    // tank slow patrol turn
    turret.rotation.y = Math.sin(engine.getTime() * 0.0002) * 0.7;
    // cameras
    if (mode === "third") {
      arcCam.target.set(soldierPos.x, 1.4, soldierPos.z);
    } else {
      fpCam.position.set(soldierPos.x, 1.62, soldierPos.z);
      fpCam.rotation.y = root.rotation.y + Math.PI; // Babylon camera looks down -Z; soldier faces +Z after yaw
      fpCam.rotation.x = 0;
      fpGroup.parent = fpCam;
      fpGroup.position.set(-0.14, -0.16, -0.45);
      fpGroup.rotation.set(0, Math.PI, 0);
    }
    scene.render();
    const fps = engine.getFps().toFixed(0);
    hud.textContent = `Babylon ${engine.getDescription?.() || ""} | ${fps} fps | draw calls ${engine.getDrawCalls()} | soldier: ${hud.dataset.soldier || "loading…"} | WASD + Shift run · C camera · drag orbit`;
  });
}
init().catch((e) => { hud.textContent = "Babylon failed to start: " + String(e).slice(0, 240); });
