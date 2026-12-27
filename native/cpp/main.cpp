// Standalone test harness: g++ -std=c++17 -O2 -o mud_test native/cpp/main.cpp && ./mud_test
#include "mud_physics.hpp"
#include <cassert>
#include <cmath>
#include <cstdio>

static bool near(float a, float b, float eps = 1e-3f) { return std::fabs(a - b) < eps; }

int main() {
  using namespace ww4;
  MudField mud;
  mud.base = 0.1f;
  mud.patches.push_back({{200.f, 200.f}, 90.f, 60.f, 0.95f});

  // Depth: centre deepest, edge dry, far away = base only.
  assert(mud.sample(200.f, 200.f) > 0.9f);
  assert(mud.sample(290.f, 200.f) < 0.2f);
  assert(mud.sample(900.f, 500.f) == mud.base);
  // Traction ordering: road > dry grass > deep mud.
  assert(traction(0.f, true) > traction(0.1f, false));
  assert(traction(0.1f, false) > traction(0.95f, false));
  assert(near(traction(0.95f, false), 0.259f, 0.01f));

  // Same throttle, same time: road vehicle goes much further than mud vehicle.
  auto drive = [&](float depth, bool road) {
    Vehicle v; v.pos = {0.f, 0.f};
    for (int i = 0; i < 180; i++) stepVehicle(v, {1.f, 0.f}, 1.f / 60.f, 320.f, depth, road);
    return v;
  };
  Vehicle road = drive(0.f, true);
  Vehicle mire = drive(0.95f, false);
  assert(road.pos.x > mire.pos.x * 1.8f);
  assert(mire.pos.x > 120.f); // mud slows, does not freeze

  // Lateral slide: in mud, sideways velocity decays far slower (drift).
  auto slide = [&](float depth) {
    Vehicle v; v.vel = {0.f, 200.f};
    for (int i = 0; i < 60; i++) stepVehicle(v, {0.f, 0.f}, 1.f / 60.f, 320.f, depth, false);
    return v.vel.length();
  };
  assert(slide(0.95f) > slide(0.05f) * 1.5f);

  // Bogging: deep mud + full throttle + low speed accumulates, then recovery.
  Vehicle stuck; stuck.pos = {200.f, 200.f};
  for (int i = 0; i < 240; i++) stepVehicle(stuck, {1.f, 0.f}, 1.f / 60.f, 320.f, 0.97f, false);
  assert(stuck.bogged > 2.0f);
  // Atlas walker in the same bog: legs bridge it, never bogs.
  Vehicle atlas; atlas.inAtlasMode = true; atlas.pos = {200.f, 200.f};
  for (int i = 0; i < 240; i++) stepVehicle(atlas, {1.f, 0.f}, 1.f / 60.f, 130.f, 0.97f, false);
  assert(atlas.bogged == 0.f);
  assert(atlas.pos.x > stuck.pos.x);

  // Pulse bolts arc under (fictional) gravity and expire.
  Pulse p; p.pos = {0.f, 0.f}; p.vel = {400.f, -60.f};
  float vy0 = p.vel.y;
  for (int i = 0; i < 30; i++) stepPulse(p, 1.f / 60.f);
  assert(p.vel.y > vy0);
  assert(p.life > 0.f && p.pos.x > 150.f);

  std::printf("C++ mud/pulse physics: all assertions passed "
              "(road %.0fpx vs mud %.0fpx in 3s; atlas bog=%.1f)\n",
              road.pos.x, mire.pos.x, atlas.bogged);
  return 0;
}
