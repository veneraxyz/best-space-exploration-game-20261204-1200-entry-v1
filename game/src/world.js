// world.js — one job: build the Reach from the config — starfield,
// chartable bodies, asteroid rocks — and keep their per-run state.
import { BODIES, FIELDS, NEBULAE, STATION, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

export function buildWorld(seed = 20261204) {
  const rng = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: rng() * WORLD.w,
      y: rng() * WORLD.h,
      r: range(rng, 0.5, 2.1),
      tw: range(rng, 0.5, 2.5), // twinkle speed
      warm: rng() < 0.22,
    });
  }
  const bodies = BODIES.map((b) => ({
    ...b,
    scanned: false,
    scanFlash: 0, // seconds left on the scan-ring animation
  }));
  const fields = FIELDS.map((f) => {
    const rocks = [];
    for (let i = 0; i < f.rocks; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * f.r;
      rocks.push({
        x: f.x + Math.cos(a) * d,
        y: f.y + Math.sin(a) * d,
        r: range(rng, 9, 22),
        ore: Math.floor(range(rng, 6, 15)),
        spin: range(rng, -0.4, 0.4),
        angle: rng() * Math.PI * 2,
      });
    }
    return { ...f, rocks };
  });
  return {
    seed,
    stars,
    bodies,
    fields,
    nebulae: NEBULAE,
    station: { ...STATION },
    charted: 0,
  };
}

export function chartableCount(world) {
  return world.bodies.length;
}

export function nearestBody(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const b of world.bodies) {
    const d = Math.hypot(b.x - x, b.y - y) - b.r;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function nearestRock(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  let bestField = null;
  for (const f of world.fields) {
    for (const r of f.rocks) {
      if (r.ore <= 0) continue;
      const d = Math.hypot(r.x - x, r.y - y) - r.r;
      if (d < bestD) {
        bestD = d;
        best = r;
        bestField = f;
      }
    }
  }
  return best ? { rock: best, field: bestField, dist: bestD } : null;
}

export function distanceToStation(world, x, y) {
  return Math.hypot(world.station.x - x, world.station.y - y) - world.station.r;
}
