import assert from "node:assert/strict";
import {
  SURFACES, createTrackedVehicle, stepTrackedVehicle, armorFacing, resolveVehicleHit,
  createAircraft, stepAircraft, createHelicopter, stepHelicopter,
  createNavalUnit, stepNavalUnit, createCombinedArmsWorld, stepCombinedArmsWorld,
  assessCombinedArmsReadiness,
} from "../src/combined-arms.js";

const road = createTrackedVehicle({ surface: "road" });
const mud = createTrackedVehicle({ surface: "mud" });
for (let i=0;i<120;i++) {
  stepTrackedVehicle(road,{throttle:1,steering:0.15},1/60);
  stepTrackedVehicle(mud,{throttle:1,steering:0.15},1/60);
}
assert.ok(road.speed > mud.speed, "road traction exceeds mud");
assert.ok(Number.isFinite(road.x) && Number.isFinite(road.heading), "tracked movement remains finite");
assert.equal(SURFACES.rubble.dust > SURFACES.road.dust,true);
const target=createTrackedVehicle({x:0,z:0,heading:0});
assert.equal(armorFacing(0,-10,target),"rear");
assert.equal(armorFacing(0,10,target),"front");
const hit=resolveVehicleHit(target,{zone:"side",gameForce:50,randomFactor:0.5});
assert.ok(hit.damage>0 && target.health<100,"abstract armor damage applies");
assert.ok(target.mobility<100,"side damage can affect mobility");

const jet=createAircraft({y:1000,forwardSpeed:120});
for(let i=0;i<120;i++) stepAircraft(jet,{throttle:0.8,pitch:0.1,roll:0.2},1/60);
assert.ok(jet.forwardSpeed>120 && jet.y>0 && Number.isFinite(jet.heading),"aircraft responds to controls");
const heli=createHelicopter();
for(let i=0;i<120;i++) stepHelicopter(heli,{collective:0.8,cyclicForward:0.2},1/60);
assert.ok(heli.y>0 && Number.isFinite(heli.x),"helicopter lift and translation");
const ship=createNavalUnit();
for(let i=0;i<120;i++) stepNavalUnit(ship,{throttle:0.8,rudder:0.2},1/60);
assert.ok(ship.speed>0 && Number.isFinite(ship.heading),"naval movement");

const world=createCombinedArmsWorld();
world.vehicles.push(createTrackedVehicle({controls:{throttle:1}}));
world.aircraft.push(createAircraft({controls:{throttle:0.8}}));
world.helicopters.push(createHelicopter({controls:{collective:0.8}}));
world.naval.push(createNavalUnit({controls:{throttle:0.5}}));
for(let i=0;i<30;i++) stepCombinedArmsWorld(world,1/60);
const readiness=assessCombinedArmsReadiness(world);
assert.equal(readiness.groundReady,1);
assert.equal(readiness.airReady,1);
assert.equal(readiness.rotaryReady,1);
assert.equal(readiness.navalReady,1);
console.log("combined-arms smoke tests: all passed");
