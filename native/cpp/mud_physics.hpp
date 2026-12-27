// WORLD WAR 4: THE WAR — native mud / vehicle / pulse physics core (C++17).
// Header-only, no dependencies. The SAME algorithms are mirrored in
// src/physics.js (browser prototype) and native/rust/ (Rust port), so the
// Three.js/WebGPU production build can link this core directly while the
// browser game proves the gameplay with the JS mirror.
// All projectiles are fictional pulse bolts — pure kinematics, no ballistics data.
#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace ww4 {

struct Vec2 {
  float x = 0.f, y = 0.f;
  Vec2 operator+(const Vec2& o) const { return {x + o.x, y + o.y}; }
  Vec2 operator-(const Vec2& o) const { return {x - o.x, y - o.y}; }
  Vec2 operator*(float s) const { return {x * s, y * s}; }
  Vec2& operator+=(const Vec2& o) { x += o.x; y += o.y; return *this; }
  float length() const { return std::sqrt(x * x + y * y); }
  Vec2 normalized() const { float l = length(); return l > 1e-6f ? Vec2{x / l, y / l} : Vec2{0.f, 0.f}; }
};

struct MudPatch { Vec2 center; float rx = 60.f, ry = 40.f, depth = 0.8f; };

// Wet-earth field: base saturation plus elliptical deep patches.
struct MudField {
  float base = 0.15f;
  std::vector<MudPatch> patches;
  // Returns 0 (dry) .. 1 (axle-deep).
  float sample(float x, float y) const {
    float d = base;
    for (const auto& p : patches) {
      float qx = (x - p.center.x) / p.rx, qy = (y - p.center.y) / p.ry;
      float q = qx * qx + qy * qy;
      if (q < 1.f) d = std::max(d, p.depth * std::pow(1.f - q, 0.7f));
    }
    return std::clamp(d, 0.f, 1.f);
  }
};

// Traction multiplier: road = 1, deep mud bottoms out at 0.22.
inline float traction(float mudDepth, bool onRoad) {
  if (onRoad) return 1.f;
  return std::clamp(1.f - mudDepth * 0.78f, 0.22f, 1.f);
}

struct Vehicle {
  Vec2 pos{}, vel{};
  float heading = 0.f;
  float bogged = 0.f; // seconds spent axle-deep and trying to move
  bool inAtlasMode = false; // huge walkers shrug mud off (legs spread the load)
};

// One fixed-step vehicle integration.
// input: desired direction, magnitude 0..1 (the throttle stick).
// Grip blends velocity toward the desired velocity: low grip = slide.
// Bogging builds when depth is high, speed is low and throttle is applied.
inline void stepVehicle(Vehicle& v, Vec2 input, float dt, float maxSpeed,
                        float mudDepth, bool onRoad) {
  float inLen = input.length();
  if (inLen > 1.f) input = input.normalized();
  float tr = traction(mudDepth, onRoad);
  if (v.inAtlasMode) tr = std::clamp(tr * 0.35f + 0.65f, 0.f, 1.f); // legs bridge the mud
  float driveScale = 0.15f + 0.85f * tr * tr; // deep mud steals most of the drive
  Vec2 desired = input * (maxSpeed * driveScale);
  float grip = 1.2f + tr * 5.5f; // per-second velocity convergence
  float k = std::min(1.f, grip * dt);
  v.vel = v.vel + (desired - v.vel) * k;
  v.pos += v.vel * dt;
  if (v.vel.length() > 8.f) v.heading = std::atan2(v.vel.y, v.vel.x);
  bool straining = inLen > 0.25f && v.vel.length() < maxSpeed * 0.35f;
  if (!v.inAtlasMode && mudDepth > 0.62f && straining) v.bogged += dt;
  else if (inLen < 0.25f || mudDepth <= 0.62f) v.bogged = std::max(0.f, v.bogged - dt * 0.5f);
  if (v.bogged > 2.5f && inLen > 0.25f) { // axle-deep: wheels just churn
    v.vel = v.vel * (1.f - std::min(1.f, 2.5f * dt));
  }
}

// Fictional pulse-bolt kinematics (gravity arc + drag). Pure game physics.
struct Pulse { Vec2 pos{}, vel{}; float life = 1.2f; };
inline void stepPulse(Pulse& p, float dt, float gravity = 140.f) {
  p.vel.y += gravity * dt;
  p.vel = p.vel * (1.f - std::min(1.f, 0.12f * dt));
  p.pos += p.vel * dt;
  p.life -= dt;
}

} // namespace ww4
