import {
  createCampaign, beginNextOperation, tickHour, refreshAssignments, applyTask,
  regionById, globalObjectives, formatClock, phaseName, servicesAvg, suppliesAvg,
  ROLES, TASK_TYPES, THEATERS, ROUTES, SECTOR_COUNTRIES, RANK_LADDER, rankFor, unlockedCosmetics, OP_NAME,
  initWorld, MAJORS, STANCES, SCENARIO_BEATS, postureName, globalPosture, involvedCount, countryById, applyDiplomacyAction, resolveIncident,
  ensureCareer, RANKS, SPECIALIZATIONS, MEDALS, promotionPreview, requestPromotion, applyTraining, setSpecialization, transferUnit,
  acceptAssignment, recordAction, commandAction, makeCommanderOrder, stepCommanderOrder, authorityFor, rankOf, checkRecovery, woundPlayer, refuseEvacuation, careerScore,
} from "./sim.js";
import { sampleMud, tractionAt, stepVehicle, stepPulse } from "./physics.js";
import { createTrackedVehicle, stepTrackedVehicle, createHelicopter, stepHelicopter, createAircraft, stepAircraft, createCombinedArmsWorld, stepCombinedArmsWorld, assessCombinedArmsReadiness } from "./combined-arms.js";
import { GpuParticles } from "./webgpu.js";
import { WEAPONS, WEAPON_BY_ID, VEHICLE_BY_ID } from "./equipment.js";
import { createNavigationGrid, openSquadPosition, stepSquadmate } from "./squad-navigation.js";
import { fieldSummary } from "./field-network.js";
import { advanceCampaignClock } from "./campaign-clock.js";
import { FieldAudio } from "./spatial-audio.js";
import { ensureFieldNetwork } from "./field-network.js";
import { readController } from "./controller.js";
import { captureTacticalSession, restoreTacticalSession } from "./tactical-save.js";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
// Public engine-independent combined-arms API for the Babylon renderer and future vehicle stations.
const combinedArmsWorld = createCombinedArmsWorld();
window.WW4CombinedArms = Object.freeze({
  world: combinedArmsWorld,
  createTrackedVehicle, stepTrackedVehicle,
  createHelicopter, stepHelicopter,
  createAircraft, stepAircraft,
  stepWorld: (dt) => stepCombinedArmsWorld(combinedArmsWorld, dt),
  readiness: () => assessCombinedArmsReadiness(combinedArmsWorld),
});

const fmtT = (t) => `Day ${Math.floor(t / 1440) + 1} ${String(Math.floor((t % 1440) / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const fmtPop = (p) => p >= 1000 ? `${Math.round(p / 1000)}k` : `${p}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SAVE_KEY = "ww4_save_v1", SET_KEY = "ww4_settings_v1";
const fieldAudio = new FieldAudio();

// ---------------- settings ----------------
let savedSettings = {};
try { savedSettings = JSON.parse(localStorage.getItem(SET_KEY) || "{}"); } catch (e) { savedSettings = {}; }
const settings = Object.assign(
  { text: "m", contrast: false, reduceMotion: false, shake: true, audio: false, subtitles: true, speed: 1, chSquad: true, chRegion: true, chCommand: true, assetMode: "procedural", default3d: true, quality: "balanced" },
  savedSettings,
);
function saveSettings() { localStorage.setItem(SET_KEY, JSON.stringify(settings)); }
function applySettings() {
  document.body.classList.toggle("hc", settings.contrast);
  document.body.classList.toggle("reduce-motion", settings.reduceMotion);
  document.body.classList.remove("text-s", "text-l");
  if (settings.text === "s") document.body.classList.add("text-s");
  if (settings.text === "l") document.body.classList.add("text-l");
  $("#set-text").value = settings.text;
  const _as = $("#set-assets"); if (_as) _as.value = settings.assetMode || "procedural";
  const _d3 = $("#set-3d"); if (_d3) _d3.checked = settings.default3d !== false;
  const quality = $("#set-quality"); if (quality) quality.value = settings.quality;
  $("#set-contrast").checked = settings.contrast;
  $("#set-motion").checked = settings.reduceMotion;
  $("#set-shake").checked = settings.shake;
  $("#set-audio").checked = settings.audio;
  $("#set-subtitles").checked = settings.subtitles;
  $("#ch-squad").checked = settings.chSquad;
  $("#ch-region").checked = settings.chRegion;
  $("#ch-command").checked = settings.chCommand;
  $$(".speed-btn").forEach((b) => b.classList.toggle("active", +b.dataset.speed === settings.speed));
}

// ---------------- campaign load / persistence / away catch-up ----------------
let state = null;
let freshInstall = false;
let awayEvents = [], awayHours = 0;
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    state = JSON.parse(raw); initWorld(state);
    const catchup = advanceCampaignClock(state, Date.now(), settings.speed, tickHour);
    awayHours = catchup.hours;
    awayEvents = catchup.events.slice(-12);
    state.player.stats.sessions = (state.player.stats.sessions || 1) + 1;
  }
} catch (e) { state = null; }
if (!state || state.version !== 1 || !Array.isArray(state.regions)) { state = createCampaign(); freshInstall = true; }
if (state && !state.world) initWorld(state);
ensureFieldNetwork(state, ROUTES);
if (state) { ensureCareer(state); checkRecovery(state); }
state.lastSeenAt = Date.now();

let pendingClockEvents = [], pendingConclusion = false;
function syncClock() {
  const previous = state.outcome;
  const result = advanceCampaignClock(state, Date.now(), settings.speed, tickHour);
  if (result.hours) pendingClockEvents.push(...result.events);
  if (!previous && state.outcome) pendingConclusion = true;
  return result.hours;
}
function save() {
  syncClock();
  state.tacticalSession = captureTacticalSession(tac, squadMode);
  state.updatedAt = Date.now(); state.lastSeenAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); $("#foot-save").firstChild.textContent = `Saved locally · `; } catch (e) { /* storage full/blocked: keep playing */ }
}
window.addEventListener("beforeunload", save);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save(); });

let selectedRegionId = state.player.lastRegionId || state.assignments[0]?.regionId || "vess";
let selectedCountryId = "bangladesh";
let shownIncidentId = 0;
const radioLog = [];
let audioCtx = null;
function tone(f = 660, d = 0.09) {
  if (!settings.audio) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = f; o.type = "sine";
    g.gain.setValueAtTime(0.06, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + d);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + d);
  } catch (e) { /* audio is optional */ }
}
function radio(channel, text) {
  if (channel === "squad" && !settings.chSquad) return;
  if (channel === "region" && !settings.chRegion) return;
  if (channel === "command" && !settings.chCommand) return;
  radioLog.unshift({ t: state.simMinutes, channel, text });
  if (radioLog.length > 40) radioLog.length = 40;
  renderRadio();
  const sub = $("#radio-sub");
  if (sub) {
    sub.textContent = text;
    sub.classList.toggle("hidden", !settings.subtitles);
    clearTimeout(sub._hideT);
    sub._hideT = setTimeout(() => sub.classList.add("hidden"), 6500);
  }
  if (settings.audio) tone(channel === "command" ? 520 : 740, 0.05);
}
function renderRadio() {
  const log = $("#radio-log"); if (!log) return;
  log.style.display = settings.subtitles ? "" : "none";
  log.innerHTML = radioLog.length
    ? radioLog.map((r) => `<li><span class="r-time">${fmtT(r.t)} · ${esc(r.channel)}</span>${esc(r.text)}</li>`).join("")
    : `<li class="hint">No traffic yet. Deploy and the net comes alive.</li>`;
}

// ---------------- views ----------------
let currentView = "ops";
function showView(v) {
  if (v !== "tactical") $("#world3d")?.classList.add("hidden");
  else if (mode3d !== "2d") $("#world3d")?.classList.remove("hidden");
  if (tac?.finished && v !== "tactical") tac = null;
  currentView = v;
  $$(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === v));
  $$("[data-panel]").forEach((p) => p.classList.toggle("active", p.dataset.panel === v));
  syncPlayClass();
}
// Game-first fullscreen: tactical + any 3D mode hides all text chrome.
function syncPlayClass() {
  document.body.classList.toggle("in-tactical", currentView === "tactical");
  document.body.classList.toggle("playing3d", currentView === "tactical" && mode3d !== "2d");
}
$$(".tab").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
$$("[data-goto]").forEach((b) => b.addEventListener("click", () => showView(b.dataset.goto)));

// ---------------- modal ----------------
function showModal(title, html, actionLabel = null, onAction = null) {
  $("#modal-title").textContent = title;
  $("#modal-body").innerHTML = html;
  const act = $("#modal-action");
  act.classList.toggle("hidden", !actionLabel);
  act.textContent = actionLabel || "";
  act.onclick = () => { hideModal(); onAction && onAction(); };
  $("#modal-backdrop").classList.remove("hidden");
  $("#modal-close").focus();
}
function hideModal() { $("#modal-backdrop").classList.add("hidden"); }
$("#modal-close").addEventListener("click", hideModal);
$("#modal-backdrop").addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") hideModal(); });

function briefingHTML() {
  const rs = state.regions;
  const held = rs.filter((r) => r.control >= 60).length;
  const worst = [...rs].sort((a, b) => servicesAvg(a) - servicesAvg(b))[0];
  return `<p><b>${esc(state.player.callsign)}</b> — you are one participant in a seven-day fictional war. The world
    continues on the local campaign clock whether you are online or not. Weather moves and supplies are spent.</p>
    <p><b>Opening scenario (fully fictional):</b> on Day 1 an Indian invasion of Bangladesh opens the campaign. Dhaka appeals urgently to China for military, economic and diplomatic support; India deepens intelligence, technology and diplomatic backing with Israel; Iran enters and builds its own partnerships. Every other country then chooses — join a bloc, mediate, sanction, evacuate, or stay neutral — and can change its mind. Nuclear-armed states are simulated only at the strategic-deterrence level: watch alert postures, resolve near-launch incidents fast, and pull the crisis down. Leadership names are fictional stand-ins.</p>
    <ul>
      <li><b>Global Crisis tab:</b> 197 represented countries, major-faction cards, alert posture, the incident panel and country-by-country diplomacy (mediate / aid / statement).</li>
      <li><b>This sitting:</b> pick an assignment → deploy to the tactical view → move with WASD, work each marked point with your squad beside you.</li>
      <li><b>Roles:</b> Transport, Engineering, Medical, Comms, Recon, Frontline or Command — every role matters, every role can do every task.</li>
      <li><b>Now:</b> ${held} of ${rs.length} regions firmly held · weakest services in <b>${esc(worst.name)}</b> (${Math.round(servicesAvg(worst))}/100) · ${esc(phaseName(state))}.</li>
      <li><b>Leaving is safe:</b> close the tab. Come back and the Chronicle will tell you what changed while you were away.</li>
    </ul>
    <p class="hint">At 1×, one campaign hour takes one real hour. Faster clock settings are available. Away progress is capped at 720 simulation hours per return. Your world is saved on this device.</p>`;
}

// ---------------- rendering ----------------
function barHTML(v, label) {
  const cls = v < 35 ? "low" : v < 55 ? "mid" : "";
  return `<span class="sr"><span>${esc(label)}</span><span><span class="bar ${cls}"><i style="width:${Math.round(clamp(v))}%"></i></span> ${Math.round(v)}</span></span>`;
}
function controlLabel(r) { return r.control >= 60 ? "Friendly held ●" : r.control < 35 ? "Opposing held ■" : "Contested ◆"; }

function renderHeader() {
  $("#clock").textContent = `${formatClock(state)} · ${state.outcome ? "Recovery" : ""}`;
  $("#phase").textContent = phaseName(state);
  const role = ROLES[state.player.role];
  $("#chip-text").textContent = `${state.player.callsign} · ${role ? role.name : state.player.role}${state.player.status && state.player.status !== "active" ? " · " + state.player.status.toUpperCase() : ""}`;
  $("#chip-dot").style.background = state.player.cosmetics.accent || "#d7a441";
  $("#tab-region").textContent = regionById(state, selectedRegionId)?.name || "—";
  $("#objectives").innerHTML = globalObjectives(state).map((o) => `
    <li><span class="obj-title">${esc(o.title)}</span> <span class="pill">${o.current} / ${o.target}</span>
    <div class="hint">${esc(o.desc)}</div>
    <span class="bar ${o.current >= o.target ? "" : "mid"}" style="width:100%"><i style="width:${Math.min(100, (o.current / o.target) * 100)}%"></i></span></li>`).join("");
  $("#btn-newop").classList.toggle("hidden", !state.outcome);
  if (state.world) {
    const gp = globalPosture(state);
    $("#tab-crisis").textContent = `Crisis ${Math.round(state.world.crisis)}`;
    $("#crisis-strip").innerHTML = `<b>Global crisis level ${Math.round(state.world.crisis)}/100</b> · alert posture: <b>${esc(postureName(gp))}</b> · ${involvedCount(state)} countries deeply involved · market panic ${Math.round(state.world.marketPanic)} · humanitarian need ${Math.round(state.world.humanitarian)}`;
  }
  $("#away-note").textContent = awayHours ? `While you were away: the world advanced ${awayHours} sim-hour(s). See the briefing summary below.` : "";
}

function characterLines() {
  const rs = state.regions;
  const avgMorale = Math.round(rs.reduce((a, r) => a + r.morale, 0) / rs.length);
  const worst = [...rs].sort((a, b) => a.stability - b.stability)[0];
  const lines = {
    "Sgt. Mara Venn": avgMorale >= 55
      ? "Morale is holding. That is not luck — people are seeing repairs finished and promises kept. Keep it that way."
      : "Morale is thin out there. It recovers when work finishes and word gets around. Finish things.",
    "Tomas Rehl": worst.infra.power < 45
      ? `${worst.name} needs power before anything else stacks on it. I can do the rest once the lights are honest.`
      : "Once the power's steady, water and comms stop arguing with each other. Sequence matters.",
    "Dr. Ines Kova": "Rest is a supply. Treat it like one — rotate out, eat properly, then go back and be useful longer.",
    "Cpl. Jax Oduya": (state.player.stats.recon || 0) > 0
      ? "Your surveys are making the map honest. Half this war is just finding out what's actually true."
      : "Half this war is finding out what's actually true. Recon turns rumour into reports the whole line can use.",
  };
  const phase = state.tickCount % 2;
  return state.squad.map((s) => {
    let line = lines[s.name] || s.note;
    if (phase === 1 && s.name === "Dr. Ines Kova") line = "Quiet shift, good shift. Quiet is what recovery sounds like from inside a clinic.";
    if (phase === 1 && s.name === "Tomas Rehl") line = "A repaired street is a sentence people can read. They notice. They always notice.";
    return `<div class="character"><b>${esc(s.name)} — ${esc(ROLES[s.role]?.name || s.role)}</b>${esc(line)}</div>`;
  }).join("");
}


function renderCommand() {
  ensureCareer(state); checkRecovery(state);
  const c = state.player.career, auth = authorityFor(state);
  const prev = promotionPreview(state);
  const recovering = state.player.status !== "active";
  const hrs = recovering ? Math.max(0, Math.round((c.recoveringUntil - state.simMinutes) / 60)) : 0;
  const youAreCommander = auth.canCommandFront;
  $("#command-info").innerHTML = `
    ${recovering ? `<p style="color:var(--amber)"><b>Status: ${state.player.status.toUpperCase()}</b> — return to duty in ~${hrs} sim-hour(s). The duty staff (AI command) covers your desk meanwhile.</p>` : ""}
    <div class="stat-rows">
      <span class="sr"><span>Your rank</span><b>${esc(auth.rank)} — ${esc(auth.label)}</b></span>
      <span class="sr"><span>Unit</span><b>${esc(c.unit)}</b></span>
      <span class="sr"><span>Primary specialization</span><b>${esc(SPECIALIZATIONS.find((x) => x.id === c.specialization)?.name || c.specialization)}</b></span>
      <span class="sr"><span>Next promotion</span><span>${prev.next ? `${esc(prev.next)} — ${prev.eligible ? "eligible: request a board" : prev.missing.length + " requirement(s) open"}` : "Maximum rank"}</span></span>
      <span class="sr"><span>Commander above you</span><span>${youAreCommander ? "You (general staff)" : "Sgt. Mara Venn — Lantern Task Force (AI-covered when she logs off)"}</span></span>
      <span class="sr"><span>Health</span><b>${Math.round(state.player.health)}%</b></span>
    </div>`;
  const top = state.assignments[0];
  const obj = globalObjectives(state).find((o) => o.current < o.target);
  $("#orders-list").innerHTML = `
    ${top ? `<li><b>Order:</b> ${esc(top.title)} <span class="hint">— issued by Sgt. Venn, ${fmtT(state.simMinutes)} · urgency ${top.urgency}. How you carry it out is your call.</span></li>` : ""}
    ${obj ? `<li><b>Operation objective:</b> ${esc(obj.title)} (${obj.current}/${obj.target}) <span class="hint">— theatre staff, standing order</span></li>` : ""}`;
  const setBtn = (id, enabled, title) => { const b = $(id); if (b) { b.disabled = !enabled; b.title = title || ""; } };
  setBtn("#btn-priority", auth.canCommandPlatoon, "Requires commissioned officer (Second Lieutenant+) — affect the selected map region");
  setBtn("#btn-summit", auth.canCommandFront, "Requires general officer rank");
  setBtn("#btn-isr", c.qualifications.includes("communications") || c.qualifications.includes("recon") || auth.canCommandPlatoon, "Requires Communications or Recon qualification");
  setBtn("#btn-lift", c.qualifications.includes("logistics") || auth.canCommandPlatoon, "Requires Logistics qualification");
}

function renderOps() {
  const list = $("#assignment-list");
  list.innerHTML = state.assignments.slice(0, 6).map((a, i) => {
    const r = regionById(state, a.regionId);
    const match = a.preferredRoles.includes(state.player.role);
    return `<div class="assignment ${i === 0 ? "recommended" : ""}">
      <div class="a-top"><span class="a-title">${esc(a.title)}</span><span class="urgency ${a.urgency >= 72 ? "hot" : ""}">Urgency ${a.urgency}${i === 0 ? " · recommended" : ""}</span></div>
      <div class="hint">${esc(a.desc)} ${match ? "<b>Your role is a strong match.</b>" : ""}</div>
      <div>${a.preferredRoles.map((x) => `<span class="tag">${esc(ROLES[x]?.icon || "")} ${esc(ROLES[x]?.name || x)}</span>`).join("")}
      <span class="tag">${esc(r?.weather || "")} · control ${Math.round(r?.control ?? 0)}</span></div>
      <button class="btn small primary" data-deploy="${esc(a.id)}">Deploy</button>
    </div>`;
  }).join("") || `<p class="hint">No assignments right now — the world is briefly quiet. It will not stay that way.</p>`;
  $$("[data-deploy]", list).forEach((b) => b.addEventListener("click", () => deployAssignment(b.dataset.deploy)));

  $("#character-lines").innerHTML = characterLines();
  $("#squad-list").innerHTML = state.squad.map((s) => `
    <li><b>${esc(s.name)}</b> · ${esc(ROLES[s.role]?.name || s.role)} — cohesion ${Math.round(s.cohesion)}<br><span class="hint">${esc(s.note)} Status: ${esc(s.status)}</span></li>`).join("");
  $("#wire").innerHTML = state.chronicle.slice(0, 6).map((c) => `
    <li>${esc(c.text)}<br><span class="w-meta">${fmtT(c.t)} · ${esc(c.kind)} · confidence ${c.confidence}%</span></li>`).join("");

  // role picker
  const rp = $("#role-picker");
  rp.innerHTML = Object.entries(ROLES).map(([k, v]) => `<button class="role-btn ${state.player.role === k ? "active" : ""}" data-role="${k}" title="${esc(v.desc)}">${v.icon} ${esc(v.name)}</button>`).join("");
  $$("[data-role]", rp).forEach((b) => b.addEventListener("click", () => {
    state.player.role = b.dataset.role;
    refreshAssignments(state, true); save(); renderAll();
    radio("squad", `${state.player.callsign} takes responsibility for ${ROLES[b.dataset.role].name} work.`);
  }));
  const rd = rp.parentElement.querySelector(".role-desc");
  if (rd) rd.remove();
  const p = document.createElement("p"); p.className = "role-desc";
  p.textContent = ROLES[state.player.role]?.desc || "";
  rp.after(p);
}

function shapeFor(r) {
  if (r.control >= 60) return { fill: "#7fb069", glyph: "●", pts: null };
  if (r.control < 35) return { fill: "#e07a5f", glyph: "■", pts: null };
  return { fill: "#d7a441", glyph: "◆", pts: null };
}
function nodeSVG(r) {
  const s = shapeFor(r);
  const sel = r.id === selectedRegionId;
  let shape;
  if (s.glyph === "●") shape = `<circle cx="0" cy="0" r="2.3" fill="${s.fill}" stroke="#0b0f16" stroke-width="0.5"/>`;
  else if (s.glyph === "■") shape = `<rect x="-2.1" y="-2.1" width="4.2" height="4.2" rx="0.6" fill="${s.fill}" stroke="#0b0f16" stroke-width="0.5"/>`;
  else shape = `<rect x="-1.9" y="-1.9" width="3.8" height="3.8" rx="0.5" fill="${s.fill}" stroke="#0b0f16" stroke-width="0.5" transform="rotate(45)"/>`;
  const labelDy = r.y > 52 ? -4.2 : 4.6;
  return `<g class="node ${sel ? "selected" : ""}" tabindex="0" role="button" data-region="${r.id}"
    aria-label="${esc(r.name)}, ${esc(controlLabel(r))}, control ${Math.round(r.control)} percent. Activate to inspect.">
    <circle class="halo" cx="0" cy="0" r="3.6" fill="#fff" opacity="0.12"/>
    <g transform="translate(${r.x},${r.y})">${shape}
      <text x="0" y="${labelDy}" text-anchor="middle">${esc(r.name)}</text>
      <text class="sub" x="0" y="${labelDy + (labelDy < 0 ? -2.6 : 2.8)}" text-anchor="middle">${s.glyph} ${Math.round(r.control)} · ${esc(r.weather)}</text>
    </g></g>`;
}
function renderMap() {
  const wrap = $("#map-wrap");
  const routes = ROUTES.map(([a, b, kind]) => {
    const ra = regionById(state, a), rb = regionById(state, b);
    const degraded = Math.min(ra.infra.roads, rb.infra.roads) < 45 || Math.min(ra.control, rb.control) < 35;
    return `<line x1="${ra.x}" y1="${ra.y}" x2="${rb.x}" y2="${rb.y}" stroke="${degraded ? "#e07a5f" : "#5bc0de"}" stroke-width="0.45" stroke-dasharray="${degraded ? "1.4 1.2" : kind === "sea" ? "0.2 1.6" : "3 1.4"}" stroke-linecap="round" opacity="0.85"/>`;
  }).join("");
  const land = `
    <path d="M2,7 L30,2 L44,10 L42,26 L30,36 L10,34 L2,20 Z" fill="#1d2837" stroke="#33465f" stroke-width="0.5"/>
    <path d="M34,22 L62,18 L74,30 L72,58 L48,68 L32,48 L30,28 Z" fill="#1d2837" stroke="#33465f" stroke-width="0.5"/>
    <path d="M26,54 L52,52 L70,68 L62,85 L32,85 L22,64 Z" fill="#1d2837" stroke="#33465f" stroke-width="0.5"/>
    <ellipse cx="75" cy="30" rx="11" ry="6.5" fill="#1d2837" stroke="#33465f" stroke-width="0.5"/>
    <ellipse cx="89" cy="45" rx="8" ry="5" fill="#1d2837" stroke="#33465f" stroke-width="0.5"/>
    <text x="14" y="8" fill="#6b788e" font-size="2.6" font-weight="700" letter-spacing="0.4">NORTHMARK</text>
    <text x="26" y="83" fill="#6b788e" font-size="2.6" font-weight="700" letter-spacing="0.4">SOLMERE</text>
    <text x="68" y="24" fill="#6b788e" font-size="2.6" font-weight="700" letter-spacing="0.4">KESTREL ISLES</text>
    <text x="46" y="16" fill="#6b788e" font-size="2.6" font-weight="700" letter-spacing="0.4">HIGHPASS</text>`;
  wrap.innerHTML = `<svg viewBox="0 0 100 90" role="group" aria-label="Operational map of the fictional world. Twelve regions.">${land}${routes}${state.regions.map(nodeSVG).join("")}</svg>`;
  $$(".node", wrap).forEach((n) => {
    n.addEventListener("click", () => selectRegion(n.dataset.region));
    n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectRegion(n.dataset.region); } });
  });
}

function selectRegion(id) {
  selectedRegionId = id;
  state.player.lastRegionId = id;
  renderMap(); renderInspector(); renderHeader();
}
function renderInspector() {
  const r = regionById(state, selectedRegionId); if (!r) return;
  const th = THEATERS[r.theater];
  const warns = [];
  for (const [k, v] of Object.entries(r.supplies)) if (v < 35) warns.push(`${k} ${Math.round(v)}`);
  for (const [k, v] of Object.entries(r.infra)) if (v < 40) warns.push(`${k} ${Math.round(v)}`);
  const here = state.assignments.filter((a) => a.regionId === r.id);
  const field = fieldSummary(state, r.id);
  $("#inspector").innerHTML = `
    <p class="kicker">${esc(th.name)} · ${esc(r.type)}</p>
    <h2>${esc(r.name)}</h2>
    <p class="hint">${esc(r.blurb)}</p>
    <div class="meter"><div class="m-label"><span>Control — ${esc(controlLabel(r))}</span><span>${Math.round(r.control)}/100</span></div>
      <div class="control-meter" role="img" aria-label="Control ${Math.round(r.control)} of 100, ${esc(controlLabel(r))}"><i style="left:${r.control}%"></i></div>
      <div class="m-label"><span>■ opposing</span><span>◆ contested</span><span>friendly ●</span></div></div>
    <div class="stat-rows">
      <span class="sr"><span>Weather now</span><b>${esc(r.weather)} · ${Math.round(r.temp)}°C · wind ${r.wind}</b></span>
      <span class="sr"><span>Forecast</span><span>${esc(r.forecast)} (confidence ${Math.round(r.forecastConfidence)}%)</span></span>
      <span class="sr"><span>Last verified report</span><span>${r.reportAgeH} sim-hour(s) ago</span></span>
      <span class="sr"><span>Population</span><span>${fmtPop(r.pop)} · ${Math.round(r.displaced)}% displaced</span></span>
      <span class="sr"><span>Stability / morale</span><span>${Math.round(r.stability)} / ${Math.round(r.morale)}</span></span>
    </div>
    <h3>Services</h3><div class="stat-rows">${Object.entries(r.infra).map(([k, v]) => barHTML(v, k)).join("")}</div>
    <h3>Supplies</h3><div class="stat-rows">${Object.entries(r.supplies).map(([k, v]) => barHTML(v, k)).join("")}</div>
    ${field ? `<h3>Regional operation</h3><p class="hint">${esc(field.kind)} · ${Math.round(field.progress)}% complete · ${field.ageHours}h elapsed · route reliability ${Math.round(field.reliability)}%${field.interruptedHours ? ` · interrupted ${field.interruptedHours}h` : ""}</p>` : ""}
    ${warns.length ? `<p style="margin-top:.6rem">${warns.map((w) => `<span class="tag warn">⚠ ${esc(w)}</span>`).join("")}</p>` : ""}
    <h3>Work available here</h3>
    ${here.length ? here.map((a) => `<div class="assignment"><span class="a-title">${esc(a.title)}</span><div class="hint">${esc(a.desc)}</div>
      <button class="btn small primary" data-deploy="${esc(a.id)}">Deploy — ${esc(TASK_TYPES[a.type]?.verb || "work")}</button></div>`).join("")
      : `<p class="hint">No urgent task queued here right now. The picture will change as supplies and weather move — check back after a few sim-hours.</p>`}
    <button class="btn small" id="btn-deploy-region" ${here.length ? "disabled" : ""}>${here.length ? "Pick an assignment above" : "No assignment — survey instead"}</button>
    <p class="hint" style="margin-top:.5rem">Travel is abstracted at this layer (theater distances still shape routes and weather). Locally, you arrive with your squad at the region's working ground.</p>`;
  $$("[data-deploy]", $("#inspector")).forEach((b) => b.addEventListener("click", () => deployAssignment(b.dataset.deploy)));
  const bd = $("#btn-deploy-region");
  if (bd && !here.length) bd.addEventListener("click", () => {
    let syn = { id: `${r.id}-recon-${state.tickCount}`, regionId: r.id, type: "recon", field: "comms", urgency: 50, title: `Survey & verify reports — ${r.name}`, desc: `Verify ${r.name}'s picture on the ground.`, preferredRoles: ["recon", "comms"], points: 3 };
    state.assignments.unshift(syn); deployAssignment(syn.id);
  });
}


// ---------------- global crisis layer ----------------
const WORLD_ANCHORS = {
  "Africa": [255, 205, 210, 140], "Asia": [665, 125, 280, 140], "Europe": [465, 78, 180, 85],
  "North America": [120, 100, 190, 110], "South America": [225, 325, 120, 140], "Oceania": [820, 325, 160, 95],
};
function hashCode(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function countryPos(c) {
  const [cx, cy, w, h] = WORLD_ANCHORS[c.continent] || [480, 210, 700, 300];
  const x1 = (hashCode(c.id) % 1000) / 1000, y1 = (hashCode(c.id + "y") % 1000) / 1000;
  return [cx + (x1 - 0.5) * w, cy + (y1 - 0.5) * h];
}
function resolveIncidentUI(choice) {
  const r = resolveIncident(state, choice);
  if (!r) return;
  shownIncidentId = state.world.incidentSeq;
  save(); renderAll(); hideModal();
  radio("command", r.summary); tone(520, 0.15);
  showModal("Incident resolved — deterrence held", `<p>${esc(r.summary)}</p><p class="hint">Every stand-down is recorded in the Chronicle and lowers the crisis for everyone, including players who are offline. That is the point of the system: restraint is contagious.</p>`);
}
function showIncidentModal(inc) {
  shownIncidentId = inc.id;
  const hrs = Math.max(0, Math.round((inc.expiresSim - state.simMinutes) / 60));
  showModal("⚠ NEAR-LAUNCH INCIDENT — decision required",
    `<p>${esc(inc.type)}</p>
     <p>Window to act: <b>${hrs} sim-hour(s)</b>. If it lapses, crisis rises and trust thins. Choices are strategic and fictional — this is deterrence management, not weapons employment.</p>
     <div class="row">
       <button class="btn primary" data-inc-choice="standdown">Send stand-down backchannel</button>
       <button class="btn" data-inc-choice="statement">Joint de-escalation statement</button>
       <button class="btn" data-inc-choice="hotline">Raise readiness + open crisis hotline</button>
       <button class="btn" data-inc-choice="mediate">Convene emergency mediation</button>
     </div>
     <p class="hint">Closing this dialog keeps the incident open in the Global Crisis panel until its window ends.</p>`);
  $$("[data-inc-choice]", $("#modal-body")).forEach((b) => b.addEventListener("click", () => resolveIncidentUI(b.dataset.incChoice)));
}
function selectCountry(id) { selectedCountryId = id; renderGlobal(); }

function renderGlobal() {
  const w = state.world; if (!w) return;
  const gp = globalPosture(state);
  const box = (v, label) => `<div class="stat-box"><b>${Math.round(v)}</b>${label}<div style="margin-top:.3rem">${barHTML(v, "")}</div></div>`;
  $("#world-stats").innerHTML =
    box(w.crisis, "Crisis level /100") +
    `<div class="stat-box"><b>${involvedCount(state)} / ${w.countries.length}</b>Countries deeply involved<br><span class="hint">involvement ≥ 55</span></div>` +
    box(w.marketPanic, "Market panic /100") +
    box(w.humanitarian, "Humanitarian need /100") +
    `<div class="stat-box"><b>${w.summits}</b>Crises summits &amp; mediation tracks<br><span class="hint">diplomacy is a system, not a cutscene</span></div>`;
  $("#posture-ladder").innerHTML = [5, 4, 3, 2, 1].map((l) =>
    `<span class="posture-chip ${l === gp ? (l >= 4 ? "calm" : "lit") : ""}">${l} · ${esc(postureName(l))}${l === gp ? " ← highest now" : ""}</span>`).join("");
  const inc = w.pendingIncident;
  $("#incident-box").innerHTML = inc
    ? `<div class="incident" role="alert"><h3>⚠ Near-launch incident — ${Math.max(0, Math.round((inc.expiresSim - state.simMinutes) / 60))} sim-hour(s) left</h3>
       <p>${esc(inc.type)}</p>
       <div class="row">
         <button class="btn primary" data-inc-choice="standdown">Stand-down backchannel</button>
         <button class="btn" data-inc-choice="statement">De-escalation statement</button>
         <button class="btn" data-inc-choice="hotline">Readiness + crisis hotline</button>
         <button class="btn" data-inc-choice="mediate">Emergency mediation</button>
       </div></div>`
    : `<p class="hint" style="margin-top:.6rem">No active near-launch incident. Deterrence channels are quiet — keep them that way by supporting mediation and relief work.</p>`;
  $$("[data-inc-choice]", $("#incident-box")).forEach((b) => b.addEventListener("click", () => resolveIncidentUI(b.dataset.incChoice)));

  $("#scenario-timeline").innerHTML = SCENARIO_BEATS.map((b) => {
    const done = !!state.flags[`beat:${b.h}`];
    const total = 480 + b.h * 60, day = Math.floor(total / 1440) + 1, hh = String(Math.floor((total % 1440) / 60)).padStart(2, "0");
    const isNext = !done && SCENARIO_BEATS.filter((x) => state.flags[`beat:${x.h}`]).every((x) => x.h <= b.h) && !SCENARIO_BEATS.slice(0, SCENARIO_BEATS.indexOf(b)).some((x) => !state.flags[`beat:${x.h}`]);
    return `<li class="${done ? "done" : isNext ? "next" : ""}"><b>Day ${day} ${hh}:00</b> — ${esc(b.text)}${done ? " ✓ happened" : isNext ? " ← unfolding" : ""}</li>`;
  }).join("");

  $("#majors-grid").innerHTML = MAJORS.map((m) => {
    const c = countryById(state, m.id); if (!c) return "";
    const st = STANCES[c.stance];
    return `<div class="major-card"><b>${esc(c.name)}</b> <span class="stance-chip" style="color:${st.color}">${st.glyph} ${esc(st.label)}</span>
      <div class="hint">${esc(m.leader)} · ${esc(m.trait)}</div>
      <div class="hint">${esc(m.objective)}</div>
      <div class="stat-rows">${barHTML(c.involvement, "Involvement")}${barHTML(c.economy, "Economy")}${c.nuclear ? `<span class="sr"><span>Alert posture</span><b>${c.nuclear.posture} · ${esc(postureName(c.nuclear.posture))}</b></span>` : ""}</div>
      <div class="hint">Now: ${esc(c.decision)}</div>
      <button class="btn small" data-goto-country="${c.id}">Inspect ${esc(c.name)}</button></div>`;
  }).join("");
  $$("[data-goto-country]", $("#majors-grid")).forEach((b) => b.addEventListener("click", () => selectCountry(b.dataset.gotoCountry)));

  const blobs = `
    <ellipse cx="255" cy="205" rx="120" ry="82" fill="#1d2837" stroke="#33465f"/>
    <ellipse cx="665" cy="125" rx="150" ry="78" fill="#1d2837" stroke="#33465f"/>
    <ellipse cx="465" cy="78" rx="98" ry="48" fill="#1d2837" stroke="#33465f"/>
    <ellipse cx="120" cy="100" rx="102" ry="62" fill="#1d2837" stroke="#33465f"/>
    <ellipse cx="225" cy="325" rx="66" ry="78" fill="#1d2837" stroke="#33465f"/>
    <ellipse cx="820" cy="325" rx="88" ry="56" fill="#1d2837" stroke="#33465f"/>
    <text x="205" y="150" fill="#6b788e" font-size="15" font-weight="700">AFRICA</text>
    <text x="600" y="62" fill="#6b788e" font-size="15" font-weight="700">ASIA</text>
    <text x="425" y="40" fill="#6b788e" font-size="14" font-weight="700">EUROPE</text>
    <text x="55" y="42" fill="#6b788e" font-size="14" font-weight="700">N. AMERICA</text>
    <text x="172" y="262" fill="#6b788e" font-size="14" font-weight="700">S. AMERICA</text>
    <text x="770" y="272" fill="#6b788e" font-size="14" font-weight="700">OCEANIA</text>`;
  const dots = w.countries.map((c) => {
    const [x, y] = countryPos(c); const st = STANCES[c.stance]; const major = ["india", "bangladesh", "china", "israel", "iran"].includes(c.id);
    return `${c.nuclear ? `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke="#ffb59e" stroke-width="1.4" stroke-dasharray="3 2"/>` : ""}
      <text class="wdot" data-country="${c.id}" tabindex="0" role="button" x="${x}" y="${y + 5}" text-anchor="middle" font-size="${major ? 19 : 12}" font-weight="${major ? 800 : 600}" fill="${st.color}" aria-label="${esc(c.name)}, ${esc(st.label)}, involvement ${Math.round(c.involvement)}"><title>${esc(c.name)} — ${esc(st.label)} · involvement ${Math.round(c.involvement)}${c.nuclear ? " · nuclear-armed in this simulation" : ""}</title>${st.glyph}</text>`;
  }).join("");
  const mapEl = $("#world-map");
  mapEl.innerHTML = `<svg viewBox="0 0 960 420" role="group" aria-label="Stylised world stance map. All ${w.countries.length} represented countries shown as shape markers by stance.">${blobs}${dots}</svg>`;
  $$(".wdot", mapEl).forEach((t) => {
    t.addEventListener("click", () => selectCountry(t.dataset.country));
    t.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectCountry(t.dataset.country); } });
  });

  renderCountryList(); renderCountryInspector();
}

function renderCountryList() {
  const q = ($("#country-search")?.value || "").toLowerCase().trim();
  const cont = $("#country-continent")?.value || "";
  const rows = state.world.countries.filter((c) => (!cont || c.continent === cont) && (!q || c.name.toLowerCase().includes(q) || c.capital.toLowerCase().includes(q)));
  $("#country-count").textContent = `${rows.length} shown`;
  $("#country-list").innerHTML = rows.map((c) => {
    const st = STANCES[c.stance];
    return `<button class="country-row ${c.id === selectedCountryId ? "selected" : ""}" data-country-row="${c.id}">
      <span><span class="c-name">${esc(c.name)}${c.nuclear ? " ◎" : ""}</span><span class="c-sub">${esc(c.capital)} · ${esc(c.continent)} · pop ${c.pop >= 1 ? Math.round(c.pop) + "m" : "<1m"} · involvement ${Math.round(c.involvement)}</span></span>
      <span class="stance-chip" style="color:${st.color}">${st.glyph} ${esc(st.label.split(" ")[0])}</span></button>`;
  }).join("") || `<p class="hint">No country matches that search.</p>`;
  $$("[data-country-row]", $("#country-list")).forEach((b) => b.addEventListener("click", () => selectCountry(b.dataset.countryRow)));
}

function renderCountryInspector() {
  const c = countryById(state, selectedCountryId); const el = $("#country-inspector");
  if (!c) { el.innerHTML = `<p class="hint">Select a country.</p>`; return; }
  const st = STANCES[c.stance];
  const cooldownH = Math.max(0, Math.round((12 * 60 - (state.simMinutes - c.lastActionSim)) / 60));
  const relBar = (v) => barHTML(clamp((v + 100) / 2), "");
  el.innerHTML = `
    <p class="kicker">${esc(c.continent)} · ${esc(c.capital)}</p>
    <h2>${esc(c.name)} <span class="stance-chip" style="color:${st.color}">${st.glyph} ${esc(st.label)}</span></h2>
    <div class="stat-rows">
      <span class="sr"><span>Government</span><b>${esc(c.government)}</b></span>
      <span class="sr"><span>Leadership</span><b>${esc(c.leader)}</b></span>
      <span class="sr"><span>Style</span><span>${esc(c.trait)}</span></span>
      <span class="sr"><span>Population (sim)</span><span>${c.pop >= 1 ? Math.round(c.pop) + " million" : "under 1 million"}</span></span>
    </div>
    <h3>Simulated indices</h3>
    <div class="stat-rows">${barHTML(c.involvement, "Involvement")}${barHTML(c.economy, "Economy")}${barHTML(c.stability, "Stability")}${barHTML(c.military, "Military capacity (abstract)")}</div>
    <p class="hint" style="margin-top:.4rem"><b>Current decision:</b> ${esc(c.decision)}</p>
    ${c.nuclear ? `<h3>Strategic deterrent (abstract)</h3>
      <div class="stat-rows">${barHTML(c.nuclear.deterrent, "Deterrent index")}${barHTML((6 - c.nuclear.posture) * 20, `Alert posture ${c.nuclear.posture} — ${esc(postureName(c.nuclear.posture))}`)}</div>
      <p class="hint">${esc(c.nuclear.doctrine)} · ${esc(c.nuclear.authority)}. Prevention and communication are the mechanics that matter here.</p>`
      : `<p class="hint">Not a nuclear-armed state in this simulation.</p>`}
    <h3>Fictional equipment inventory</h3>
    <p>${(c.equipment || []).map((id) => VEHICLE_BY_ID[id] ? `<span class="tag" title="${esc(VEHICLE_BY_ID[id].kind)} — armour ${VEHICLE_BY_ID[id].armor}, mobility ${VEHICLE_BY_ID[id].mobility}">${esc(VEHICLE_BY_ID[id].name)}</span>` : "").join("") || '<span class="hint">Light inventory.</span>'}</p>
    <p class="hint">Representative families fielded in this simulation (abstract indices, not real specifications).</p>
    <h3>Relations to the major factions</h3>
    <div class="stat-rows">${["india", "bangladesh", "china", "israel", "iran"].map((m) => `<span class="sr"><span>${esc(countryById(state, m)?.name || m)}</span><span>${relBar(c.relations[m])} ${Math.round(c.relations[m])}</span></span>`).join("")}</div>
    <h3>Your diplomacy</h3>
    <p class="hint">Strategic actions on a 12 sim-hour cabinet cooldown. Command/Comms roles are more effective; anyone can try.</p>
    <div class="row">
      <button class="btn small primary" data-diplo="mediate" ${cooldownH > 0 ? "disabled" : ""}>✚ Back mediation</button>
      <button class="btn small" data-diplo="aid" ${cooldownH > 0 ? "disabled" : ""}>Humanitarian support</button>
      <button class="btn small" data-diplo="statement" ${cooldownH > 0 ? "disabled" : ""}>De-escalation statement</button>
    </div>
    ${cooldownH > 0 ? `<p class="hint">Cabinet resting — next initiative in ${cooldownH} sim-hour(s).</p>` : ""}`;
  $$("[data-diplo]", el).forEach((b) => b.addEventListener("click", () => {
    const r = applyDiplomacyAction(state, c.id, b.dataset.diplo);
    if (!r.ok) { showModal("Cabinet unavailable", `<p>${esc(r.error)}</p>`); return; }
    save(); renderAll(); radio("command", r.summary); tone(660, 0.1);
  }));
}

function renderChronicle() {
  const only = $("#chronicle-tasksonly")?.checked;
  const items = state.chronicle.filter((c) => !only || c.kind === "task" || c.kind === "order" || c.kind === "operation");
  $("#chronicle-list").innerHTML = items.slice(0, 120).map((c) => `
    <li class="k-${esc(c.kind)}">${esc(c.text)}<span class="c-meta">${fmtT(c.t)} · ${esc(c.kind)} · confidence ${c.confidence}%${c.regionId ? " · " + esc(regionById(state, c.regionId)?.name || c.regionId) : ""}</span></li>`).join("")
    || `<li>No entries match.</li>`;
  $("#archive-list").innerHTML = state.archive.length
    ? state.archive.map((a) => `<li><b>${esc(a.name)}</b> — ${esc(a.outcome || "—")} (${a.score ?? "—"}/100) · ${a.tasks} tasks by you · ${a.regionsHeld} regions held at close</li>`).join("")
    : `<li class="hint">None yet. Finished operations are archived here permanently — history is not reset when a new operation begins.</li>`;
}


function renderCareerPanel() {
  ensureCareer(state);
  const pl = state.player, c = pl.career, prev = promotionPreview(state);
  const serviceH = Math.max(0, Math.round((state.simMinutes - c.enlistedSim) / 60));
  const reliability = c.ordersAccepted ? Math.round((c.ordersCompleted / Math.max(1, c.ordersAccepted)) * 100) : 100;
  $("#rank-line").innerHTML = `Rank: <b>${esc(RANKS[c.rankIndex])}</b> · ${esc(c.unit)} · ${esc(pl.callsign)}`;
  $("#career-panel").innerHTML = `
    <div class="stat-rows" style="margin:.4rem 0">
      <span class="sr"><span>Time served (this campaign)</span><b>${serviceH} sim-hours · ${pl.stats.sessions || 1} session(s)</b></span>
      <span class="sr"><span>Missions completed (lifetime)</span><b>${c.totalMissions}</b></span>
      <span class="sr"><span>Orders reliability</span><b>${c.ordersCompleted}/${c.ordersAccepted} (${reliability}%)</b></span>
      <span class="sr"><span>Leadership actions</span><b>${c.leadership}</b></span>
      <span class="sr"><span>Difficult conditions</span><b>${c.difficult}</b></span>
      <span class="sr"><span>Wounds / deaths in service</span><b>${c.wounds} / ${c.deaths}</b></span>
      <span class="sr"><span>Health / status</span><b>${Math.round(pl.health)}% · ${esc(pl.status)}</b></span>
      <span class="sr"><span>Disciplinary record</span><b>${c.disciplinary || 0} entries — ${c.disciplinary ? "see Chronicle" : "clean"}</b></span>
    </div>
    <h3>Promotion to ${prev.next ? esc(prev.next) : "— (maximum rank)"}</h3>
    ${prev.next ? prev.requirements.map((r) => `<div class="career-req"><span class="${r.met ? "ok" : "no"}">${r.met ? "✓" : "○"} ${esc(r.label)}</span><b>${r.have} / ${r.need}</b></div>`).join("")
      + `<p class="hint">Career score ${careerScore(state)} · boards also check vacancies and reliability. Kills are not tracked and never buy rank.</p>`
      : `<p class="hint">Maximum rank reached.</p>`}
    <div class="row">
      <button id="btn-promotion" class="btn small primary" ${prev.next && prev.eligible ? "" : "disabled"}>Request promotion board</button>
      <button id="btn-transfer" class="btn small">Request transfer</button>
    </div>
    <h3>Medals &amp; commendations</h3>
    <p>${MEDALS.filter((m) => c.medals.includes(m.id)).map((m) => `<span class="medal-chip" title="${esc(m.desc)}">🎖 ${esc(m.name)}</span>`).join("") || '<span class="hint">None yet — decorations are earned in service, below.</span>'}</p>
    <h3>Specializations &amp; qualifications</h3>
    ${SPECIALIZATIONS.map((sp) => {
      const qualified = c.qualifications.includes(sp.id);
      const primary = c.specialization === sp.id;
      return `<div class="spec-row"><span><b>${esc(sp.name)}</b> ${qualified ? '<span class="tag">Qualified</span>' : ""} ${primary ? '<span class="tag">Primary</span>' : ""}<br><span class="hint">${esc(sp.desc)} Unlocks: ${esc(sp.unlocks)}${qualified ? "" : ` · Course needs: ${esc(sp.requires.label)}`}</span></span>
      <span style="white-space:nowrap">${primary ? "" : `<button class="btn small" data-spec-primary="${sp.id}">Set primary</button>`}
      ${qualified ? "" : `<button class="btn small" data-spec-train="${sp.id}">Apply for course</button>`}</span></div>`;
    }).join("")}
    <h3>Promotion history</h3>
    ${c.promotions.length ? `<ul class="wire">${c.promotions.map((x) => `<li><b>${esc(x.rank)}</b> <span class="w-meta">${fmtT(x.sim)}</span></li>`).join("")}</ul>` : '<p class="hint">No promotions yet. The first board is Private — one finished assignment and a career score of 5.</p>'}
    ${c.memorials.length ? `<h3>Memorial record</h3><ul class="wire">${c.memorials.map((m) => `<li>${esc(m.name)} — ${esc(m.rank)} · ${m.missions} missions · ${fmtT(m.sim)} <span class="w-meta">killed in service; record preserved</span></li>`).join("")}</ul>` : ""}`;
  $("#btn-promotion")?.addEventListener("click", () => {
    const r = requestPromotion(state);
    if (!r.ok) { showModal("Promotion board", `<p>${esc(r.error)}</p>`); return; }
    // Sergeant: a fourth soldier joins your squad under your orders.
    if (state.player.career.rankIndex === 4 && state.squad.length < 4 && !state.squad.some((x) => x.name.includes("Whitlock"))) {
      state.squad.push({ name: "Pfc. Dana Whitlock", role: "recon", note: "Newest rifle in your squad — you signed for her training.", cohesion: 70, status: "Ready" });
      r.summary += " Pfc. Whitlock joins your squad under your leadership.";
    }
    save(); renderAll(); radio("command", r.summary); tone(760, 0.12);
    showModal("Promotion approved", `<p>${esc(r.summary)}</p>`);
  });
  $("#btn-transfer")?.addEventListener("click", () => { const r = transferUnit(state); save(); renderAll(); radio("command", r.summary); });
  $$("[data-spec-primary]").forEach((b) => b.addEventListener("click", () => { const r = setSpecialization(state, b.dataset.specPrimary); if (r.ok) { save(); renderAll(); radio("squad", r.summary); } }));
  $$("[data-spec-train]").forEach((b) => b.addEventListener("click", () => {
    const r = applyTraining(state, b.dataset.specTrain);
    if (!r.ok) { showModal("Course application", `<p>${esc(r.error)}</p>`); return; }
    save(); renderAll(); radio("command", r.summary); tone(700, 0.1);
    showModal("Qualified", `<p>${esc(r.summary)}</p><p class="hint">Equipment and orders tied to this qualification are now available. Licences are career-long.</p>`);
  }));
}

function renderRecord() {
  renderCareerPanel();
  const labels = { tasksCompleted: "Tasks completed", deliveries: "Deliveries", repairs: "Repairs", medicalAid: "Medical aid", recon: "Surveys", relayWork: "Relay work", civilianSupport: "Civilian support", routesSecured: "Routes secured", patrolsDisabled: "Patrols disabled (pulse)", teamwork: "Teamwork", diplomacy: "Diplomacy actions", sessions: "Sessions" };
  $("#stats-grid").innerHTML = Object.entries(labels).map(([k, v]) => `<div class="stat-box"><b>${state.player.stats[k] || 0}</b>${v}</div>`).join("");
  const un = unlockedCosmetics(state);
  const row = (title, key, options, all) => `
    <div class="cosmetics-row"><b>${title}</b><div class="opts">
      ${all.map((o) => { const ok = options.includes(o); const active = state.player.cosmetics[key] === o;
        return `<button class="cos-opt ${active ? "active" : ""}" data-cos="${key}" data-val="${esc(o)}" ${ok ? "" : "disabled"} title="${ok ? "Wear it" : "Earn it with more tasks"}">${active ? "✓ " : ""}${esc(o)}${ok ? "" : " 🔒"}</button>`; }).join("")}
    </div></div>`;
  $("#cosmetics").innerHTML =
    row("Insignia", "insignia", un.insignia, ["Lantern", "Bridge", "Harbour", "Summit", "Fieldpost"]) +
    row("Vehicle paint", "paint", un.paint, ["Olive Drab", "Harbour Grey", "Snowline White", "Solmere Tan", "Night Slate"]) +
    `<div class="cosmetics-row"><b>Accent</b><div class="opts">${["#d7a441", "#7fb069", "#5bc0de", "#e07a5f", "#b8a9e8"].map((c) => {
      const ok = un.accent.includes(c); const active = state.player.cosmetics.accent === c;
      return `<button class="cos-opt ${active ? "active" : ""}" data-cos="accent" data-val="${c}" ${ok ? "" : "disabled"}><span style="display:inline-block;width:.8rem;height:.8rem;border-radius:50%;background:${c};vertical-align:-2px"></span> ${ok ? (active ? "✓ Equipped" : "Equip") : "🔒"}</button>`; }).join("")}</div></div>`;
  $$("[data-cos]").forEach((b) => b.addEventListener("click", () => {
    state.player.cosmetics[b.dataset.cos] = b.dataset.val; save(); renderAll();
  }));
}

function renderAll() { renderHeader(); renderCommand(); renderOps(); renderMap(); renderInspector(); renderGlobal(); renderChronicle(); renderRecord(); updateTacHud(); }

// ---------------- tactical layer ----------------
const canvas = $("#tac-canvas"), ctx = canvas.getContext("2d");
const gpuCanvas = $("#gpu-canvas");
const gpu = new GpuParticles();
let mousePos = null, mouseFiring = false, shootHold = false, sprayTimer = 0;
let tac = null;
const keys = new Set(); let joyVec = { x: 0, y: 0 }, workHold = false;
let squadMode = "follow"; // follow | hold | assist
let controller = readController([]), appliedQuality = null;
let loadoutKey = "";
const TASK_GLYPH = { delivery: "▦", repair: "⚙", medical: "✚", recon: "◎", comms: "≋", civilian: "♥", secure: "◆" };
const PAINTS = { "Olive Drab": "#5b6636", "Harbour Grey": "#6b7684", "Snowline White": "#cfd6dd", "Solmere Tan": "#b0925a", "Night Slate": "#3b4353" };

function seededRand(seedStr) {
  let h = 2166136261; for (const c of String(seedStr)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return ((h >>> 8) % 10000) / 10000; };
}
function deployAssignment(assignmentId, resume = null) {
  ensureCareer(state); checkRecovery(state);
  if (state.player.status !== "active") {
    const hrs = Math.max(0, Math.round((state.player.career.recoveringUntil - state.simMinutes) / 60));
    showModal(state.player.status === "pow" ? "Prisoner-exchange process — off the line" : "In the field hospital — off the line",
      `<p>${state.player.status === "pow" ? "You were wounded and captured. Under the simulated exchange process you return to duty in about " + hrs + " sim-hour(s). Your rank, record and unit are intact — captivity is part of a soldier's career, not the end of it." : "Wounded and evacuated. You return to duty in about " + hrs + " sim-hour(s). Meanwhile the Operations Room, diplomacy and the chronicle stay open."}</p>`);
    return;
  }
  const a = resume?.assignment?.id === assignmentId ? resume.assignment : state.assignments.find((x) => x.id === assignmentId);
  if (!a) return;
  if (!resume) acceptAssignment(state, a.id);
  selectedRegionId = a.regionId;
  const r = regionById(state, a.regionId);
  const rnd = seededRand(r.id + a.type);
  const buildings = [];
  const nB = r.type === "city" ? 26 : r.type === "port" ? 18 : r.type === "industrial" ? 20 : 10;
  for (let i = 0; i < nB; i++) {
    buildings.push({ x: 30 + rnd() * 890, y: 30 + rnd() * 470, w: 34 + rnd() * 70, h: 26 + rnd() * 52, dmg: rnd() < r.damage / 130 });
  }
  const mudBase = { Rain: 0.5, Storm: 0.6, Snow: 0.35, Fog: 0.3, Heat: 0.18, Wind: 0.25, Clear: 0.18 }[r.weather] ?? 0.25;
  const mudPatches = [];
  for (let i = 0; i < 15; i++) mudPatches.push({ x: 70 + rnd() * 820, y: 60 + rnd() * 420, rx: 45 + rnd() * 90, ry: 28 + rnd() * 55, depth: 0.5 + rnd() * 0.5 });
  const pts = [];
  for (let i = 0; i < a.points; i++) {
    let x, y, tries = 0;
    do { x = 90 + rnd() * 790; y = 80 + rnd() * 390; tries++; }
    while (tries < 20 && buildings.some((b) => x > b.x - 30 && x < b.x + b.w + 30 && y > b.y - 30 && y < b.y + b.h + 30));
    pts.push({ id: pts.length, x, y, done: false, progress: 0 });
  }
  const civs = Array.from({ length: 7 }, (_, i) => ({
    x: 60 + rnd() * 840, y: 60 + rnd() * 420, hx: 60 + rnd() * 840, hy: 60 + rnd() * 420,
    wx: 60 + rnd() * 840, wy: 60 + rnd() * 420, ph: rnd() * 6.28, i,
  }));
  const patrols = Array.from({ length: 2 }, (_, i) => ({
    x: 120 + i * 380, y: 120 + i * 200, ax: 120 + rnd() * 300, ay: 100 + rnd() * 200, bx: 560 + rnd() * 300, by: 300 + rnd() * 180, t: rnd(), dir: 1, disabledUntil: 0, hp: 2,
  }));
  tac = {
    assignment: a, region: r, buildings, points: pts, civs, patrols,
    player: { x: 70, y: 460, vx: 0, vy: 0, angle: 0, inTruck: false },
    truck: { x: 150, y: 440, vx: 0, vy: 0, angle: 0, bogged: 0, hp: 100, maxHp: 100, ammo: null, disabled: false, repair: 0, name: "HEMTT-class Truck" },
    mates: state.squad.map((s, i) => ({ name: s.name, role: s.role, x: 40 + i * 26, y: 480 - i * 8, hx: 40 + i * 26, hy: 480 - i * 8 })),
    holdPos: null, particles: Array.from({ length: 70 }, () => ({ x: Math.random() * 960, y: Math.random() * 540, s: 0.5 + Math.random() })),
    done: false, time: 0, mudBase, mudPatches, pulses: [], splats: [], weapon: "tool", heat: 0, overheated: false, lastShot: 0,
    atlas: { x: 865, y: 118, vx: 0, vy: 0, angle: 2.6, bogged: 0, piloted: false, hp: 180, maxHp: 180, ammo: 120, maxAmmo: 120, disabled: false, repair: 0, name: "Atlas-class Hauler" },
    motor: {
      apc: { x: 270, y: 420, vx: 0, vy: 0, angle: 0, bogged: 0, hp: 110, maxHp: 110, ammo: 70, maxAmmo: 70, disabled: false, repair: 0, kind: "apc", name: "Stryker-class APC" },
      tank: { x: 410, y: 150, vx: 0, vy: 0, angle: 1.2, bogged: 0, hp: 150, maxHp: 150, ammo: 28, maxAmmo: 28, disabled: false, repair: 0, kind: "tank", name: "Leopard 2-class MBT" },
      heli: { x: 770, y: 425, vx: 0, vy: 0, angle: -0.4, bogged: 0, hp: 95, maxHp: 95, ammo: 90, maxAmmo: 90, disabled: false, repair: 0, kind: "heli", name: "Apache-class Helicopter" },
    },
    commanderOrder: null, inVehicle: null, station: "driver", weaponId: "assault", rockets: 6, nightVision: false, thermal: false, siegeFireTimer: 3,
    siegeNodes: [3, 3, 3], siegeDisabledUntil: 0, siegeWasDisabled: false, siegeHitFlash: 0,
  };
  tac.navGrid = createNavigationGrid(buildings);
  tac.mates.forEach((m, i) => {
    Object.assign(m, openSquadPosition(tac.navGrid, m));
    m.fatigue = state.squad[i]?.fatigue || 0;
  });
  const resumed = restoreTacticalSession(tac, resume);
  squadMode = resumed && ["follow", "hold", "assist"].includes(resume.squadMode) ? resume.squadMode : "follow";
  $("#squad-mode").textContent = `Squad order: ${squadMode[0].toUpperCase()}${squadMode.slice(1)}`;
  const country = state.world?.countries.find(c => c.id === SECTOR_COUNTRIES[r.id]);
  $("#tac-title").textContent = `Tactical — ${r.name}${country ? ` · ${country.name}` : ""}`;
  $("#tac-brief").textContent = `${a.title}. ${a.desc} ${TASK_TYPES[a.type]?.verb} at each marked point (${TASK_GLYPH[a.type] || "◆"}). HQ is bottom-left; truck low-left, Atlas walker top-right, dark patches are mud. Q = pulse carbine, G = pilot Atlas.`;
  if (!settings.reduceMotion) {
    const intensity = { Rain: 0.65, Storm: 1, Snow: 0.75 }[r.weather] ?? 0;
    gpu.setWeather(r.weather.toLowerCase(), intensity, (r.wind || 10) * 1.2);
    gpu.init(gpuCanvas).then((ok) => { if (ok) gpu.setWeather(r.weather.toLowerCase(), intensity, (r.wind || 10) * 1.2); });
  }
  showView("tactical");
  renderAll(); updateTacHud();
  radio("squad", `${state.player.callsign} on the ground at ${r.name} with squad. ${a.title}.`);
  radio("region", `${r.name} conditions: ${r.weather}, control ${Math.round(r.control)}. Report age ${r.reportAgeH}h.`);
  radio("squad", `Ground check: mud patches marked dark. Roads grip, mud slides and bogs wheels — the Atlas walker (G, top-right) bridges it on its legs.`);
  if (!resumed) issueAdvanceOrder();
  else { renderOrderHud(true); radio("squad", "Local assignment restored. Your squad is with you."); }
  canvas.focus({ preventScroll: true });
  if (mode3d !== "2d" && world3d) world3d.build(tac, state, ROAD_SEGS);
  if (settings.default3d !== false && mode3d === "2d") cycleView3d();
}
function pointsDone() { return tac ? tac.points.filter((p) => p.done).length : 0; }

// ---------------- commander orders: Command Actual tasking ----------------
// The player is a soldier in a squad; Command Actual issues the orders and
// the mission is executed by following them: ADVANCE to each point, SECURE
// it (work the site), RTB to the truck when all points are done. On-time
// completion builds teamwork standing; going overdue costs confidence.
const POINT_NAMES = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"];
function pointLabel(q) { const i = tac.points.indexOf(q); return `Point ${POINT_NAMES[i] || (i + 1)}`; }
function adjTeamwork(n) { state.player.stats.teamwork = Math.max(0, (state.player.stats.teamwork || 0) + n); }
function nearestUndonePoint(x, y) {
  let best = null, bd = Infinity;
  for (const q of tac.points) { if (q.done) continue; const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
  return best;
}
function issueOrder(order) { tac.commanderOrder = order; renderOrderHud(true); }
function issueAdvanceOrder() {
  const q = nearestUndonePoint(tac.player.x, tac.player.y);
  if (!q) return issueExfilOrder();
  const dist = Math.hypot(q.x - tac.player.x, q.y - tac.player.y);
  issueOrder(makeCommanderOrder({ kind: "advance", pointId: q.id, x: q.x, y: q.y, label: pointLabel(q), radius: 75, timeLimit: Math.round(40 + dist / 7) }));
  radio("command", `Command Actual to ${state.player.callsign}: advance to ${pointLabel(q)} and secure the site. Squad follows your lead — report when it is secure.`);
}
function issueSecureOrder(q) {
  issueOrder(makeCommanderOrder({ kind: "secure", pointId: q.id, x: q.x, y: q.y, label: pointLabel(q), radius: 60, timeLimit: 110 }));
  radio("command", `Actual: ${state.player.callsign}, you're at ${pointLabel(q)}. Secure it — work the site (hold E), squad screens the perimeter. Actual out.`);
}
function issueExfilOrder() {
  const t = tac.truck;
  issueOrder(makeCommanderOrder({ kind: "exfiltrate", x: t.x, y: t.y, label: "the truck", radius: 85, timeLimit: 150, holdNeeded: 0.6 }));
  radio("command", `Command Actual: all objectives secure. RTB to the truck, ${state.player.callsign}. Bring the squad home.`);
}
function tickCommanderOrders(dt) {
  const o = tac?.commanderOrder;
  if (!o || tac.done) return;
  const p = tac.player;
  const pt = o.pointId != null ? tac.points.find((q) => q.id === o.pointId) : null;
  const events = stepCommanderOrder(o, { px: p.x, py: p.y, dt, objectiveDone: !!(pt && pt.done) });
  for (const ev of events) {
    if (ev === "complete") {
      if (!o.penalized) adjTeamwork(1);
      if (o.kind === "advance") {
        if (pt && !pt.done) issueSecureOrder(pt);
        else if (pointsDone() >= tac.assignment.points) issueExfilOrder();
        else issueAdvanceOrder();
      } else if (o.kind === "secure") {
        radio("command", o.penalized
          ? `Actual: ${o.label} secure. Took your time, but it is done. Next waypoint coming.`
          : `Actual: ${o.label} secure — solid work, ${state.player.callsign}.`);
        if (pointsDone() >= tac.assignment.points) issueExfilOrder(); else issueAdvanceOrder();
      } else if (o.kind === "exfiltrate") {
        radio("command", `Actual: ${state.player.callsign} and squad back at the truck. Operation complete — good work. Out.`);
        completeTactical(false);
        return;
      }
    } else if (ev === "overdue") {
      adjTeamwork(-1);
      radio("command", `Command Actual to ${state.player.callsign}: you're off-axis from ${o.label}. Move — the squad is with you. Confidence dropping.`);
    } else if (ev === "reminder") {
      radio("command", `Actual, ${state.player.callsign}: ${o.label} is still not done. Execute now.`);
    }
  }
  renderOrderHud();
}
function renderOrderHud(force = false) {
  const el = $("#order-hud"); if (!el) return;
  const o = tac?.commanderOrder;
  if (!o || !tac || tac.done) { el.classList.add("hidden"); el.textContent = ""; return; }
  const m = Math.round((o.dist === Infinity ? 0 : o.dist) * 0.055);
  const text = o.kind === "advance" ? `ORDER — Advance to ${o.label} · ${m} m`
    : o.kind === "secure" ? `ORDER — Secure ${o.label}${o.phase === "move" ? ` · ${m} m` : " · hold ground, work the site (E)"}`
    : `ORDER — RTB to the truck · ${m} m`;
  const shown = text + (o.penalized ? " · OVERDUE" : "");
  if (force || el.textContent !== shown) { el.textContent = shown; el.classList.toggle("overdue", !!o.penalized); }
  el.classList.remove("hidden");
}
function updateTacHud() {
    const info = currentVehicle();
    const panel = $("#vehicle-interior");
    if (panel) {
      if (!info || tac.finished) { panel.classList.add("hidden"); }
      else {
        panel.classList.remove("hidden");
        const v = info.v, kind = info.kind;
        const cell = v.ammo === null || v.ammo === undefined ? "—" : Math.round(v.ammo);
        const maxA = v.maxAmmo || "—";
        const canGun = kind !== "truck";
        if (tac._vehKey !== kind + v.hp + cell + tac.station) {
          tac._vehKey = kind + v.hp + cell + tac.station;
          panel.innerHTML = `
            <h3>🚜 ${esc(v.name)}</h3>
            <div style="font-size:.8rem;color:#9fb0c3">Crew station:
              <button class="btn small ${tac.station === "driver" ? "primary" : ""}" data-station="driver">Driver</button>
              ${canGun ? '<button class="btn small ' + (tac.station === "gunner" ? "primary" : "") + '" data-station="gunner">Gunner</button>' : ""}
              <button class="btn small ${tac.station === "commander" ? "primary" : ""}" data-station="commander">Commander</button>
            </div>
            <div style="font-size:.82rem;margin-top:.35rem">
              Hull ${Math.round(v.hp ?? 100)}/${v.maxHp || 100} · Pulse cells ${cell}/${maxA}${kind === "tank" ? " · Launcher rounds " + tac.rockets : ""}<br>
              <span style="color:#9fb0c3">${tac.station === "driver" ? "Driving: full speed. WASD moves." : tac.station === "gunner" ? "Gunner: mouse aims the turret; heat builds slower. Half speed." : "Commander: half speed, but your squad follows you and orders echo louder; leadership grows."}</span><br>
              <span style="color:#9fb0c3">Ammo reloads beside HQ (bottom-left). Knocked-out vehicles are repaired on foot with E.</span>
            </div>`;
          panel.querySelectorAll("[data-station]").forEach((b) => b.addEventListener("click", () => {
            const st = b.dataset.station;
            if (!tac) return;
            if (st === "gunner" && currentVehicle()?.kind === "truck") { tacStatus("The truck has no turret — driver or commander only."); return; }
            tac.station = st; tac._vehKey = "";
            if (st === "commander") { recordAction(state, "leadership"); radio("squad", "Vehicle commander has the conn. Following your lead."); }
            else if (st === "gunner") tacStatus("Gunner station: turret tracks the mouse; heat penalty reduced.");
            else tacStatus("Driver station: full speed.");
            updateTacHud();
          }));
        }
      }
    }

  $("#fatigue-bar").style.width = `${Math.round(state.player.fatigue)}%`;
  if (!tac) return;
  $("#points-done").textContent = `${pointsDone()} / ${tac.assignment.points}`;
  renderLoadout();
  const heatEl = $("#heat-bar i"); if (heatEl) heatEl.style.width = `${Math.round(tac.heat)}%`;
  const wm = $("#weapon-mode");
  if (wm) wm.textContent = tac.weapon === "pulse" ? `${WEAPON_BY_ID[tac.weaponId]?.name || "Pulse carbine"}${tac.overheated ? " — OVERHEATED" : ""}` : tac.atlas.piloted ? "Atlas hauler — piloted" : "Tool mode";
  const ms = $("#mud-status");
  if (ms && tac.mudPatches) {
    const src = tac.atlas.piloted ? tac.atlas : tac.player;
    const surf = surfaceAt(src.x, src.y);
    ms.textContent = tac.atlas.piloted ? "Atlas: legs bridge mud"
      : surf.road ? "Surface: road (grip)"
      : surf.mud > 0.62 ? `Surface: DEEP MUD ${Math.round(surf.mud * 100)}% — bogging risk`
      : surf.mud > 0.35 ? `Surface: mud ${Math.round(surf.mud * 100)}% — sliding`
      : "Surface: firm";
  }
}
function tacStatus(t) { $("#tac-status").textContent = t; }

function completeTactical(partial = false) {
  if (!tac || tac.done) return;
  tac.done = true;
  const donePts = partial ? Math.max(1, pointsDone()) : tac.assignment.points;
  const res = applyTask(state, tac.assignment, partial ? "tactical (partial — banked and returned)" : "tactical", donePts);
  save(); renderAll();
  tone(880, 0.15);
  radio("command", res.summary);
  const next = state.assignments[0];
  showModal(partial ? "Work banked — returned to the Operations Room" : "Assignment complete",
    `<p>${esc(res.summary)}</p><p>The change is permanent: it is in the Chronicle and everyone on the line can see it.
     ${res.roleMatch ? "Your role matched this work, so it counted in full." : "Off-role work still counts — just a little slower."}</p>
     <p class="hint">${esc(regionById(state, tac.region.id)?.weather || "")} conditions held; patrols were screened by your squad where they could be.</p>`,
    next ? "Deploy to next recommended assignment" : null,
    next ? () => deployAssignment(next.id) : null);
  tac = null;
}


const ROAD_SEGS = [[0, 470, 960, 470], [70, 0, 70, 540], [0, 240, 960, 260]];
function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / L2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
function surfaceAt(x, y) {
  if (!tac) return { mud: 0, road: false, traction: 1 };
  const road = ROAD_SEGS.some(([a, b, c, d]) => distSeg(x, y, a, b, c, d) < 26);
  const mud = sampleMud(tac.mudPatches, x, y, tac.mudBase);
  return { mud, road, traction: tractionAt(mud, road) };
}
function sourcePos() {
  if (!tac) return tac?.player;
  return tac.atlas.piloted ? tac.atlas : tac.player.inVehicle ? tac.motor[tac.player.inVehicle] : tac.player.inTruck ? tac.truck : tac.player;
}
function currentVehicle() {
  if (!tac) return null;
  if (tac.atlas.piloted) return { kind: "atlas", v: tac.atlas };
  if (tac.player.inVehicle && tac.motor[tac.player.inVehicle]) return { kind: tac.player.inVehicle, v: tac.motor[tac.player.inVehicle] };
  return tac.player.inTruck ? { kind: "truck", v: tac.truck } : null;
}
function applyFieldInjury(amount) {
  const result = woundPlayer(state, amount, tac.region.id);
  if (result.summary) radio("squad", result.summary);
  if (result.outcome === "wounded" || result.outcome === "pow" || result.outcome === "kia") {
    tac.finished = true; tac.done = true; save(); showView("ops"); renderAll();
  }
}
// Resolve the existing fictional equipment menu's service qualifications.
function weaponUnlocked(def) {
  const c = ensureCareer(state);
  return def?.unlock === "basic" || c.qualifications.includes(def?.unlock)
    || (def?.unlock === "infantry-corporal" && c.rankIndex >= 3 && c.qualifications.includes("infantry"));
}
function selectWeapon(id) {
  if (!tac) return;
  if (id === "tool") tac.weapon = "tool";
  else if (WEAPON_BY_ID[id] && weaponUnlocked(WEAPON_BY_ID[id])) { tac.weaponId = id; tac.weapon = "pulse"; }
  else return;
  updateTacHud();
}
function toggleGear(id) {
  if (!tac || !ensureCareer(state).qualifications.includes("recon")) { tacStatus("This view requires reconnaissance qualification."); return; }
  if (id === "thermal") { tac.thermal = !tac.thermal; if (tac.thermal) tac.nightVision = false; }
  if (id === "nightVision") { tac.nightVision = !tac.nightVision; if (tac.nightVision) tac.thermal = false; }
}
function siegePos() {
  if (!tac || tac.time < 14) return null;
  const ph = (tac.time - 14) % 85;
  if (ph > 55) return null;
  return { x: -240 + (ph / 55) * 1440, y: 118 + Math.sin(ph * 0.35) * 24, ph };
}
function siegeActive() {
  const sp = siegePos();
  return sp && tac && tac.time >= tac.siegeDisabledUntil ? sp : null;
}
function spawnSplat(x, y, r = 7, color = "90,64,36") {
  if (!tac) return;
  tac.splats.push({ x, y, r, color, life: 1 });
  if (tac.splats.length > 90) tac.splats.shift();
}
function toggleWeapon() {
  if (!tac) return;
  tac.weapon = tac.weapon === "pulse" ? "tool" : "pulse";
  updateTacHud();
  if (tac.weapon === "pulse") { radio("squad", "PC-7 Lantern pulse carbine up — fictional non-lethal emitter. It shuts patrol units down; it does not harm people. Watch emitter heat."); tone(980, 0.06); }
  else radio("squad", "Back to tools. Work points need hands, not pulses.");
}
function toggleAtlas() {
  if (!tac) return;
  const A = tac.atlas, p = tac.player;
  if (A.piloted) {
    A.piloted = false; A.vx = 0; A.vy = 0;
    p.x = clamp(A.x + 70, 20, 940); p.y = clamp(A.y + 40, 20, 520); p.vx = 0; p.vy = 0;
    radio("squad", "Atlas walker parked. Legs folded, cargo secure."); updateTacHud(); return;
  }
  if (Math.hypot(A.x - p.x, A.y - p.y) < 120) {
    A.piloted = true; p.inTruck = false; p.inVehicle = null;
    radio("squad", "Atlas-class hauler walking. Four legs, enormous engine, zero interest in mud. Work radius is huge from up here — and the mounted emitter is live (Q).");
    tone(220, 0.12); updateTacHud();
  } else tacStatus("Get close to the Atlas walker (top-right) and press G to pilot it.");
}
function aimAngleFrom(sx, sy) {
  if (tac && tac._aim3d != null) return tac._aim3d;
  if (mousePos) return Math.atan2(mousePos.y - sy, mousePos.x - sx);
  const p = tac.player;
  if (tac.atlas.piloted) return tac.atlas.angle;
  if (p.inVehicle && tac.motor[p.inVehicle]) return tac.motor[p.inVehicle].angle;
  if (p.inTruck) return tac.truck.angle;
  return p.angle;
}
function firePulse() {
  if (!tac || tac.finished || tac.weapon !== "pulse") return;
  const def = WEAPON_BY_ID[tac.weaponId] || WEAPON_BY_ID.assault;
  if (!weaponUnlocked(def)) { tacStatus(`${def.name} is not qualified — train for it in your Service Record.`); return; }
  if (tac.overheated) { tacStatus("Emitter overheated — let it cool."); return; }
  if (tac.time - tac.lastShot < def.rate) return;
  const info = currentVehicle(), veh = info?.v;
  if (def.id === "antitank") {
    if (tac.rockets <= 0) { tacStatus("Launcher empty — restock at HQ (bottom-left)."); return; }
    tac.rockets -= 1;
  } else if (veh && veh.ammo !== null && veh.ammo !== undefined && def.id !== "pistol") {
    if (veh.ammo <= 0) { tacStatus(`${veh.name} pulse cells dry — park by HQ/support to reload.`); return; }
    veh.ammo -= 1;
  }
  tac.lastShot = tac.time;
  tac.heat = Math.min(100, tac.heat + def.heat * (tac.station === "gunner" && info ? 0.7 : 1));
  if (tac.heat >= 100) { tac.overheated = true; radio("squad", "Emitter overheated. Cooling — ease off the trigger."); }
  const src = sourcePos();
  const a = aimAngleFrom(src.x, src.y);
  for (let pi = 0; pi < def.pellets; pi++) {
    const spread = def.pellets > 1 ? (pi - (def.pellets - 1) / 2) * 0.11 : 0;
    const ang = a + spread;
    tac.pulses.push({ x: src.x + Math.cos(ang) * 30, y: src.y + Math.sin(ang) * 30, vx: Math.cos(ang) * def.speed, vy: Math.sin(ang) * def.speed, life: def.life, damage: def.damage, hostile: false });
  }
  if (gpu.ready) gpu.burst(src.x + Math.cos(a) * 34, src.y + Math.sin(a) * 34);
  tone(def.id === "antitank" ? 300 : def.id === "marksman" ? 700 : 1150, 0.04);
  updateTacHud();
}

function updateTactical(dt) {
  if (!tac || currentView !== "tactical") return;
  const p = tac.player, r = tac.region;
  let ix = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0) + joyVec.x + controller.x;
  let iy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0) + joyVec.y + controller.y;
  const len = Math.hypot(ix, iy); if (len > 1) { ix /= len; iy /= len; }
  if ((mode3d === "third" || mode3d === "first") && world3d && typeof world3d.yaw === "number") {
    // Screen-relative movement: W moves away from the camera, D to its right.
    const yaw = world3d.yaw;
    const fx = -Math.sin(yaw), fy = -Math.cos(yaw);
    const rx = Math.cos(yaw), ry = -Math.sin(yaw);
    const fwdIn = -iy, rightIn = ix;
    ix = fx * fwdIn + rx * rightIn;
    iy = fy * fwdIn + ry * rightIn;
  }
  const tired = state.player.fatigue / 100;
  const piloted = tac.atlas.piloted;
  const veh = piloted ? tac.atlas : p.inVehicle ? tac.motor[p.inVehicle] : p.inTruck ? tac.truck : null;
  const vehKind = piloted ? "atlas" : p.inVehicle || (p.inTruck ? "truck" : null);
  sprayTimer -= dt;
  if (veh) {
    // Vehicle drive on the shared mud-physics model (src/physics.js).
    const surf = surfaceAt(veh.x, veh.y);
    if (!veh.disabled) {
      const baseSpeed = ({ atlas: 140, truck: 330, apc: 285, tank: 165, heli: 430 }[vehKind] || 300)
        * (tac.station === "driver" ? 1.08 : 1) * (vehKind === "heli" && r.weather === "Storm" ? 0.8 : 1);
      if (vehKind === "tank") {
        // Tracked hulls use differential-track dynamics; preserve the existing tactical state shape.
        veh._trackedSim ||= createTrackedVehicle({ x: veh.x, z: veh.y, heading: Math.PI / 2 - (veh.angle || 0), speed: Math.hypot(veh.vx || 0, veh.vy || 0), surface: surf.road ? "road" : surf.mud > 0.62 ? "mud" : surf.mud > 0.25 ? "field" : "road", health: veh.health ?? 100 });
        veh._trackedSim.surface = surf.road ? "road" : surf.mud > 0.62 ? "mud" : surf.mud > 0.25 ? "field" : "road";
        stepTrackedVehicle(veh._trackedSim, { throttle: -iy, steering: ix }, dt, { maxSpeed: baseSpeed });
        veh.x = veh._trackedSim.x; veh.y = veh._trackedSim.z; veh.angle = Math.atan2(Math.cos(veh._trackedSim.heading), Math.sin(veh._trackedSim.heading));
        veh.vx = Math.sin(veh._trackedSim.heading) * veh._trackedSim.speed;
        veh.vy = Math.cos(veh._trackedSim.heading) * veh._trackedSim.speed;
        veh.bogged = veh._trackedSim.boggedSeconds;
      } else if (vehKind === "heli") {
        // Rotorcraft use a collective/cyclic response instead of pretending to be a wheeled vehicle.
        veh._heliSim ||= createHelicopter({ x: veh.x, y: 0, z: veh.y, heading: veh.angle || 0, speed: 0 });
        stepHelicopter(veh._heliSim, { collective: 0.52 + Math.max(0, -iy) * 0.42, cyclicForward: -iy, yaw: ix }, dt);
        veh.x = veh._heliSim.x; veh.y = veh._heliSim.z; veh.angle = veh._heliSim.heading;
        veh.vx = Math.sin(veh.angle) * veh._heliSim.speed; veh.vy = Math.cos(veh.angle) * veh._heliSim.speed;
      } else {
        stepVehicle(veh, { x: ix, y: iy }, dt, { maxSpeed: baseSpeed, mudDepth: surf.mud, onRoad: surf.road, atlasMode: piloted });
      }
    } else { veh.vx *= 0.8; veh.vy *= 0.8; veh.x += veh.vx * dt; veh.y += veh.vy * dt; }
    const mgn = piloted ? 52 : vehKind === "heli" ? 30 : vehKind === "tank" ? 38 : vehKind === "apc" ? 28 : 22;
    veh.x = clamp(veh.x, mgn, 960 - mgn); veh.y = clamp(veh.y, mgn, 540 - mgn);
    p.x = veh.x; p.y = veh.y; p.vx = veh.vx; p.vy = veh.vy; p.angle = veh.angle;
    if (len > 0.1) p.angle = veh.angle;
    const spd = Math.hypot(veh.vx, veh.vy);
    if (spd > 45 && surf.mud > 0.25 && sprayTimer <= 0) {
      sprayTimer = 0.12;
      const bx = veh.x - Math.cos(veh.angle) * 24, by = veh.y - Math.sin(veh.angle) * 24;
      spawnSplat(bx, by, 6 + Math.random() * 8);
      if (gpu.ready) gpu.burst(bx, by);
    }
    if (veh.bogged > 1.5) {
      const mateNear = tac.mates.some((m) => Math.hypot(m.x - veh.x, m.y - veh.y) < 100);
      if (mateNear) veh.bogged = Math.max(0, veh.bogged - dt * 0.9);
      if (!tac._bogMsg) tac._stumbleKick = 2.4;
      tac._bogMsg = true;
    }
  } else {
    // On foot: grip-weighted acceleration — mud lets you slide sideways.
    const surf = surfaceAt(p.x, p.y);
    const weatherFactor = (r.weather === "Snow" || r.weather === "Storm") ? 0.82 : 1;
    const maxSp = 178 * (surf.road ? 1 : 1 - surf.mud * 0.5) * (1 - tired * 0.4) * weatherFactor;
    const gripRate = surf.road ? 7 : surf.mud > 0.45 ? 2.0 : 4.5;
    p.vx += (ix * maxSp - p.vx) * Math.min(1, dt * gripRate);
    p.vy += (iy * maxSp - p.vy) * Math.min(1, dt * gripRate);
    p.x = clamp(p.x + p.vx * dt, 18, 942); p.y = clamp(p.y + p.vy * dt, 18, 522);
    if (len > 0.1) p.angle = Math.atan2(iy, ix);
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 35 && surf.mud > 0.3 && sprayTimer <= 0) {
      sprayTimer = 0.16;
      spawnSplat(p.x - p.vx * 0.08, p.y - p.vy * 0.08 + 8, 4 + Math.random() * 5);
    }
    tac._bogMsg = false;
  }
  // Building collision (soft push-out). Atlas is wide; feet are narrow.
  {
    const rad = piloted ? 46 : vehKind === "tank" ? 34 : vehKind === "apc" ? 24 : p.inTruck ? 20 : 12;
    const flyOver = vehKind === "heli";
    for (const b of flyOver ? [] : tac.buildings) {
      if (p.x > b.x - rad && p.x < b.x + b.w + rad && p.y > b.y - rad && p.y < b.y + b.h + rad) {
        const dxl = Math.abs(p.x - (b.x - rad)), dxr = Math.abs(p.x - (b.x + b.w + rad));
        const dyt = Math.abs(p.y - (b.y - rad)), dyb = Math.abs(p.y - (b.y + b.h + rad));
        const m = Math.min(dxl, dxr, dyt, dyb);
        if (m === dxl) p.x = b.x - rad; else if (m === dxr) p.x = b.x + b.w + rad;
        else if (m === dyt) p.y = b.y - rad; else p.y = b.y + b.h + rad;
        if (veh) { veh.x = p.x; veh.y = p.y; }
      }
    }
  }
  // patrols pace between their bounds
  for (const pa of tac.patrols) {
    if (tac.time < (pa.disabledUntil || 0)) continue;
    pa.t += dt * 0.07 * pa.dir;
    if (pa.t > 1) { pa.t = 1; pa.dir = -1; } if (pa.t < 0) { pa.t = 0; pa.dir = 1; }
    pa.x = pa.ax + (pa.bx - pa.ax) * pa.t; pa.y = pa.ay + (pa.by - pa.ay) * pa.t;
  }
  // squad mates
  const assistPt = (tac.commanderOrder?.pointId != null && tac.points.find((q) => q.id === tac.commanderOrder.pointId && !q.done)) || tac.points.find((q) => !q.done);
  tac.mates.forEach((m, i) => {
    let tx, ty;
    if (squadMode === "hold" && tac.holdPos) { tx = tac.holdPos.x + (i - 1) * 24; ty = tac.holdPos.y + (i - 1) * 12; }
    else if (squadMode === "assist" && assistPt && !p.inTruck) { tx = assistPt.x + (i - 1) * 30; ty = assistPt.y + 22; }
    else { tx = p.x - Math.cos(p.angle) * (34 + i * 14) + (i - 1) * 20; ty = p.y - Math.sin(p.angle) * (34 + i * 14) + (i - 1) * 14; }
    stepSquadmate(m, { x: tx, y: ty }, tac.navGrid, tac.buildings, dt);
    if (state.squad[i]) state.squad[i].fatigue = m.fatigue;
  });
  // civilians run home↔work routines
  for (const c of tac.civs) {
    c.ph += dt * 0.11;
    const t = (Math.sin(c.ph) + 1) / 2;
    c.x = c.hx + (c.wx - c.hx) * t; c.y = c.hy + (c.wy - c.hy) * t;
  }
  // --- commander orders (Command Actual tasking loop) ---
  tickCommanderOrders(dt);
  if (!tac) return;
  // --- fictional pulse carbine: heat, projectiles, non-lethal shutdowns ---
  {
    tac.heat = Math.max(0, tac.heat - dt * 26);
    if (tac.overheated && tac.heat < 35) tac.overheated = false;
    if (tac.siegeWasDisabled && tac.time >= tac.siegeDisabledUntil) { tac.siegeNodes = [3, 3, 3]; tac.siegeWasDisabled = false; }
    if ((mouseFiring || shootHold || keys.has(" ")) && tac.weapon === "pulse") firePulse();
    for (let i = tac.pulses.length - 1; i >= 0; i--) {
      const pu = tac.pulses[i];
      stepPulse(pu, dt);
      let dead = pu.life <= 0 || pu.x < -20 || pu.x > 980 || pu.y < -20 || pu.y > 560;
      if (!dead && pu.hostile) {
        const srcNow = sourcePos();
        const rr2 = tac.atlas.piloted ? 48 : p.inVehicle === "heli" ? 32 : p.inVehicle === "tank" ? 36 : p.inVehicle ? 28 : p.inTruck ? 26 : 16;
        if (Math.hypot(srcNow.x - pu.x, srcNow.y - pu.y) < rr2) { dead = true; applyFieldInjury(pu.damage || 1); if (!tac || tac.finished) return; }
      }
      if (!dead && !pu.hostile && tac.buildings.some((b) => pu.x > b.x && pu.x < b.x + b.w && pu.y > b.y && pu.y < b.y + b.h)) {
        dead = true; spawnSplat(pu.x, pu.y, 6, "120,210,240"); if (gpu.ready) gpu.burst(pu.x, pu.y);
      }
      if (!dead && !pu.hostile) for (const pa of tac.patrols) {
        if (tac.time < (pa.disabledUntil || 0)) continue;
        if (Math.hypot(pa.x - pu.x, pa.y - pu.y) < 24) {
          dead = true;
          pa.hp = (pa.hp ?? 2) - (pu.damage || 1);
          spawnSplat(pa.x, pa.y, 10, "120,210,240"); if (gpu.ready) gpu.burst(pa.x, pa.y); tone(320, 0.09);
          if (pa.hp <= 0) {
            pa.disabledUntil = tac.time + 6; pa.hp = 2;
            state.player.stats.patrolsDisabled = (state.player.stats.patrolsDisabled || 0) + 1;
            state.player.stats.teamwork += 1;
            if (!tac._lastDisableMsg || tac.time - tac._lastDisableMsg > 6) { tac._lastDisableMsg = tac.time; radio("squad", "Patrol unit shut down by pulse fire — rebooting in a few seconds, rerouting. Non-lethal, by design."); }
          } else tacStatus(`Patrol unit integrity ${Math.max(0, pa.hp)} — keep firing.`);
          break;
        }
      }
      const spHit = siegeActive();
      if (!dead && !pu.hostile && spHit) {
        const offs = [[-72, 20], [0, 26], [72, 20]];
        for (let ni = 0; ni < 3; ni++) {
          const nx = spHit.x + offs[ni][0], ny = spHit.y + offs[ni][1];
          if (Math.hypot(nx - pu.x, ny - pu.y) < 27) {
            dead = true;
            tac.siegeNodes[ni] = Math.max(0, tac.siegeNodes[ni] - (pu.damage || 1));
            if (gpu.ready) gpu.burst(pu.x, pu.y);
            tone(240, 0.1);
            if (tac.siegeNodes.every((h) => h === 0)) {
              tac.siegeDisabledUntil = tac.time + 25; tac.siegeWasDisabled = true;
              if (state.world) state.world.crisis = clamp(state.world.crisis - 3);
              state.player.stats.siegeShutdowns = (state.player.stats.siegeShutdowns || 0) + 1; recordAction(state, "leadership");
              radio("command", "Siege platform shut down — all three shield nodes dark. Its suppression aura is gone for 25 seconds and the crisis eases.");
              save();
            }
            break;
          }
        }
      }
      if (dead) tac.pulses.splice(i, 1);
    }
    // Siege platform returns fire at your vehicle/position.
    {
      const spF = siegeActive();
      if (spF && !tac.finished) {
        tac.siegeFireTimer -= dt;
        if (tac.siegeFireTimer <= 0) {
          tac.siegeFireTimer = 4.5;
          const src = sourcePos();
          if (Math.hypot(src.x - spF.x, src.y - spF.y) < 560) {
            const aa = Math.atan2(src.y - (spF.y + 26), src.x - spF.x);
            tac.pulses.push({ x: spF.x + Math.cos(aa) * 80, y: spF.y + 26 + Math.sin(aa) * 30, vx: Math.cos(aa) * 330, vy: Math.sin(aa) * 330, life: 2.2, damage: 2, hostile: true });
            tone(180, 0.08);
          }
        }
      }
    }
    // Resupply/reload by HQ support point.
    {
      const srcNow = sourcePos();
      const nearHQ = Math.hypot(srcNow.x - 56, srcNow.y - 486) < 125;
      const infoNow = currentVehicle();
      if (nearHQ && infoNow?.v?.maxAmmo) infoNow.v.ammo = Math.min(infoNow.v.maxAmmo, infoNow.v.ammo + dt * 10);
      if (Math.hypot(p.x - 56, p.y - 486) < 125) tac.rockets = Math.min(6, tac.rockets + dt * 0.5);
    }
    // Fallout drains health while you linger in a struck region.
    if (tac.region.fallout && !tac.finished) {
      state.player.health = clamp(state.player.health - dt * 1.4, 0, 100);
      if (state.player.health <= 35 || state.player.health <= 0) {
        const res = woundPlayer(state, 0, tac.region.id);
        if (res.outcome !== "hurt") handleWoundOutcome(res);
      }
    }
    // Repair a knocked-out vehicle from outside: hold E beside it.
    if (!currentVehicle() && !tac.finished) {
      const cands = [tac.truck, ...Object.values(tac.motor), tac.atlas].filter((v) => v.disabled)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
      const nv = cands[0];
      if (nv && Math.hypot(nv.x - p.x, nv.y - p.y) < 90) {
        if (keys.has("e") || workHold) {
          nv.repair = Math.min(100, (nv.repair || 0) + dt * (state.player.career.qualifications.includes("engineering") ? 26 : 16));
          state.player.fatigue = clamp(state.player.fatigue + dt * 1.6);
          tacStatus(`Repairing ${nv.name || "vehicle"}… ${Math.round(nv.repair)}%${state.player.career.qualifications.includes("engineering") ? " (engineer pace)" : ""}`);
          if (nv.repair >= 100) finishRepair(nv);
        } else tacStatus(`${nv.name || "Vehicle"} knocked out — hold E / WORK beside it to repair.`);
      }
    }
    tac.splats = tac.splats.filter((sp) => { sp.life -= dt * 0.3; return sp.life > 0; });
    const spNow = siegeActive();
    if (spNow) {
      tac._rotor = (tac._rotor || 0) - dt;
      if (tac._rotor <= 0) { tac._rotor = 0.18; spawnSplat(spNow.x + (Math.random() - 0.5) * 160, spNow.y + 60 + Math.random() * 30, 9, "150,135,110"); }
    }
  }

  // working at a point
  const workR = tac.atlas.piloted ? 105 : p.inTruck ? 0 : 52;
  const nearest = workR > 0 && tac.points.filter((q) => !q.done).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  const spAura = siegeActive();
  const nearPatrol = tac.patrols.some((pa) => tac.time >= (pa.disabledUntil || 0) && Math.hypot(pa.x - p.x, pa.y - p.y) < 78)
    || (spAura && Math.hypot(spAura.x - p.x, spAura.y + 30 - p.y) < 180);
  const squadScreens = squadMode === "assist" || tac.mates.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < 90);
  const working = !tac.finished && (keys.has("e") || workHold || controller.work) && nearest && Math.hypot(nearest.x - p.x, nearest.y - p.y) < workR;
  if (working) {
    if (nearPatrol && !squadScreens) {
      tacStatus("Opposing patrol (◆) nearby — work is paused. Reposition, or order the squad to assist.");
    } else {
      const roleMatch = ROLES[state.player.role]?.tasks.includes(tac.assignment.type);
      nearest.progress += dt * (roleMatch ? 0.42 : 0.26) * (nearPatrol && squadScreens ? 0.75 : 1);
      state.player.fatigue = clamp(state.player.fatigue + dt * 1.5);
      tacStatus(`${TASK_TYPES[tac.assignment.type]?.verb}… ${nearest.done ? "" : Math.round(nearest.progress * 100)}%`);
      if (nearest.progress >= 1) {
        nearest.done = true; tone(920, 0.12); updateTacHud();
        radio("squad", `Point secured at ${r.name}. ${pointsDone()} of ${tac.assignment.points} done.`);
        // Mission ends via the commander's RTB order once the squad is back at the truck.
      }
    }
  } else if (tac.region.fallout) tacStatus("FALLOUT ZONE — health draining! Finish fast or leave; below 35% you'll be evacuated (refusing risks death).");
  else if (veh && veh.bogged > 1.5 && !tac.atlas.piloted) tacStatus("BOGGED in deep mud! Back out slowly, reach a road, or bring a squadmate within pushing distance — the Atlas walker (G) bridges this easily.");
  else if (len > 0.15) tacStatus(tac.atlas.piloted ? "Atlas walker moving — legs drinking the mud whole." : p.inTruck ? "Driving the transport." : "Moving.");
  else if (nearest && Math.hypot(nearest.x - p.x, nearest.y - p.y) < workR) tacStatus(`Hold E / WORK to ${TASK_TYPES[tac.assignment.type]?.verb.toLowerCase()}.`);
  else tacStatus("Follow the ◆/✚/⚙ markers. HQ rest is bottom-left.");
  updateTacHud();
}

function drawTactical() {
  if (!tac) {
    ctx.fillStyle = "#11161f"; ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "#9aa7ba"; ctx.font = "600 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("Not deployed. Choose an assignment in the Operations Room or on the map.", 480, 270);
    return;
  }
  const r = tac.region, p = tac.player;
  const snow = r.weather === "Snow" || r.theater === "northmark";
  ctx.fillStyle = snow ? "#aebfc9" : r.type === "agriculture" ? "#5c6b3c" : r.type === "rural" ? "#55603f" : "#6d6a5e";
  ctx.fillRect(0, 0, 960, 540);
  if (r.type === "port" || r.theater === "kestrel") { ctx.fillStyle = "#2e4a63"; ctx.fillRect(0, 0, 960, 74); ctx.fillStyle = "#9aa7ba"; ctx.font = "700 13px system-ui"; ctx.textAlign = "left"; ctx.fillText("▲ HARBOUR WATER — ferry route", 12, 22); }
  if (r.type === "mountain") { ctx.fillStyle = "#8a8f96"; for (let i = 0; i < 6; i++) { const x = 60 + i * 160, y = 60 + (i % 2) * 380; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x + 42, y + 30); ctx.lineTo(x - 42, y + 30); ctx.fill(); } }
  // roads
  ctx.strokeStyle = "#3c3a33"; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(0, 470); ctx.lineTo(960, 470); ctx.moveTo(70, 0); ctx.lineTo(70, 540); ctx.moveTo(0, 240); ctx.lineTo(960, 260); ctx.stroke();
  ctx.strokeStyle = "#8f8a7a"; ctx.lineWidth = 2; ctx.setLineDash([14, 12]);
  ctx.beginPath(); ctx.moveTo(0, 470); ctx.lineTo(960, 470); ctx.moveTo(70, 0); ctx.lineTo(70, 540); ctx.stroke(); ctx.setLineDash([]);
  // mud patches + tracked splats (the physics you can see)
  for (const mp of tac.mudPatches) {
    ctx.fillStyle = `rgba(74,52,30,${0.25 + mp.depth * 0.4})`;
    ctx.beginPath(); ctx.ellipse(mp.x, mp.y, mp.rx, mp.ry, 0.3, 0, 6.29); ctx.fill();
  }
  for (const sp of tac.splats) {
    ctx.fillStyle = `rgba(${sp.color},${0.55 * sp.life})`;
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.6, 0, 0, 6.29); ctx.fill();
  }
  // buildings
  for (const b of tac.buildings) {
    ctx.fillStyle = b.dmg ? "#4a4238" : "#7d7666"; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = "#2c2c28"; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = b.dmg ? "#e07a5f" : "#a9a28f"; ctx.fillRect(b.x + 5, b.y + 5, Math.min(16, b.w - 10), 7);
    if (b.dmg) { ctx.fillStyle = "#e07a5f"; ctx.font = "700 11px system-ui"; ctx.textAlign = "center"; ctx.fillText("damaged", b.x + b.w / 2, b.y + b.h + 13); }
  }
  // HQ
  ctx.fillStyle = "#7fb069"; ctx.beginPath(); ctx.arc(56, 486, 26, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#0d1117"; ctx.font = "800 15px system-ui"; ctx.textAlign = "center"; ctx.fillText("HQ", 56, 491);
  ctx.font = "600 11px system-ui"; ctx.fillStyle = "#e8edf4"; ctx.fillText("rest", 56, 530);
// Armoured vehicle pool (APC / tank / helicopter)
for (const v of Object.values(tac.motor)) {
  const isHeli = v.kind === "heli";
  const alt = isHeli ? 26 + Math.sin(tac.time * 3 + v.x) * 2 : 0;
  ctx.save(); ctx.translate(v.x, v.y - alt); ctx.rotate(v.angle);
  if (isHeli) {
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(0, 10, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = v.disabled ? "#5a2e22" : "#4a5a44"; ctx.beginPath(); ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-40, -2, 16, 4);
    ctx.strokeStyle = "rgba(220,230,240,0.85)"; ctx.lineWidth = 2;
    const ra = tac.time * 34;
    ctx.beginPath(); ctx.moveTo(Math.cos(ra) * 34, -3); ctx.lineTo(-Math.cos(ra) * 34, -3); ctx.stroke();
    ctx.fillStyle = "#cfe3ff"; ctx.fillRect(4, -5, 8, 5);
  } else {
    const isTank = v.kind === "tank";
    ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(-(isTank ? 30 : 22), 6, isTank ? 60 : 44, 8);
    ctx.fillStyle = v.disabled ? "#4a3326" : isTank ? "#55603f" : "#5d6a4a"; ctx.fillRect(-(isTank ? 30 : 22), -11, isTank ? 60 : 44, 22);
    ctx.fillStyle = isTank ? "#6d7a52" : "#71805c"; ctx.fillRect(-(isTank ? 20 : 13), -7, isTank ? 40 : 26, 14);
    ctx.fillStyle = "#39422d"; ctx.fillRect(isTank ? 18 : 12, -2, isTank ? 26 : 16, 4);
    ctx.fillStyle = "#cfe3ff"; ctx.fillRect(-8, -4, 6, 4);
    if (v.disabled) { ctx.font = "11px system-ui"; ctx.fillStyle = "#ffb08a"; ctx.fillText("✕ KNOCKED OUT", -34, -16); }
  }
  ctx.restore();
  if (isHeli && !v.disabled) { ctx.font = "11px system-ui"; ctx.fillStyle = "#cfe3ff"; ctx.fillText("▲ " + v.name.split(" ")[0], v.x - 22, v.y - alt - 18); }
}
  // ATLAS-class hauler — the huge walker (legs bridge deep mud)
  {
    const A = tac.atlas, moving = A.piloted && Math.hypot(A.vx, A.vy) > 12;
    const lp = tac.time * (moving ? 6.5 : 1.1);
    ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(A.x, A.y + 20, 62, 18, 0, 0, 6.29); ctx.fill();
    const cs = Math.cos(A.angle), sn = Math.sin(A.angle);
    ctx.strokeStyle = "#394048"; ctx.lineWidth = 7; ctx.lineCap = "round";
    [[-38, -14], [38, -14], [-38, 14], [38, 14]].forEach(([lx, ly], li) => {
      const hipX = A.x + lx * cs - ly * sn, hipY = A.y + lx * sn + ly * cs;
      const swing = moving ? Math.sin(lp + li * 1.7) * 13 : Math.sin(lp + li) * 1.5;
      const footX = A.x + (lx * 1.35) * cs - (ly * 1.5) * sn + cs * swing;
      const footY = A.y + (lx * 1.35) * sn + (ly * 1.5) * cs + sn * swing + 14;
      const kneeX = (hipX + footX) / 2, kneeY = (hipY + footY) / 2 - 10;
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
    });
    ctx.save(); ctx.translate(A.x, A.y); ctx.rotate(A.angle);
    ctx.fillStyle = "#4c5548"; ctx.fillRect(-50, -23, 100, 46);
    ctx.strokeStyle = "#23281f"; ctx.lineWidth = 3; ctx.strokeRect(-50, -23, 100, 46);
    ctx.fillStyle = "#5d6852"; ctx.fillRect(-44, -18, 30, 36); ctx.fillRect(16, -18, 28, 36);
    ctx.fillStyle = state.player.cosmetics.accent || "#d7a441"; ctx.fillRect(-50, -4, 100, 6);
    if (A.piloted) { ctx.beginPath(); ctx.arc(6, 0, 10, 0, 6.29); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = "#e8edf4"; ctx.font = "800 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(A.piloted ? "ATLAS — YOU" : "ATLAS HAULER (G)", A.x, A.y - 34);
  }
  // truck
  ctx.save(); ctx.translate(tac.truck.x, tac.truck.y); ctx.rotate(tac.truck.angle);
  ctx.fillStyle = PAINTS[state.player.cosmetics.paint] || "#5b6636"; ctx.fillRect(-22, -11, 44, 22);
  ctx.fillStyle = "#23262a"; ctx.fillRect(-22, -11, 20, 22);
  ctx.restore();
  ctx.fillStyle = "#e8edf4"; ctx.font = "700 11px system-ui"; ctx.fillText("TRUCK " + (p.inTruck ? "(you)" : "F"), tac.truck.x, tac.truck.y - 18);
  // civilians
  for (const c of tac.civs) {
    ctx.fillStyle = "#d7c9a8"; ctx.beginPath(); ctx.arc(c.x, c.y, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#5a4a3a"; ctx.beginPath(); ctx.arc(c.x, c.y, 2.6, 0, 6.29); ctx.fill();
  }
  // points
  for (const q of tac.points) {
    ctx.strokeStyle = q.done ? "#7fb069" : "#d7a441"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(q.x, q.y, 27, 0, 6.29); ctx.stroke();
    ctx.fillStyle = q.done ? "#7fb069" : "#d7a441"; ctx.font = "800 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText(q.done ? "✓" : (TASK_GLYPH[tac.assignment.type] || "◆"), q.x, q.y + 7);
    if (!q.done && q.progress > 0) {
      ctx.fillStyle = "#0d1117cc"; ctx.fillRect(q.x - 30, q.y - 44, 60, 10);
      ctx.fillStyle = "#d7a441"; ctx.fillRect(q.x - 30, q.y - 44, 60 * q.progress, 10);
    }
    if (!q.done && tac.commanderOrder && tac.commanderOrder.pointId === q.id) {
      ctx.strokeStyle = "#6db3ff"; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.arc(q.x, q.y, 38 + Math.sin(tac.time * 4) * 3, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "#6db3ff"; ctx.font = "800 12px system-ui"; ctx.fillText("CMD", q.x, q.y - 44);
    }
  }
  // SIEGE PLATFORM — huge hovering gunship: suppression aura, 3 shield nodes
  {
    const sp = siegePos();
    if (sp) {
      const dis = tac.time < tac.siegeDisabledUntil;
      ctx.fillStyle = "rgba(0,0,0,0.30)"; ctx.beginPath(); ctx.ellipse(sp.x, sp.y + 66, 130, 26, 0, 0, 6.29); ctx.fill();
      if (!dis) { ctx.strokeStyle = "rgba(224,122,95,0.35)"; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.arc(sp.x, sp.y + 30, 178, 0, 6.29); ctx.stroke(); ctx.setLineDash([]); }
      ctx.save(); ctx.translate(sp.x, sp.y); if (dis) ctx.rotate(0.05);
      ctx.fillStyle = dis ? "#4a4d52" : "#5c3a34"; ctx.fillRect(-105, -26, 210, 52);
      ctx.strokeStyle = "#1c1a1a"; ctx.lineWidth = 3; ctx.strokeRect(-105, -26, 210, 52);
      ctx.fillStyle = dis ? "#6a6e75" : "#7a4a3f"; ctx.fillRect(-92, -20, 56, 40); ctx.fillRect(36, -20, 56, 40);
      ctx.fillStyle = "#e07a5f"; for (let sx = -96; sx < 100; sx += 16) ctx.fillRect(sx, 20, 8, 5);
      ctx.restore();
      [[-72, 20], [0, 26], [72, 20]].forEach(([ox, oy], ni) => {
        const hp = tac.siegeNodes[ni];
        ctx.fillStyle = dis || hp === 0 ? "#555b62" : hp === 3 ? "#7fb069" : hp === 2 ? "#d7a441" : "#e07a5f";
        ctx.beginPath(); ctx.arc(sp.x + ox, sp.y + oy, 13, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#111"; ctx.font = "800 11px system-ui"; ctx.textAlign = "center"; ctx.fillText(dis ? "✕" : String(hp), sp.x + ox, sp.y + oy + 4);
      });
      ctx.fillStyle = "#ffb59e"; ctx.font = "800 12px system-ui"; ctx.textAlign = "center";
      ctx.fillText(dis ? `SIEGE PLATFORM — SHUT DOWN (${Math.max(0, Math.round(tac.siegeDisabledUntil - tac.time))}s)` : "SIEGE PLATFORM — PULSE ITS 3 NODES", sp.x, sp.y - 38);
    }
  }
  // patrols (opposing — diamonds; grey ✕ = pulse-disabled)
  for (const pa of tac.patrols) {
    const dis = tac.time < (pa.disabledUntil || 0);
    ctx.fillStyle = dis ? "#6b7280" : "#e07a5f"; ctx.beginPath();
    ctx.moveTo(pa.x, pa.y - 13); ctx.lineTo(pa.x + 13, pa.y); ctx.lineTo(pa.x, pa.y + 13); ctx.lineTo(pa.x - 13, pa.y); ctx.fill();
    ctx.fillStyle = "#111"; ctx.font = "800 12px system-ui"; ctx.textAlign = "center";
    ctx.fillText(dis ? "✕" : "◆", pa.x, pa.y + 4);
    if (dis) { ctx.fillStyle = "#9fd4ff"; ctx.font = "700 10px system-ui"; ctx.fillText("rebooting…", pa.x, pa.y - 18); }
  }
  // squad mates
  for (const m of tac.mates) {
    ctx.fillStyle = "#5bc0de"; ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#0d1117"; ctx.font = "800 10px system-ui"; ctx.fillText(m.name.split(" ").pop()[0], m.x, m.y + 3.5);
  }
  // player
  ctx.fillStyle = state.player.cosmetics.accent || "#d7a441";
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#0d1117"; ctx.font = "800 11px system-ui"; ctx.fillText(state.player.callsign.slice(0, 2).toUpperCase(), p.x, p.y + 4);
  // pulse bolts (fictional, glowing) + emitter + crosshair
  for (const pu of tac.pulses) {
    const vl = Math.hypot(pu.vx, pu.vy) || 1;
    ctx.strokeStyle = state.player.cosmetics.accent || "#ffd166"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(pu.x - (pu.vx / vl) * 16, pu.y - (pu.vy / vl) * 16); ctx.lineTo(pu.x, pu.y); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(pu.x, pu.y, 3, 0, 6.29); ctx.fill();
  }
  if (tac.weapon === "pulse") {
    const src = sourcePos(), aa = aimAngleFrom(src.x, src.y);
    ctx.strokeStyle = "#22262c"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(src.x, src.y); ctx.lineTo(src.x + Math.cos(aa) * 30, src.y + Math.sin(aa) * 30); ctx.stroke();
    ctx.strokeStyle = state.player.cosmetics.accent || "#ffd166"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(src.x + Math.cos(aa) * 32, src.y + Math.sin(aa) * 32, 4, 0, 6.29); ctx.stroke();
    if (mousePos) {
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mousePos.x, mousePos.y, 10, 0, 6.29); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mousePos.x - 16, mousePos.y); ctx.lineTo(mousePos.x - 6, mousePos.y);
      ctx.moveTo(mousePos.x + 6, mousePos.y); ctx.lineTo(mousePos.x + 16, mousePos.y);
      ctx.moveTo(mousePos.x, mousePos.y - 16); ctx.lineTo(mousePos.x, mousePos.y - 6);
      ctx.moveTo(mousePos.x, mousePos.y + 6); ctx.lineTo(mousePos.x, mousePos.y + 16); ctx.stroke();
    }
  }
  // weather particles
  if (!settings.reduceMotion && ["Rain", "Snow", "Storm"].includes(r.weather)) {
    ctx.strokeStyle = r.weather === "Snow" ? "#ffffffcc" : "#9fd4e8aa"; ctx.lineWidth = 1.6; ctx.beginPath();
    for (const pt of tac.particles) {
      if (r.weather === "Snow") { pt.y += pt.s * 0.9; pt.x += Math.sin(tac.time + pt.y * 0.02) * 0.4; }
      else { pt.y += pt.s * 6; pt.x -= pt.s * 2; }
      if (pt.y > 545) { pt.y = -5; pt.x = Math.random() * 960; }
      ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x + (r.weather === "Snow" ? 0 : -4), pt.y + (r.weather === "Snow" ? 4 : 11));
    }
    ctx.stroke();
  }
  if (r.weather === "Fog") { ctx.fillStyle = "rgba(190,200,210,0.28)"; ctx.fillRect(0, 0, 960, 540); }
  // day / night tint from the persistent clock
  const hour = (state.simMinutes % 1440) / 60;
  let dark = 0;
  if (hour < 5.5 || hour >= 20) dark = 0.42; else if (hour < 7.5) dark = 0.18; else if (hour >= 18) dark = 0.22;
  if (r.weather === "Storm") dark += 0.12;
  if (dark > 0) { ctx.fillStyle = `rgba(8,12,30,${dark})`; ctx.fillRect(0, 0, 960, 540); }
  // huge civilian lifter's shadow sweeping the ground (sheer scale cue)
  {
    const ax = ((tac.time * 16) % 1300) - 180, ay = 150 + Math.sin(tac.time * 0.05) * 120;
    ctx.fillStyle = "rgba(8,10,14,0.20)"; ctx.beginPath(); ctx.ellipse(ax, ay, 170, 34, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(232,237,244,0.5)"; ctx.font = "700 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText("ATLAS-CLASS CARRIER SHADOW", ax, ay - 42);
  }
  // HUD: region conditions
  ctx.fillStyle = "rgba(13,17,23,0.78)"; ctx.fillRect(10, 10, 430, 44);
  ctx.fillStyle = "#e8edf4"; ctx.font = "700 15px system-ui"; ctx.textAlign = "left";
  ctx.fillText(`${r.name} · ${r.weather} · ${formatClock(state)}`, 20, 30);
  ctx.font = "600 12px system-ui"; ctx.fillStyle = "#9aa7ba";
  ctx.fillText(`${controlLabel(r)} · stability ${Math.round(r.stability)} · squad: ${squadMode}`, 20, 48);
  if (tac.thermal) {
    ctx.save();
    ctx.fillStyle = "rgba(20,8,2,0.5)"; ctx.fillRect(440, 10, 520, 44);
    ctx.fillStyle = "rgba(255,150,60,0.9)";
    for (const e of [...tac.patrols, ...tac.buildings]) { ctx.beginPath(); ctx.arc(e.x, e.y, 9, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "rgba(255,220,120,0.95)"; ctx.beginPath(); ctx.arc(tac.player.x, tac.player.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffb08a"; ctx.font = "700 12px system-ui"; ctx.textAlign = "left";
    ctx.fillText("THERMAL", 450, 30);
    ctx.restore();
  }
  if (tac.nightVision) {
    const gr = ctx.createRadialGradient(tac.player.x, tac.player.y, 40, tac.player.x, tac.player.y, 300);
    gr.addColorStop(0, "rgba(60,255,140,0.10)"); gr.addColorStop(1, "rgba(2,10,4,0.55)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "#7dffb0"; ctx.font = "700 12px system-ui"; ctx.textAlign = "left";
    ctx.fillText("NIGHT VISION", 450, 30);
  }
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (currentView === "tactical" && tac) {
    controller = readController(navigator.getGamepads?.() || [], controller.buttons);
    if (controller.pressed[1]) toggleTruck();
    if (controller.pressed[2]) $("#squad-mode").click();
    if (world3d && mode3d !== "2d") {
      world3d.yaw += controller.lookX * dt * 2;
      world3d.pitch = Math.max(-1.2, Math.min(1.2, world3d.pitch + controller.lookY * dt * 1.5));
      if (world3d.ready && appliedQuality !== settings.quality) {
        const scale = { low: 2, balanced: 1.35, high: 1 }[settings.quality] || 1.35;
        world3d.engine?.setHardwareScalingLevel?.(scale);
        if (world3d.scene) world3d.scene.shadowsEnabled = settings.quality !== "low";
        appliedQuality = settings.quality;
      }
    }
  } else controller = readController([]);
  if (tac && currentView === "tactical") { tac.time += dt; updateTactical(dt); }
  fieldAudio.update(dt, settings.audio && !document.hidden, currentView === "tactical" ? tac : null, tac?.player);
  if (tac && currentView === "tactical" && !settings.reduceMotion) {
    const wi = { Rain: 0.65, Storm: 1, Snow: 0.75 }[tac.region.weather] ?? 0;
    gpu.setWeather(tac.region.weather.toLowerCase(), wi, (tac.region.wind || 10) * 1.2);
    gpu.frame(dt);
  }
  if (mode3d !== "2d" && world3d && tac && currentView === "tactical") {
    try { world3d.sync(tac, state, dt); }
    catch (err) {
      console.warn("3D rendering unavailable", err);
      mode3d = "2d"; $("#world3d")?.classList.add("hidden");
      canvas.style.visibility = "visible"; gpuCanvas.style.visibility = "visible";
      $("#btn-view3d").textContent = MODE3D_LABEL["2d"];
      syncPlayClass(); drawTactical(); tacStatus("3D rendering stopped. The tactical map remains available.");
    }
  }
  else if (currentView === "tactical") drawTactical();
  requestAnimationFrame(frame);
}

// tactical input
window.addEventListener("keydown", (e) => {
  const tag = (e.target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "select" || tag === "textarea") return;
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && currentView === "tactical") e.preventDefault();
  keys.add(k);
  if (k === "f" && tac && !e.repeat) toggleTruck();
  if (k === "q" && tac && !e.repeat) toggleWeapon();
  if (k === "g" && tac && !e.repeat) toggleAtlas();
  if (k === "v" && !e.repeat) cycleView3d();
  if (["1", "2", "3", "4", "5", "6"].includes(k)) { const ids = ["pistol", "assault", "marksman", "mg", "shotgun", "antitank"]; selectWeapon(ids[Number(k) - 1]); }
  if (k === "t" && !e.repeat) toggleGear("thermal");
  if (k === "n" && !e.repeat) toggleGear("nightVision");
  if (k === "c" && !e.repeat && tac && currentVehicle() && currentVehicle().kind !== "truck") { tac.station = "commander"; tac._vehKey = ""; recordAction(state, "leadership"); updateTacHud(); }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
function toggleTruck() {
  if (!tac || tac.finished) return;
  if (tac.atlas.piloted) { toggleAtlas(); return; }
  const p = tac.player;
  if (p.inVehicle) {
    const v = tac.motor[p.inVehicle];
    p.inVehicle = null; if (v) { v.vx = 0; v.vy = 0; }
    p.x = clamp((v?.x || p.x) + 55, 20, 940); p.y = clamp((v?.y || p.y) + 20, 20, 520);
    tacStatus("Dismounted. Vehicle stays parked here, damage and ammo kept.");
    tac._vehKey = ""; updateTacHud(); return;
  }
  if (p.inTruck) {
    p.inTruck = false; tac.truck.vx = 0; tac.truck.vy = 0;
    tacStatus("On foot."); tone(500, 0.06); tac._vehKey = ""; updateTacHud(); return;
  }
  const cands = [
    { obj: tac.truck, kind: "truck", d: Math.hypot(tac.truck.x - p.x, tac.truck.y - p.y), r: 85 },
    ...Object.values(tac.motor).map((obj) => ({ obj, kind: obj.kind, d: Math.hypot(obj.x - p.x, obj.y - p.y), r: 95 })),
  ].sort((a, b) => a.d - b.d);
  const near = cands[0];
  if (!near || near.d > near.r) { tacStatus(near?.kind === "heli" ? "Get close to a vehicle to enter." : "Get close to a vehicle (F) — truck by HQ, APC nearby, tank north, helicopter south-east."); return; }
  const v = near.obj;
  if (v.disabled) { tacStatus(`${v.name} is knocked out — repair it first (hold E beside it).`); return; }
  ensureCareer(state);
  const q = state.player.career.qualifications;
  if ((near.kind === "apc" || near.kind === "tank") && !q.includes("armor")) { radio("squad", `${v.name} needs Armoured Warfare qualification. Train for it in your Service Record — routesSecured ≥ 2.`); tacStatus("Not qualified for this vehicle yet."); return; }
  if (near.kind === "heli" && !q.includes("aviation")) { radio("squad", "Helicopter seat needs Aviation qualification — 2 recon surveys, then apply for the course in your Service Record."); tacStatus("Not qualified to fly yet."); return; }
  if (near.kind === "truck") p.inTruck = true; else p.inVehicle = near.kind;
  tac.station = "driver"; tac._vehKey = "";
  tacStatus(near.kind === "heli" ? "Airborne! Storms slow you; mud doesn't matter up here." : `In the ${v.name}. Interior stations bottom-right — driver, gunner, commander each do something real.`);
  radio("squad", near.kind === "heli" ? "Rotors turning — aviation active. Recon and medical points can be worked from the air." : `${v.name} rolling. Ammo and hull are tracked in the interior panel; HQ reloads you.`);
  tone(300, 0.08);
  updateTacHud();
}

$("#btn-truck").addEventListener("click", toggleTruck);
function renderLoadout() {
  const row = $("#loadout-row"); if (!row || !tac) return;
  ensureCareer(state);
  const c = state.player.career;
  const key = [c.rankIndex, c.qualifications.join(","), tac.weapon, tac.weaponId, Math.ceil(tac.rockets)].join("|");
  if (key === loadoutKey && row.childElementCount) return;
  loadoutKey = key;
  row.innerHTML = WEAPONS.map((w) => {
    const un = weaponUnlocked(w.def || w);
    const active = tac.weapon === "pulse" && tac.weaponId === w.id;
    const badge = w.id === "antitank" ? ` · loads ${tac.rockets}` : "";
    return `<button class="btn small loadout-opt ${active ? "primary" : ""}" data-weapon="${w.id}" ${un ? "" : "disabled"} title="${un ? esc(w.def?.desc || w.desc || "") : "Locked — earn the qualification (Service Record)"}">${active ? "● " : ""}${esc(w.name)}${badge} <span class="hint">[${w.id === "pistol" ? 1 : w.id === "assault" ? 2 : w.id === "marksman" ? 3 : w.id === "mg" ? 4 : w.id === "shotgun" ? 5 : 6}]</button>`;
  }).join("") + `<button class="btn small loadout-opt ${tac.weapon === "tool" ? "primary" : ""}" data-weapon="tool" title="Hold E / WORK to work points">Wrench (tool) [E]</button>`;
  row.querySelectorAll("[data-weapon]").forEach((b) => b.addEventListener("click", () => selectWeapon(b.dataset.weapon)));
}
$("#btn-kit")?.addEventListener("click", () => {
  const open = document.body.classList.toggle("kit-open");
  $("#btn-kit").setAttribute("aria-expanded", String(open));
});
$("#btn-weapon")?.addEventListener("click", toggleWeapon);
$("#btn-atlas")?.addEventListener("click", toggleAtlas);
{
  const bs = $("#btn-shoot");
  bs?.addEventListener("pointerdown", (e) => { e.preventDefault(); shootHold = true; if (tac?.weapon !== "pulse") toggleWeapon(); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => bs?.addEventListener(ev, () => (shootHold = false)));
}

// ---- 3D battlefield view (Three.js presentation layer over the same sim) ----
let mode3d = "2d"; // "2d" | "third" | "first" | "cinematic"
let world3d = null, World3DClass = null;
const MODES3D = ["2d", "third", "first", "cinematic"];
const MODE3D_LABEL = { "2d": "3D view: Off", third: "3D: Third-person", first: "3D: First-person", cinematic: "3D: Cinematic" };
async function ensureWorld3d() {
  if (world3d) { try { await world3d._initPromise; return world3d; } catch { return null; } }
  try {
    const mod = await import("../src3d/babylon/bundle.js");
    World3DClass = mod.World3D;
    world3d = new World3DClass($("#world3d"));
    await world3d._initPromise;
    return world3d;
  } catch (err) {
    world3d?.dispose(); world3d = null;
    showModal("3D view unavailable", `<p>The 3D layer could not start (${esc(err.message || err)}). The 2D tactical view remains fully playable.</p>`);
    return null;
  }
}
async function cycleView3d() {
  if (!tac && mode3d === "2d") { tacStatus("Deploy on an assignment first — then press V for the 3D battlefield."); return; }
  const next = MODES3D[(MODES3D.indexOf(mode3d) + 1) % MODES3D.length];
  const btn = $("#btn-view3d");
  if (next === "2d") {
    mode3d = "2d";
    $("#world3d")?.classList.add("hidden");
    canvas.style.visibility = "visible"; gpuCanvas.style.visibility = "visible";
    btn.textContent = MODE3D_LABEL[next];
    tacStatus("2D tactical view. Same war, flatter map. Press V anytime.");
    radio("squad", "Back to the 2D tactical canvas — the simulation never changed, only the camera.");
    syncPlayClass();
    return;
  }
  const w = await ensureWorld3d();
  if (!w) return;
  mode3d = next;
  $("#world3d")?.classList.remove("hidden");
  canvas.style.visibility = "hidden"; gpuCanvas.style.visibility = "hidden";
  w.setMode(next);
  try { if (tac) w.build(tac, state, ROAD_SEGS); }
  catch (err) {
    console.warn("3D scene construction failed", err);
    mode3d = "2d"; $("#world3d")?.classList.add("hidden");
    canvas.style.visibility = "visible"; gpuCanvas.style.visibility = "visible";
    if (btn) btn.textContent = MODE3D_LABEL["2d"];
    syncPlayClass(); tacStatus("3D scene unavailable. The tactical map remains available."); return;
  }
  w.setAuthoredMode(settings.assetMode === "authored");
  if (btn) btn.textContent = MODE3D_LABEL[next];
  tacStatus(next === "first" ? "FIRST-PERSON — drag to look, WASD moves, click/G fires your selected weapon. V cycles view."
    : next === "cinematic" ? "CINEMATIC camera — the squad, the mud, the weather, from outside. V to move on."
    : "THIRD-PERSON — drag to orbit, wheel to zoom. Your soldier's gait, kit and wounds are simulated live. V cycles view.");
  radio("squad", next === "first" ? "Through your own eyes now. Gloves, sleeves, emitter — all yours." : "3D battlefield live. Same ground truth, modelled world.");
  tone(520, 0.08);
  syncPlayClass();
}
$("#btn-view3d")?.addEventListener("click", () => { cycleView3d(); });
$("#btn-settings")?.addEventListener("click", () => showView("settings"));

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  mousePos = { x: (e.clientX - rect.left) * 960 / rect.width, y: (e.clientY - rect.top) * 540 / rect.height };
}
canvas.addEventListener("pointermove", canvasPoint);
canvas.addEventListener("pointerdown", (e) => { canvasPoint(e); if (tac?.weapon === "pulse") mouseFiring = true; });
window.addEventListener("pointerup", () => { mouseFiring = false; });
const workBtn = $("#btn-work");
workBtn.addEventListener("pointerdown", (e) => { e.preventDefault(); workHold = true; tone(700, 0.05); });
["pointerup", "pointerleave", "pointercancel"].forEach((ev) => workBtn.addEventListener(ev, () => (workHold = false)));
// joystick
const joy = $("#joystick"), nub = joy.querySelector(".joy-nub");
let joyActive = false;
function joyMove(e) {
  const rect = joy.getBoundingClientRect();
  let dx = e.clientX - (rect.left + rect.width / 2), dy = e.clientY - (rect.top + rect.height / 2);
  const max = rect.width / 2 - 8, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  nub.style.transform = `translate(${dx}px,${dy}px)`;
  joyVec = { x: dx / max, y: dy / max };
}
joy.addEventListener("pointerdown", (e) => { joyActive = true; joy.setPointerCapture(e.pointerId); joyMove(e); });
joy.addEventListener("pointermove", (e) => { if (joyActive) joyMove(e); });
["pointerup", "pointercancel"].forEach((ev) => joy.addEventListener(ev, () => { joyActive = false; joyVec = { x: 0, y: 0 }; nub.style.transform = ""; }));
canvas.addEventListener("keydown", (e) => { if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) e.preventDefault(); });

$("#squad-mode").addEventListener("click", () => {
  if (!tac) return;
  squadMode = squadMode === "follow" ? "hold" : squadMode === "hold" ? "assist" : "follow";
  if (squadMode === "hold") tac.holdPos = { x: tac.player.x, y: tac.player.y };
  $("#squad-mode").textContent = `Squad order: ${squadMode[0].toUpperCase()}${squadMode.slice(1)}`;
  recordAction(state, "squadOrder");
  radio("squad", squadMode === "hold" ? "Squad holding position." : squadMode === "assist" ? "Squad assisting at the work point and screening patrols." : "Squad following.");
});
$("#btn-rest").addEventListener("click", () => {
  state.player.fatigue = clamp(state.player.fatigue - 45);
  if (tac) { tac.atlas.piloted = false; tac.atlas.vx = 0; tac.atlas.vy = 0; tac.player.x = 70; tac.player.y = 455; tac.player.inTruck = false; tac.player.inVehicle = null; tac.player.vx = 0; tac.player.vy = 0; }
  save(); updateTacHud();
  radio("squad", "Rest at HQ. Fatigue eases; the world does not wait, but it also does not pile up unfairly.");
  tacStatus("Rested at HQ. Fatigue down.");
});
$("#btn-return").addEventListener("click", () => {
  if (tac && pointsDone() > 0 && !tac.done) completeTactical(true);
  else { showView("ops"); radio("squad", `${state.player.callsign} back in the Operations Room. Progress is saved.`); }
});

// ---------------- simulation loop ----------------
setInterval(() => {
  const ticked = syncClock();
  const events = pendingClockEvents.splice(0);
  events.slice(-2).forEach(t => radio("region", t));
  if (state.world?.pendingIncident && state.world.pendingIncident.id !== shownIncidentId) showIncidentModal(state.world.pendingIncident);
  if (pendingConclusion) {
    pendingConclusion = false;
    save(); renderAll();
    showModal(`${esc(state.outcome)} — debrief`, `<p>${esc(state.chronicle[0]?.text || "")}</p>
      <p>The world continues in recovery. Start the next operation to carry its current conditions forward.</p>`,
      "Begin next operation", () => startNextOperation());
    radio("command", `Operation concluded: ${state.outcome}. Recovery phase begins.`);
    tone(440, 0.2);
  }
  if (ticked) {
    save(); renderHeader(); renderCommand(); renderOps(); renderInspector(); renderGlobal(); renderChronicle();
    if (currentView === "map") renderMap();
  }
}, 700);

function startNextOperation() {
  tac = null; squadMode = "follow";
  state = beginNextOperation(state);
  selectedRegionId = state.player.lastRegionId || "vess";
  awayEvents = []; awayHours = 0;
  save(); renderAll(); showView("ops");
  radio("command", "New seven-day operation begins on the same persistent map. Previous chronicle archived, not erased.");
}

setInterval(save, 15000);

// ---------------- header / misc controls ----------------
$$(".speed-btn").forEach((b) => b.addEventListener("click", () => {
  syncClock();
  settings.speed = +b.dataset.speed; saveSettings(); applySettings();
  radio("command", settings.speed === 0 ? "World clock paused (your local pause — the campaign record is untouched)." : `World clock at ${settings.speed}×.`);
}));
$("#btn-briefing").addEventListener("click", () => showModal("Operation Lantern Bridge — briefing", briefingHTML(), state.assignments[0] ? "Deploy to recommended assignment" : null, () => state.assignments[0] && deployAssignment(state.assignments[0].id)));
$("#btn-continue").addEventListener("click", () => {
  if (tac) showView("tactical");
  else if (state.assignments[0]) deployAssignment(state.assignments[0].id);
  else showView("map");
});
$("#btn-newop").addEventListener("click", startNextOperation);
$("#save-callsign").addEventListener("click", () => {
  const v = $("#callsign").value.trim();
  if (v) { state.player.callsign = v; save(); renderHeader(); radio("squad", `Callsign updated: ${v}.`); }
});
$("#btn-save-now").addEventListener("click", () => { save(); tacStatus("Saved."); radio("squad", "Campaign saved."); });
function commandBtn(action, regionId) {
  const r = commandAction(state, action, regionId);
  if (!r.ok) { showModal("Command action unavailable", `<p>${esc(r.error)}</p>`); return; }
  save(); renderAll(); radio("command", r.summary); tone(620, 0.1);
  if (r.region) selectedRegionId = r.region.id;
}
$("#btn-accept-order")?.addEventListener("click", () => { if (state.assignments[0]) deployAssignment(state.assignments[0].id); });
$("#btn-priority")?.addEventListener("click", () => commandBtn("priority", selectedRegionId));
$("#btn-isr")?.addEventListener("click", () => commandBtn("isr"));
$("#btn-lift")?.addEventListener("click", () => commandBtn("lift"));
$("#btn-summit")?.addEventListener("click", () => commandBtn("summit"));
$("#chronicle-tasksonly").addEventListener("change", renderChronicle);
$("#export-chronicle").addEventListener("click", () => {
  const txt = [`WORLD WAR 4: THE WAR — War Chronicle`, `Exported ${new Date().toISOString()} · ${formatClock(state)}`, ""].concat(
    [...state.chronicle].reverse().map((c) => `[${fmtT(c.t)} · ${c.kind} · ${c.confidence}%] ${c.text}`)).join("\n");
  download("ww4-war-chronicle.txt", txt, "text/plain");
});
$("#btn-export-save").addEventListener("click", () => download("ww4-save.json", JSON.stringify(state, null, 2), "application/json"));
$("#btn-reset").addEventListener("click", () => {
  if (!confirm("Reset the campaign? The current persistent world will be replaced by a new seven-day operation. This cannot be undone.")) return;
  localStorage.removeItem(SAVE_KEY);
  tac = null; state = createCampaign(); selectedRegionId = "vess";
  save(); renderAll(); showView("ops");
  showModal("New operation", briefingHTML());
});
function download(name, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$("#country-search")?.addEventListener("input", renderCountryList);
$("#country-continent")?.addEventListener("change", renderCountryList);

// settings wiring
$("#set-assets")?.addEventListener("change", (e) => {
  settings.assetMode = e.target.value; saveSettings();
  if (world3d) world3d.setAuthoredMode(settings.assetMode === "authored");
  radio("squad", settings.assetMode === "authored" ? "Authored soldier model loading through the asset pipeline — procedural rig stands by as fallback." : "Procedural soldier rig active — reacts to wounds, aim and terrain.");
});
$("#set-3d")?.addEventListener("change", (e) => { settings.default3d = e.target.checked; saveSettings(); radio("squad", settings.default3d ? "Missions will start in third-person 3D. Press V anytime to change view." : "Missions will start in the 2D tactical view. Press V for 3D."); });
$("#set-quality")?.addEventListener("change", e => { settings.quality = e.target.value; saveSettings(); });
$("#set-text").addEventListener("change", (e) => { settings.text = e.target.value; saveSettings(); applySettings(); });
$("#set-contrast").addEventListener("change", (e) => { settings.contrast = e.target.checked; saveSettings(); applySettings(); });
$("#set-motion").addEventListener("change", (e) => { settings.reduceMotion = e.target.checked; saveSettings(); applySettings(); if (e.target.checked && gpuCanvas) gpuCanvas.style.display = "none"; });
$("#set-shake").addEventListener("change", (e) => { settings.shake = e.target.checked; saveSettings(); });
$("#set-audio").addEventListener("change", (e) => { settings.audio = e.target.checked; saveSettings(); applySettings(); if (settings.audio) { fieldAudio.unlock(); tone(660, 0.1); } });
window.addEventListener("pointerdown", () => { if (settings.audio) fieldAudio.unlock(); });
window.addEventListener("keydown", () => { if (settings.audio && !fieldAudio.ctx) fieldAudio.unlock(); });
$("#set-subtitles").addEventListener("change", (e) => { settings.subtitles = e.target.checked; saveSettings(); renderRadio(); });
$("#ch-squad").addEventListener("change", (e) => { settings.chSquad = e.target.checked; saveSettings(); });
$("#ch-region").addEventListener("change", (e) => { settings.chRegion = e.target.checked; saveSettings(); });
$("#ch-command").addEventListener("change", (e) => { settings.chCommand = e.target.checked; saveSettings(); });

// ---------------- boot ----------------
applySettings();
$("#callsign").value = state.player.callsign;
renderAll(); drawTactical(); renderRadio();
requestAnimationFrame((t) => { lastT = t; frame(t); });
radio("command", `${OP_NAME} — ${phaseName(state)}. ${state.assignments.length} assignments available.`);

if (state.outcome) {
  $("#btn-newop").classList.remove("hidden");
  showModal(`Welcome back — ${esc(state.outcome)}`, `<p>The operation concluded while the world kept its record. You are in the <b>Recovery Phase</b>:
    keep rebuilding, or begin the next operation on the same map.</p>${briefingHTML()}`,
    "Begin next operation", startNextOperation);
} else if (state.tacticalSession && state.player.status === "active") {
  deployAssignment(state.tacticalSession.assignment.id, state.tacticalSession);
} else if (awayHours >= 1 && awayEvents.length) {
  // Game-first: one radio line instead of a text wall; full record lives in HQ chronicle.
  radio("command", `While you were away (${awayHours} sim-hour(s)): ${awayEvents[awayEvents.length - 1] || "the line held."} Straight back to work — deploying you now.`);
  if (state.player.status === "active" && state.assignments[0]) deployAssignment(state.assignments[0].id);
} else {
  // Resume active campaigns directly on the ground, including older saves.
  if (state.player.status === "active" && state.assignments[0]) deployAssignment(state.assignments[0].id);
}
save();
