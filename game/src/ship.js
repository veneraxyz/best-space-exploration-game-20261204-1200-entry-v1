// ship.js — one job: the ship's motion. Thrust, drift, turning,
// autopilot steering, and the engine trail. It spends fuel via resources.
import { SHIP, TUNE, WORLD } from './config.js';

export function createShip() {
  return {
    x: SHIP.startX,
    y: SHIP.startY,
    vx: 0,
    vy: 0,
    angle: SHIP.startAngle,
    thrusting: false,
    thrustBoost: 1, // survey bonuses (Helium-3) multiply thrust
    trail: [], // {x, y, life}
    target: null, // autopilot target {x, y, label} or null
    docked: false,
  };
}

function clampSpeed(ship) {
  const s = Math.hypot(ship.vx, ship.vy);
  if (s > TUNE.maxSpeed) {
    ship.vx = (ship.vx / s) * TUNE.maxSpeed;
    ship.vy = (ship.vy / s) * TUNE.maxSpeed;
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepShip(ship, input, dt, resources) {
  if (ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    return;
  }
  const turnLeft = input.keys.has('ArrowLeft') || input.keys.has('KeyA');
  const turnRight = input.keys.has('ArrowRight') || input.keys.has('KeyD');
  const thrustKey = input.keys.has('ArrowUp') || input.keys.has('KeyW');
  const brakeKey = input.keys.has('ArrowDown') || input.keys.has('KeyS');
  const cancelKey = input.keys.has('KeyX');

  // S (brake) or X hands the ship back to manual control: cancel autopilot.
  if ((brakeKey || cancelKey) && ship.target) ship.target = null;

  // Autopilot: steer toward the clicked target, thrust until close.
  // Cruise slower than manual top speed and ease off as we near the
  // target so the ship arrives slow, not hot.
  let autoThrust = false;
  let wantSpeed = TUNE.maxSpeed;
  if (ship.target) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const diff = wrapAngle(want - ship.angle);
    ship.angle += Math.max(-TUNE.turnRate * dt, Math.min(TUNE.turnRate * dt, diff));
    const speed = Math.hypot(ship.vx, ship.vy);
    wantSpeed = Math.max(45, Math.min(220, dist * 0.6));
    if (Math.abs(diff) < 0.5 && dist > 90 && speed < wantSpeed) autoThrust = true;
    if (dist < 90 || resources.fuel <= 0) {
      ship.target = null;
      autoThrust = false;
    }
  } else {
    if (turnLeft) ship.angle -= TUNE.turnRate * dt;
    if (turnRight) ship.angle += TUNE.turnRate * dt;
  }

  const thrusting = (thrustKey || autoThrust) && resources.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * TUNE.thrustAccel * (ship.thrustBoost || 1) * dt;
    ship.vy += Math.sin(ship.angle) * TUNE.thrustAccel * (ship.thrustBoost || 1) * dt;
    resources.fuel = Math.max(0, resources.fuel - TUNE.thrustFuelPerSec * dt);
    const tx = ship.x - Math.cos(ship.angle) * 16;
    const ty = ship.y - Math.sin(ship.angle) * 16;
    ship.trail.push({ x: tx, y: ty, life: 0.55 });
  }
  // Near an autopilot target, shed speed instead of coasting in hot.
  if (ship.target) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > wantSpeed * 1.1) {
      const f = Math.max(0, 1 - 1.6 * dt);
      ship.vx *= f;
      ship.vy *= f;
    }
  }
  if (brakeKey) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
  }
  // Gentle drag so the ship always settles; space is kind here.
  const dragF = Math.max(0, 1 - TUNE.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft world edge: bounce back instead of vanishing.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.w - 60) { ship.x = WORLD.w - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.h - 60) { ship.y = WORLD.h - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }

  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
