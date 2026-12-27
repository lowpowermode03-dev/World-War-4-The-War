// WORLD WAR 4: THE WAR — world equipment catalog (fictional simulation data).
// Entries use widely known vehicle *families* as archetypes with invented,
// abstract game indices (armour/mobility/firepower/sensors on a 0–100 scale).
// No technical specifications, no operating instructions: these numbers exist
// only to drive the simulation and the tactical layer.

const V = (id, name, kind, mode, operators, armor, mobility, firepower, sensors, crew, note) =>
  ({ id, name, kind, mode, operators, armor, mobility, firepower, sensors, crew, note });

export const VEHICLES = [
  // Main battle tanks
  V("m1-class","M1 Abrams-class MBT","Main Battle Tank","ground","United States & allies",88,62,90,70,4,"Heaviest ground armour in the catalog; slow to move, hard to stop."),
  V("leopard2-class","Leopard 2-class MBT","Main Battle Tank","ground","Germany & European operators",84,72,88,82,4,"Balanced protection, mobility and sights."),
  V("t90-class","T-90-class MBT","Main Battle Tank","ground","Russia & export operators",80,66,86,64,3,"Compact, low-profile battle tank archetype."),
  V("type99-class","Type 99-class MBT","Main Battle Tank","ground","China",82,64,87,74,4,"Heavyweight armoured thrust archetype."),
  V("merkava-class","Merkava-class MBT","Main Battle Tank","ground","Israel",92,55,88,80,4,"Maximum protection archetype; crew survivability first."),
  V("arjun-class","Arjun-class MBT","Main Battle Tank","ground","India",80,58,85,68,4,"Heavy Indian MBT archetype."),
  V("challenger2-class","Challenger 2-class MBT","Main Battle Tank","ground","United Kingdom & Oman",86,52,84,78,4,"Armour-first heavy tank archetype."),
  V("k2-class","K2 Black Panther-class MBT","Main Battle Tank","ground","South Korea & Poland",78,78,86,84,4,"Fast, sensor-rich modern tank archetype."),
  V("leclerc-class","Leclerc-class MBT","Main Battle Tank","ground","France & UAE",76,74,85,80,4,"Agile European MBT archetype."),
  V("alkhalid-class","Al-Khalid-class MBT","Main Battle Tank","ground","Pakistan",74,70,82,62,4,"Regional heavy armour archetype."),
  // Infantry fighting vehicles & carriers
  V("bradley-class","Bradley-class IFV","Infantry Fighting Vehicle","ground","United States & allies",62,70,78,76,3,"Carries a squad, fights alongside it."),
  V("boxer-class","Boxer-class IFV","Infantry Fighting Vehicle","ground","Germany, Netherlands, Australia & others",60,76,72,80,3,"Modular wheeled fighting vehicle archetype."),
  V("bmp3-class","BMP-3-class IFV","Infantry Fighting Vehicle","ground","Russia & export operators",55,72,76,60,3,"Light, amphibious-capable IFV archetype."),
  V("namer-class","Namer-class IFV","Infantry Fighting Vehicle","ground","Israel",84,60,74,74,3,"Protection-first infantry carrier archetype."),
  V("stryker-class","Stryker-class APC","Armoured Personnel Carrier","ground","United States & allies",52,84,58,70,3,"Fast wheeled carrier archetype — the tactical APC."),
  V("patria-class","Patria AMV-class APC","Armoured Personnel Carrier","ground","Finland & many operators",56,80,62,78,3,"Modular wheeled carrier archetype."),
  V("btr82-class","BTR-82-class APC","Armoured Personnel Carrier","ground","Russia & export operators",50,82,64,58,3,"Rugged eight-wheel carrier archetype."),
  // Fighters & strategic aviation (abstract air-campaign layer)
  V("f35-class","F-35-class Fighter","Fighter Aircraft","air","United States & partners",70,92,86,97,1,"Sensor-fusion stealth fighter archetype."),
  V("f16-class","F-16-class Fighter","Fighter Aircraft","air","United States & many operators",60,90,80,78,1,"Workhorse multirole fighter archetype."),
  V("su35-class","Su-35-class Fighter","Fighter Aircraft","air","Russia & operators",68,94,88,82,1,"Agile air-superiority fighter archetype."),
  V("j20-class","J-20-class Fighter","Fighter Aircraft","air","China",72,88,87,94,1,"Stealth fighter archetype."),
  V("rafale-class","Rafale-class Fighter","Fighter Aircraft","air","France & operators",66,90,85,90,1,"Omnirole fighter archetype."),
  V("eurofighter-class","Eurofighter-class Fighter","Fighter Aircraft","air","United Kingdom, Germany, Italy, Spain & others",62,95,83,86,1,"High-agility air-defence fighter archetype."),
  V("tejas-class","Tejas-class Fighter","Fighter Aircraft","air","India",58,88,76,76,1,"Lightweight national fighter archetype."),
  V("jf17-class","JF-17-class Fighter","Fighter Aircraft","air","Pakistan & operators",55,86,72,68,1,"Lightweight multirole fighter archetype."),
  V("strategic-bomber-class","Strategic Bomber-class","Strategic Bomber","strategic","United States, Russia & China",65,60,95,72,4,"Heavy strategic aviation (abstract sortie/blockade layer only)."),
  // Helicopters & drones
  V("apache-class","Apache-class Attack Helicopter","Attack Helicopter","air","United States & many operators",72,74,90,90,2,"Armoured tank-hunter archetype — the tactical helicopter."),
  V("mi28-class","Mi-28-class Attack Helicopter","Attack Helicopter","air","Russia & Algeria",74,72,88,78,2,"Armoured attack helicopter archetype."),
  V("blackhawk-class","Black Hawk-class Transport Helicopter","Transport Helicopter","air","United States & many operators",58,84,40,72,4,"Utility troop-lift archetype."),
  V("chinook-class","Chinook-class Heavy Helicopter","Transport Helicopter","air","United States & allies",60,72,35,70,4,"Heavy-lift helicopter archetype."),
  V("mq9-class","MQ-9-class Drone","Recon / Strike Drone","air","United States & partners",20,86,78,92,0,"Long-endurance sensor drone archetype."),
  V("bayraktar-class","Bayraktar-class Drone","Recon / Strike Drone","air","Türkiye & many operators",20,80,72,84,0,"Tactical armed-recon drone archetype."),
  V("wingloong-class","Wing Loong-class Drone","Recon / Strike Drone","air","China & export operators",20,82,76,86,0,"MALE drone archetype."),
  // Naval
  V("burke-class","Arleigh Burke-class Destroyer","Destroyer","naval","United States & allies",78,80,88,95,300,"Aegis-style fleet air-defence destroyer archetype."),
  V("type055-class","Type 055-class Destroyer","Destroyer","naval","China",80,78,90,94,300,"Large stealthy destroyer archetype."),
  V("kolkata-class","Kolkata-class Destroyer","Destroyer","naval","India",76,80,84,88,300,"Regional fleet destroyer archetype."),
  V("virginia-class","Virginia-class Submarine","Attack Submarine","naval","United States",85,72,86,92,130,"Quiet nuclear attack submarine archetype."),
  V("akula-class","Akula-class Submarine","Attack Submarine","naval","Russia",82,76,84,80,80,"Fast attack submarine archetype."),
  V("yuan-class","Yuan-class Submarine","Attack Submarine","naval","China",78,68,82,86,60,"Air-independent patrol submarine archetype."),
  V("scorpene-class","Scorpène-class Submarine","Attack Submarine","naval","France-designed; India, Brazil & others",74,64,80,82,50,"Conventional patrol submarine archetype."),
  // Artillery & air defence (abstract counter-battery / intercept layer)
  V("pzh2000-class","PzH 2000-class Artillery","Self-Propelled Artillery","ground","Germany & European operators",60,66,90,80,5,"Long-range mobile artillery archetype."),
  V("k9-class","K9-class Artillery","Self-Propelled Artillery","ground","South Korea, India, Poland & others",58,70,88,78,5,"Fast-shooting mobile artillery archetype."),
  V("plz05-class","PLZ-05-class Artillery","Self-Propelled Artillery","ground","China",60,64,89,76,5,"Heavy artillery archetype."),
  V("patriot-class","Patriot-class Air Defence","Air-Defence System","ground","United States & allies",45,55,85,92,8,"Long-range air-defence archetype (abstract intercepts)."),
  V("s400-class","S-400-class Air Defence","Air-Defence System","ground","Russia & operators",45,58,90,90,8,"Layered long-range air-defence archetype."),
  V("hq9-class","HQ-9-class Air Defence","Air-Defence System","ground","China & export operators",45,58,88,89,8,"Long-range air-defence archetype."),
  V("iron-dome-class","Iron Dome-class Point Defence","Air-Defence System","ground","Israel & allies",40,70,75,94,6,"Short-range rocket/mortar defence archetype (abstract)."),
  // Strategic transport & support
  V("c17-class","C-17-class Transport Aircraft","Transport Aircraft","strategic","United States & partners",62,78,30,80,6,"Heavy strategic airlift archetype."),
  V("c130-class","C-130-class Transport Aircraft","Transport Aircraft","strategic","Many operators worldwide",55,80,30,74,5,"Tactical airlift workhorse archetype."),
  V("il76-class","Il-76-class Transport Aircraft","Transport Aircraft","strategic","Russia & operators",58,76,32,72,6,"Heavy airlift archetype."),
  V("y20-class","Y-20-class Transport Aircraft","Transport Aircraft","strategic","China",58,76,30,78,6,"Heavy airlift archetype."),
  V("hemtt-class","HEMTT-class Logistics Truck","Logistics Vehicle","ground","United States & allies",45,76,10,55,2,"Heavy logistics truck archetype — fuel, cargo and the war's heartbeat."),
  V("engineer-vehicle-class","Armoured Engineer Vehicle-class","Engineer Vehicle","ground","Many operators",70,55,35,66,3,"Recovery, breaching and repair support archetype."),
];

export const VEHICLE_BY_ID = Object.fromEntries(VEHICLES.map((v) => [v.id, v]));
const byKind = (kind) => { const norm = (x) => String(x).replace(/-/g, " "); const nk = norm(kind); return VEHICLES.filter((v) => v.kind === kind || norm(v.kind) === nk || norm(v.name).includes(nk)); };

const MAJOR_INVENTORY = {
  "united-states": ["m1-class","bradley-class","stryker-class","f35-class","f16-class","apache-class","blackhawk-class","mq9-class","burke-class","virginia-class","patriot-class","c17-class","hemtt-class","strategic-bomber-class"],
  "russia": ["t90-class","bmp3-class","btr82-class","su35-class","mi28-class","akula-class","s400-class","il76-class","pzh2000-class"],
  "china": ["type99-class","type055-class","j20-class","yuan-class","hq9-class","y20-class","wingloong-class","plz05-class"],
  "india": ["arjun-class","bmp3-class","tejas-class","apache-class","scorpene-class","kolkata-class","k9-class","c130-class","mq9-class"],
  "israel": ["merkava-class","namer-class","iron-dome-class","f35-class","apache-class"],
  "iran": ["t90-class","bmp3-class","su35-class","bayraktar-class","patriot-class"],
  "united-kingdom": ["challenger2-class","boxer-class","eurofighter-class","apache-class","burke-class","patriot-class"],
  "france": ["leclerc-class","rafale-class","scorpene-class","strategic-bomber-class"],
  "pakistan": ["alkhalid-class","jf17-class","bayraktar-class","bmp3-class","patriot-class","c130-class"],
  "north-korea": ["t90-class","bmp3-class","mq9-class","pzh2000-class","hq9-class","il76-class"],
};

function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// A fictional national inventory profile: great powers field everything,
// regional powers a balanced spread, small states light vehicles, drones
// and point defence. Deterministic per country id.
export function equipmentProfileFor(country) {
  if (MAJOR_INVENTORY[country.id]) return [...MAJOR_INVENTORY[country.id]];
  const h = hashStr(country.id);
  const pick = (list, off) => list.length ? list[(h >>> off) % list.length].id : null;
  const tier = country.nuclear || country.pop > 80 ? "great" : country.pop > 20 ? "regional" : country.pop > 5 ? "standard" : "light";
  const out = new Set();
  const add = (x) => { if (x) out.add(x); };
  add(pick(byKind("Main Battle Tank"), 2));
  add(pick(byKind("Infantry Fighting Vehicle"), 4));
  add(pick(byKind("Armoured Personnel Carrier"), 6));
  add(pick(byKind("Logistics Vehicle"), 8));
  if (tier === "great") {
    add(pick(byKind("Fighter"), 3)); add(pick(byKind("Attack Helicopter"), 5));
    add(pick(byKind("Transport Helicopter"), 7)); add(pick(byKind("Drone"), 9));
    add(pick(byKind("Destroyer"), 10)); add(pick(byKind("Submarine"), 11));
    add(pick(byKind("Artillery"), 12)); add(pick(byKind("Air Defence"), 13));
    add(pick(byKind("Transport Aircraft"), 14));
  } else if (tier === "regional") {
    add(pick(byKind("Fighter"), 3)); add(pick(byKind("Transport Helicopter"), 7));
    add(pick(byKind("Drone"), 9)); add(pick(byKind("Artillery"), 12));
    add(pick(byKind("Air Defence"), 13)); add(pick(byKind("Transport Aircraft"), 14));
    if (h % 2) add(pick(byKind("Destroyer"), 10));
  } else if (tier === "standard") {
    add(pick(byKind("Transport Helicopter"), 7)); add(pick(byKind("Drone"), 9));
    add(pick(byKind("Air Defence"), 13));
    if (h % 3 === 0) add(pick(byKind("Artillery"), 12));
  } else {
    add(pick(byKind("Drone"), 9)); add(pick(byKind("Point Defence"), 15));
    add(pick(byKind("Engineer Vehicle"), 16));
  }
  return [...out];
}

// ---- Infantry weapons & gear (fictional pulse-era systems, game stats) ----
// damage/rate/heat/speed/life are arcade simulation values, not real data.
const W = (id, name, cls, damage, rate, heat, speed, life, pellets, unlock) =>
  ({ id, name, cls, damage, rate, heat, speed, life, pellets, unlock });

export const WEAPONS = [
  W("pistol","P9 Sidearm","Pistol",1,0.25,6,720,0.8,1,"basic"),
  W("assault","PC-7 Lantern Assault Pulse Rifle","Assault Rifle",1,0.12,9,690,1.1,1,"basic"),
  W("marksman","LR-9 Marksman Pulse Rifle","Sniper / Marksman Rifle",2,0.5,22,1000,1.7,1,"recon"),
  W("mg","MG-4 Suppressive Pulse Gun","Machine Gun",1,0.06,5,650,0.9,1,"infantry-corporal"),
  W("shotgun","SG-12 Scatter Pulse Gun","Combat Shotgun",1,0.8,18,540,0.38,5,"infantry"),
  W("antitank","AT-2 Portable Pulse Launcher","Anti-Armour Weapon",3,1.4,38,540,1.4,1,"armor"),
];
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

export const GEAR = [
  { id: "body-armour", name: "Ballistic Body Armour", note: "Reduces pulse damage taken. Standard issue." },
  { id: "night-vision", name: "Night-Vision Goggles", note: "Key N — pierces darkness, highlights threats. Recon qualification." },
  { id: "thermal-sight", name: "Thermal Sight", note: "Key T — warm signatures through fog and night. Recon qualification or armour rank." },
  { id: "radio", name: "Squad Radio", note: "Channel-filtered net with text alternatives. Standard issue." },
  { id: "medkit", name: "Field Medic Kit", note: "Faster fatigue recovery at aid points in your squad." },
];
