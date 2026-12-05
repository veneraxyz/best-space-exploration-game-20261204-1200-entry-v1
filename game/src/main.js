// main.js — one job: run the game. The loop, the interactions
// (scan / mine / dock / chart), and the win and stranded states.
import { SHIP, TUNE, WORLD } from './config.js';
import { buildWorld, chartableCount, distanceToStation, nearestBody, nearestRock } from './world.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createResources, applySiteBonus, missionScore, refuelCost, sellOreValue, solClock } from './resources.js';
import { addLog, createLog } from './log.js';
import { attachInput, consumeClick, consumePress } from './input.js';
import { draw } from './render.js';
import { sfxClick, sfxDiscover, sfxDock, sfxMine, sfxScan, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  world: buildWorld(),
  ship: createShip(),
  resources: createResources(),
  log: createLog(),
  banners: [], // {text, color, life}
  mapOpen: false,
  won: false,
  stranded: false,
  mineCooldown: 0,
  dockCooldown: 0,
  dockButtons: [],
};
const input = attachInput(canvas);

addLog(G.log, 'info', `${SHIP.name} departed Port Meridian. Chart the Reach.`, solClock(G.resources));

function banner(text, color = '#8dff9e', life = 3.2) {
  G.banners.push({ text, color, life });
}

function screenToWorld(px, py) {
  const camX = Math.max(0, Math.min(WORLD.w - 1280, G.ship.x - 640));
  const camY = Math.max(0, Math.min(WORLD.h - 720, G.ship.y - 360));
  return { x: px + camX, y: py + camY };
}

function doScan() {
  const b = nearestBody(G.world, G.ship.x, G.ship.y, TUNE.scanRange);
  if (!b) {
    banner('Nothing in scan range — fly closer', '#ffb347', 1.8);
    return;
  }
  if (G.resources.fuel < TUNE.scanFuel) {
    banner('Not enough fuel to scan', '#ff5a4d', 1.8);
    return;
  }
  G.resources.fuel -= TUNE.scanFuel;
  b.scanFlash = 1.2;
  sfxScan();
  if (b.scanned) {
    addLog(G.log, 'scan', `Re-scanned ${b.name}: ${b.blurb}`, solClock(G.resources));
    banner(`${b.name} — already charted`, '#ffffff', 1.8);
    return;
  }
  b.scanned = true;
  G.resources.charted++;
  G.world.charted++;
  sfxDiscover();
  const bonusText = applySiteBonus(G.resources, G.ship, b.bonus);
  const found = `Charted ${b.name} — ${b.resource}. ${b.blurb}` + (bonusText ? ` ${bonusText}.` : '');
  addLog(G.log, 'scan', found, solClock(G.resources));
  banner(`✦ DISCOVERED: ${b.name} — ${b.resource}` + (bonusText ? ` · ${bonusText}` : ''), '#8dff9e');
  if (G.resources.charted >= chartableCount(G.world)) {
    G.won = true;
    addLog(G.log, 'win', `The Reach is fully charted. Final score ${missionScore(G.resources)}.`, solClock(G.resources));
    banner('★ THE REACH IS CHARTED ★', '#ffd94d', 4);
  }
}

function doMine() {
  const hit = nearestRock(G.world, G.ship.x, G.ship.y, TUNE.mineRange);
  if (!hit) {
    banner('No rock in mining range — fly into a belt', '#ffb347', 1.8);
    return;
  }
  if (G.mineCooldown > 0) return;
  if (G.resources.fuel < TUNE.mineFuel) {
    banner('Not enough fuel to mine', '#ff5a4d', 1.8);
    return;
  }
  G.mineCooldown = 1.2;
  G.resources.fuel -= TUNE.mineFuel;
  const take = Math.min(hit.rock.ore, 6 + Math.floor(Math.random() * 9));
  hit.rock.ore -= take;
  G.resources.ore += take;
  G.resources.mined += take;
  sfxMine();
  addLog(G.log, 'mine', `Mined ${take} ore at ${hit.field.name} (${hit.rock.ore} left in this rock).`, solClock(G.resources));
  banner(`+${take} ORE — ${hit.field.name}`, '#ffd94d', 1.6);
}

function tryDock() {
  if (G.dockCooldown > 0) return;
  const d = distanceToStation(G.world, G.ship.x, G.ship.y);
  if (d <= TUNE.dockRange && shipSpeed(G.ship) < 120) {
    G.ship.docked = true;
    G.ship.target = null;
    sfxDock();
    addLog(G.log, 'dock', 'Docked at Port Meridian.', solClock(G.resources));
  }
}

function dockAction(action) {
  const r = G.resources;
  if (action === 'refuel') {
    const cost = refuelCost(r);
    if (r.fuel >= TUNE.fuelMax || r.credits < cost) return;
    r.credits -= cost;
    r.fuel = TUNE.fuelMax;
    sfxDock();
    addLog(G.log, 'dock', `Refuelled to full for ${cost} cr.`, solClock(G.resources));
  } else if (action === 'sell') {
    if (r.ore <= 0) return;
    const v = sellOreValue(r);
    r.credits += v;
    addLog(G.log, 'dock', `Sold ${r.ore} ore for ${v} cr.`, solClock(G.resources));
    r.ore = 0;
    sfxClick();
  } else if (action === 'undock') {
    G.ship.docked = false;
    G.ship.y = G.world.station.y + G.world.station.r + 280;
    G.ship.vx = 0;
    G.ship.vy = 60;
    G.dockCooldown = 3; // grace so the ship clears the dock ring
    sfxClick();
    addLog(G.log, 'dock', 'Undocked. The Reach waits.', solClock(G.resources));
  }
}

function handleClick(click) {
  unlockAudio();
  if (G.won || G.stranded) return;
  if (G.ship.docked) {
    for (const b of G.dockButtons) {
      if (b.enabled && click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        dockAction(b.action);
        return;
      }
    }
    return;
  }
  if (G.mapOpen) {
    // Click a marker on the star chart to set course.
    const ox = 90;
    const oy = 130;
    const sx = 1100 / WORLD.w;
    const sy = 520 / WORLD.h;
    let best = null;
    let bestD = 40;
    const targets = [
      ...G.world.bodies.map((b) => ({ x: b.x, y: b.y, label: b.name })),
      { x: G.world.station.x, y: G.world.station.y, label: G.world.station.name },
    ];
    for (const t of targets) {
      const d = Math.hypot(ox + t.x * sx - click.x, oy + t.y * sy - click.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (best) {
      G.ship.target = best;
      G.mapOpen = false;
      sfxClick();
      banner(`Course set: ${best.label}`, '#bfe9ff', 1.6);
    }
    return;
  }
  const w = screenToWorld(click.x, click.y);
  // Clicking a body nearby scans it; clicking anywhere else sets a course.
  const b = nearestBody(G.world, w.x, w.y, 60);
  if (b && Math.hypot(b.x - G.ship.x, b.y - G.ship.y) - b.r <= TUNE.scanRange) {
    doScan();
    return;
  }
  const dStation = Math.hypot(G.world.station.x - w.x, G.world.station.y - w.y);
  if (dStation < G.world.station.r + 30) {
    G.ship.target = { x: G.world.station.x, y: G.world.station.y + G.world.station.r + 90, label: G.world.station.name };
  } else if (b) {
    G.ship.target = { x: b.x, y: b.y, label: b.name };
  } else {
    G.ship.target = { x: w.x, y: w.y, label: 'waypoint' };
  }
  sfxClick();
}

function resetGame() {
  G.world = buildWorld();
  G.ship = createShip();
  G.resources = createResources();
  G.log = createLog();
  G.banners = [];
  G.mapOpen = false;
  G.won = false;
  G.stranded = false;
  G.mineCooldown = 0;
  G.dockCooldown = 0;
  addLog(G.log, 'info', `${SHIP.name} departed Port Meridian. Chart the Reach.`, solClock(G.resources));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;

  if (consumePress(input, 'KeyR') && (G.won || G.stranded)) resetGame();
  if (!G.won && !G.stranded) {
    if (consumePress(input, 'KeyM')) {
      G.mapOpen = !G.mapOpen;
      sfxClick();
    }
    if (consumePress(input, 'KeyE')) doScan();
    if (consumePress(input, 'KeyF')) doMine();
    let click;
    while ((click = consumeClick(input))) handleClick(click);
    if (!G.ship.docked && !G.mapOpen) {
      stepShip(G.ship, input, dt, G.resources);
      G.resources.elapsed += dt;
    }
    if (G.mineCooldown > 0) G.mineCooldown -= dt;
    if (G.dockCooldown > 0) G.dockCooldown -= dt;
    for (const b of G.world.bodies) if (b.scanFlash > 0) b.scanFlash -= dt;
    for (const b of G.banners) b.life -= dt;
    G.banners = G.banners.filter((b) => b.life > 0);
    if (!G.ship.docked && !G.ship.target) tryDock(); // never hijack an autopilot course
    if (G.resources.fuel <= 0 && shipSpeed(G.ship) < 25 && !G.ship.docked && !G.won) {
      G.stranded = true;
      addLog(G.log, 'info', 'Out of fuel — adrift.', solClock(G.resources));
    }
    // Dock panel keys.
    if (G.ship.docked) {
      if (consumePress(input, 'Digit1')) dockAction('refuel');
      if (consumePress(input, 'Digit2')) dockAction('sell');
      if (consumePress(input, 'Digit3')) dockAction('undock');
    }
  } else {
    // Drain queued clicks so they do not fire after a restart.
    while (consumeClick(input)) {}
  }

  draw(ctx, G, t);
  requestAnimationFrame(frame);
}

// Handle for play-testing and screenshots (read-only state + staging).
window.__starfall = { G, input, doScan, doMine, resetGame };
requestAnimationFrame(frame);
