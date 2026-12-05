// render.js — one job: draw everything. Space, bodies, ship, HUD,
// discovery log, minimap, dock panel, banners, and the star chart.
// It reads state; it never changes it.
import { TUNE, WORLD } from './config.js';
import { missionScore, refuelCost, sellOreValue, solClock } from './resources.js';
import { logKindLabel } from './log.js';
import { shipSpeed } from './ship.js';

const W = 1280;
const H = 720;

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6,14,26,${alpha})`;
  ctx.strokeStyle = 'rgba(120,190,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x, y, w, h);
}

function drawStars(ctx, cam, world, t) {
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.x);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, cam, world) {
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > W + n.r || sy < -n.r || sy > H + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, cam, t) {
  const sx = WORLD.starX - cam.x;
  const sy = WORLD.starY - cam.y;
  const pulse = 1 + 0.02 * Math.sin(t * 0.8);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 240 * pulse);
  g.addColorStop(0, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.12, 'rgba(255,210,120,0.55)');
  g.addColorStop(0.4, 'rgba(255,160,60,0.16)');
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, 240 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERIDIAN', sx + 36, sy - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('G-type star', sx + 36, sy + 8);
}

function drawBody(ctx, cam, b, t) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  if (sx < -220 || sx > W + 220 || sy < -220 || sy > H + 220) return;
  if (b.kind === 'derelict') {
    drawWreck(ctx, sx, sy, b, t);
  } else if (b.kind === 'anomaly') {
    drawSignal(ctx, sx, sy, b, t);
  } else {
    drawPlanet(ctx, sx, sy, b, t);
  }
  // Label + charted tick, clamped so neither line clips off-screen
  // when the body sits near a camera edge. Bodies whose disc is fully
  // off-screen get no label at all (otherwise a clamped label peeks
  // in from the edge for a body the player cannot see).
  const discVisible = sx + b.r >= 0 && sx - b.r <= W && sy + b.r >= 0 && sy - b.r <= H;
  if (discVisible) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const nameText = `${b.scanned ? '✓ ' : ''}${b.name}`;
    const nameW = ctx.measureText(nameText).width;
    const lx = Math.max(nameW / 2 + 8, Math.min(W - nameW / 2 - 8, sx));
    const nameY = Math.max(16, sy - b.r - 10);
    ctx.fillStyle = b.scanned ? '#8dff9e' : '#ffffff';
    ctx.fillText(nameText, lx, nameY);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    const sub = b.scanned ? `${b.resource} — charted` : 'unscanned';
    const subW = ctx.measureText(sub).width;
    const slx = Math.max(subW / 2 + 8, Math.min(W - subW / 2 - 8, sx));
    const subY = Math.max(nameY + 16, Math.min(H - 10, sy + b.r + 16));
    ctx.fillText(sub, slx, subY);
  }
  // Scan ring animation.
  if (b.scanFlash > 0) {
    const p = 1 - b.scanFlash / 1.2;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#8dff9e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, b.r + p * 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// A wreck is a broken hull, not a planet: long spine, snapped spar,
// dead panels, one blinking distress light.
function drawWreck(ctx, sx, sy, b, t) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.5 + 0.05 * Math.sin(t * 0.4));
  ctx.fillStyle = '#aeb9c6';
  ctx.strokeStyle = '#5d6b7c';
  ctx.lineWidth = 1.5;
  // Main hull: two hull segments with a gap where it broke.
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-2, -3);
  ctx.lineTo(-6, 2);
  ctx.lineTo(-34, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8, -7);
  ctx.lineTo(34, -4);
  ctx.lineTo(30, 6);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Snapped solar spar, drifting at an angle.
  ctx.strokeStyle = '#7c8a9a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, -14);
  ctx.lineTo(12, -30);
  ctx.stroke();
  ctx.fillStyle = '#2c4a66';
  ctx.fillRect(8, -34, 16, 7);
  // Dead engine block + hull stripe.
  ctx.fillStyle = '#7c8a9a';
  ctx.fillRect(-40, -2, 7, 4);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(-30, -1, 20, 2);
  // Blinking distress light.
  ctx.fillStyle = `rgba(255,80,60,${0.5 + 0.4 * Math.sin(t * 3)})`;
  ctx.beginPath();
  ctx.arc(26, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Faint debris ring so the site reads at range.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = b.atmo;
  ctx.setLineDash([3, 9]);
  ctx.beginPath();
  ctx.arc(sx, sy, b.r + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// An anomaly is a signal, not a rock: concentric signal rings around
// a bright core, no planet disc.
function drawSignal(ctx, sx, sy, b, t) {
  ctx.save();
  ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 2);
  ctx.strokeStyle = b.atmo;
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(sx, sy, b.r + i * 14, t * 0.3 + i, t * 0.3 + i + 4.2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#efe4ff';
  ctx.shadowColor = b.atmo;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(sx, sy, 5 + Math.sin(t * 2) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlanet(ctx, sx, sy, b, t) {
  const g = ctx.createRadialGradient(sx - b.r * 0.35, sy - b.r * 0.35, b.r * 0.1, sx, sy, b.r);
  g.addColorStop(0, b.atmo);
  g.addColorStop(0.45, b.color);
  g.addColorStop(1, '#0a0f1e');
  ctx.save();
  ctx.shadowColor = b.atmo;
  ctx.shadowBlur = 22;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // One distinguishing mark per planet type, so types read at a glance.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
  ctx.clip();
  if (b.id === 'thale') {
    // Cloud bands.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 7;
    for (const [dy, w] of [[-b.r * 0.45, 3.2], [0, 2.6], [b.r * 0.45, 3.4]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + dy, b.r * 0.95, b.r * 0.16, w, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (b.id === 'kestrel') {
    // Rust canyon streaks.
    ctx.strokeStyle = 'rgba(60,25,5,0.55)';
    ctx.lineWidth = 4;
    for (const [dy, tilt] of [[-b.r * 0.4, 0.4], [0, -0.3], [b.r * 0.45, 0.5]]) {
      ctx.beginPath();
      ctx.moveTo(sx - b.r * 0.8, sy + dy);
      ctx.lineTo(sx + b.r * 0.8, sy + dy + tilt * b.r);
      ctx.stroke();
    }
  } else if (b.id === 'voss') {
    // Ice-shell cracks.
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - b.r * 0.7, sy - b.r * 0.5);
    ctx.lineTo(sx - b.r * 0.1, sy + b.r * 0.1);
    ctx.lineTo(sx + b.r * 0.5, sy - b.r * 0.3);
    ctx.moveTo(sx - b.r * 0.2, sy + b.r * 0.6);
    ctx.lineTo(sx + b.r * 0.6, sy + b.r * 0.2);
    ctx.stroke();
  } else if (b.id === 'emberline') {
    // Lava rivers.
    ctx.strokeStyle = 'rgba(255,120,30,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - b.r * 0.6, sy - b.r * 0.7);
    ctx.quadraticCurveTo(sx, sy - b.r * 0.1, sx + b.r * 0.5, sy + b.r * 0.6);
    ctx.moveTo(sx + b.r * 0.7, sy - b.r * 0.5);
    ctx.quadraticCurveTo(sx + b.r * 0.2, sy, sx - b.r * 0.3, sy + b.r * 0.7);
    ctx.stroke();
  } else if (b.id === 'myrrh') {
    // Jungle continents.
    ctx.fillStyle = 'rgba(20,90,35,0.55)';
    ctx.beginPath();
    ctx.ellipse(sx - b.r * 0.35, sy - b.r * 0.3, b.r * 0.42, b.r * 0.3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sx + b.r * 0.4, sy + b.r * 0.35, b.r * 0.36, b.r * 0.26, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (b.ring) {
    ctx.save();
    ctx.strokeStyle = 'rgba(240,210,150,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, b.r * 1.7, b.r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240,210,150,0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(sx, sy, b.r * 1.95, b.r * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFields(ctx, cam, world, t) {
  for (const f of world.fields) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(160,170,190,0.25)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(sx, sy, f.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(200,210,225,0.75)';
    ctx.fillText(f.name, sx, sy - f.r - 8);
    for (const r of f.rocks) {
      if (r.ore <= 0) continue;
      const rx = r.x - cam.x;
      const ry = r.y - cam.y;
      if (rx < -30 || rx > W + 30 || ry < -30 || ry > H + 30) continue;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(r.angle + t * r.spin * 0.2);
      ctx.fillStyle = '#8d7d6b';
      ctx.strokeStyle = '#5d5348';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const rr = r.r * (0.8 + 0.25 * Math.sin(i * 2.7));
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,220,120,0.85)';
      ctx.beginPath();
      ctx.arc(-r.r * 0.3, -r.r * 0.25, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawStation(ctx, cam, world, t) {
  const s = world.station;
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#9fb6cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2c4a66';
  ctx.beginPath();
  ctx.arc(0, 0, s.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fd0ff';
  ctx.fillRect(-s.r - 14, -4, 18, 8);
  ctx.fillRect(s.r - 4, -4, 18, 8);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2);
  ctx.fillStyle = '#7fd0ff';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a8dcff';
  ctx.fillText('⬢ PORT MERIDIAN', sx, sy - s.r - 12);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('dock · refuel · sell ore', sx, sy + s.r + 16);
}

function drawShip(ctx, cam, ship, t) {
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  for (const p of ship.trail) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    ctx.globalAlpha = (p.life / 0.55) * 0.6;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px, py, 3.5 * (p.life / 0.55) + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const fl = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-13 - fl, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(-13, -2.5);
    ctx.lineTo(-13 - fl * 0.55, 0);
    ctx.lineTo(-13, 2.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8f1f8';
  ctx.strokeStyle = '#7fa8c9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#35c8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Nav target line + ETA.
  if (ship.target) {
    const tx = ship.target.x - cam.x;
    const ty = ship.target.y - cam.y;
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = 'rgba(120,220,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(120,220,255,0.9)';
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfe9ff';
    const dist = Math.hypot(ship.target.x - ship.x, ship.target.y - ship.y);
    const eta = Math.max(1, Math.round(dist / Math.max(60, shipSpeed(ship))));
    ctx.fillText(`${ship.target.label} · ${Math.round(dist)}u · ~${eta}s`, tx, ty - 18);
    ctx.restore();
  }
}

function drawHud(ctx, G) {
  const { resources, world, ship } = G;
  const fuelFrac = resources.fuel / TUNE.fuelMax;
  panel(ctx, 16, 14, 300, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SV KESTREL DAWN', 28, 36);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(solClock(resources), 28, 54);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FUEL', 28, 76);
  bar(ctx, 74, 66, 150, 12, fuelFrac, fuelFrac < 0.25 ? '#ff5a4d' : '#ffb347');
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.round(resources.fuel)}`, 232, 77);
  ctx.fillStyle = '#8dff9e';
  ctx.fillText('ORE', 28, 98);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${resources.ore} units`, 74, 98);
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('CREDITS', 170, 98);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${resources.credits} cr`, 232, 98);
  ctx.fillStyle = '#b78cff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`CHARTED ${resources.charted}/${TUNE.chartGoal}   SCORE ${missionScore(resources)}`, 28, 120);

  // Speed + hint line, bottom-left.
  panel(ctx, 16, H - 62, 700, 46, 0.6);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(
    `SPD ${Math.round(shipSpeed(ship))} u/s · W thrust · A/D turn · S brake · X cancel course · E scan · F mine · M chart`,
    28, H - 34,
  );

  // Discovery log, bottom-right. Fixed height: 8 entries max, always.
  const logW = 380;
  const logH = 26 + 8 * 18 + 8;
  panel(ctx, W - logW - 16, H - logH - 16, logW, logH);
  ctx.fillStyle = '#8dff9e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('✦ DISCOVERY LOG', W - logW, H - logH + 4);
  ctx.font = '12px system-ui, sans-serif';
  let ly = H - logH + 24;
  if (G.log.entries.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('No discoveries yet — scan a planet (E) to begin.', W - logW + 4, ly);
  }
  for (const e of G.log.entries.slice(0, 8)) {
    ctx.fillStyle = e.kind === 'win' ? '#ffd94d' : e.kind === 'scan' ? '#8dff9e' : '#ffffff';
    let line = `[${e.clock}] ${logKindLabel(e.kind)}  ${e.text}`;
    const maxW = logW - 24;
    while (line.length > 4 && ctx.measureText(line).width > maxW) line = line.slice(0, -2);
    if (ctx.measureText(`[${e.clock}] ${logKindLabel(e.kind)}  ${e.text}`).width > maxW) line += '…';
    ctx.fillText(line, W - logW + 4, ly);
    ly += 18;
  }
}

function drawMinimap(ctx, G) {
  const mw = 210;
  const mh = 156;
  const mx = W - mw - 16;
  const my = 14;
  panel(ctx, mx, my, mw, mh, 0.6);
  const sx = mw / WORLD.w;
  const sy = mh / WORLD.h;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + WORLD.starX * sx, my + WORLD.starY * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const b of G.world.bodies) {
    ctx.fillStyle = b.scanned ? '#8dff9e' : b.color;
    ctx.beginPath();
    ctx.arc(mx + b.x * sx, my + b.y * sy, b.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7fd0ff';
  ctx.fillRect(mx + G.world.station.x * sx - 2, my + G.world.station.y * sy - 2, 5, 5);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx + G.ship.x * sx - 4, my + G.ship.y * sy - 4, 8, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE REACH', mx + 8, my + mh - 8);
}

function drawBanners(ctx, G) {
  let by = 150;
  for (const b of G.banners) {
    const alpha = Math.min(1, b.life / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    const text = b.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    panel(ctx, (W - tw) / 2 - 24, by, tw + 48, 44, 0.85);
    ctx.fillStyle = b.color;
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, by + 29);
    ctx.restore();
    by += 54;
  }
}

function drawDockPanel(ctx, G) {
  const { resources } = G;
  const w = 460;
  const h = 250;
  const x = (W - w) / 2;
  const y = (H - h) / 2 - 20;
  panel(ctx, x, y, w, h, 0.92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a8dcff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('⬢ PORT MERIDIAN — DOCKED', x + 24, y + 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Fuel ${Math.round(resources.fuel)}/${TUNE.fuelMax}   ·   Ore ${resources.ore} units   ·   Credits ${resources.credits} cr`, x + 24, y + 64);
  const cost = refuelCost(resources);
  const sell = sellOreValue(resources);
  const rows = [
    { key: '1', label: `REFUEL to full — ${cost} cr`, enabled: resources.fuel < TUNE.fuelMax && resources.credits >= cost, action: 'refuel' },
    { key: '2', label: `SELL ${resources.ore} ore — +${sell} cr`, enabled: resources.ore > 0, action: 'sell' },
    { key: '3', label: 'UNDOCK — back to the Reach', enabled: true, action: 'undock' },
  ];
  G.dockButtons = [];
  let ry = y + 92;
  for (const r of rows) {
    ctx.fillStyle = r.enabled ? 'rgba(80,160,255,0.85)' : 'rgba(120,120,120,0.4)';
    ctx.beginPath();
    ctx.roundRect(x + 24, ry, w - 48, 38, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${r.key}]  ${r.label}`, x + 40, ry + 24);
    G.dockButtons.push({ x: x + 24, y: ry, w: w - 48, h: 38, action: r.action, enabled: r.enabled });
    ry += 50;
  }
}

function drawMapOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(3,8,18,0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('STAR CHART — THE VERIDIAN REACH', 40, 56);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`Charted ${G.resources.charted}/${TUNE.chartGoal} sites · click a marker to set course · M to close`, 40, 82);
  const ox = 90;
  const oy = 130;
  const ow = 1100;
  const oh = 520;
  const sx = ow / WORLD.w;
  const sy = oh / WORLD.h;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(ox + WORLD.starX * sx, oy + WORLD.starY * sy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('VERIDIAN', ox + WORLD.starX * sx + 14, oy + WORLD.starY * sy + 4);
  for (const b of G.world.bodies) {
    const bx = ox + b.x * sx;
    const by = oy + b.y * sy;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(bx, by, b.scanned ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = b.scanned ? '#8dff9e' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = b.scanned ? 2.5 : 1;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.stroke();
    // Unscanned sites hide their resource — the chart must not give
    // away what only a scan can reveal.
    ctx.fillStyle = b.scanned ? '#8dff9e' : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    const label = b.scanned ? `✓ ${b.name} — ${b.resource}` : `${b.name} — unscanned`;
    const lw = ctx.measureText(label).width;
    // Keep the label inside the overlay: flip it left of the marker
    // when it would clip past the right edge.
    if (bx + 18 + lw > W - 24) {
      ctx.textAlign = 'right';
      ctx.fillText(label, bx - 18, by + 4);
      ctx.textAlign = 'left';
    } else {
      ctx.fillText(label, bx + 18, by + 4);
    }
  }
  ctx.fillStyle = '#7fd0ff';
  ctx.fillRect(ox + G.world.station.x * sx - 5, oy + G.world.station.y * sy - 5, 10, 10);
  ctx.fillStyle = '#a8dcff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('PORT MERIDIAN', ox + G.world.station.x * sx + 14, oy + G.world.station.y * sy + 4);
  for (const f of G.world.fields) {
    ctx.strokeStyle = 'rgba(160,170,190,0.5)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(ox + f.x * sx, oy + f.y * sy, f.r * sx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(200,210,225,0.85)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(f.name, ox + f.x * sx + 8, oy + f.y * sy - f.r * sy - 6);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + G.ship.x * sx, oy + G.ship.y * sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + G.ship.x * sx, oy + G.ship.y * sy, 11, 0, Math.PI * 2);
  ctx.stroke();
}

function drawEndOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(3,8,18,0.8)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (G.won) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('THE REACH IS CHARTED', W / 2, H / 2 - 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`All ${TUNE.chartGoal} sites charted · Final score ${missionScore(G.resources)}`, W / 2, H / 2 + 4);
  } else {
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('STRANDED', W / 2, H / 2 - 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Out of fuel, adrift in the dark. Port Meridian sends a tug — for a price.', W / 2, H / 2 + 4);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', W / 2, H / 2 + 44);
}

export function draw(ctx, G, t) {
  const cam = {
    x: Math.max(0, Math.min(WORLD.w - W, G.ship.x - W / 2)),
    y: Math.max(0, Math.min(WORLD.h - H, G.ship.y - H / 2)),
  };
  ctx.fillStyle = '#04070f';
  ctx.fillRect(0, 0, W, H);
  drawNebulae(ctx, cam, G.world);
  drawStars(ctx, cam, G.world, t);
  drawStar(ctx, cam, t);
  drawFields(ctx, cam, G.world, t);
  for (const b of G.world.bodies) drawBody(ctx, cam, b, t);
  drawStation(ctx, cam, G.world, t);
  drawShip(ctx, cam, G.ship, t);
  drawHud(ctx, G);
  drawMinimap(ctx, G);
  drawBanners(ctx, G);
  if (G.ship.docked) drawDockPanel(ctx, G);
  if (G.mapOpen) drawMapOverlay(ctx, G);
  if (G.won || G.stranded) drawEndOverlay(ctx, G);
}
