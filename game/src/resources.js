// resources.js — one job: the numbers that make a route a decision.
// Fuel, ore, credits, and the mission clock. Pure state, no drawing.
import { TUNE } from './config.js';

export function createResources() {
  return {
    fuel: TUNE.fuelMax,
    ore: 0,
    credits: 40,
    elapsed: 0, // real seconds flown
    charted: 0,
    mined: 0,
    score: 0,
    bonusScore: 0, // points from one-time survey bonuses (e.g. The Choir)
  };
}

export function solClock(resources) {
  const sol = Math.floor(resources.elapsed / TUNE.solSeconds) + 1;
  const within = resources.elapsed % TUNE.solSeconds;
  const hh = String(Math.floor(within / 3.75)).padStart(2, '0');
  const mm = String(Math.floor((within % 3.75) * 16)).padStart(2, '0');
  return `SOL ${sol} ${hh}:${mm}`;
}

export function missionScore(resources) {
  return resources.credits + resources.charted * 50 + resources.mined * 2 + (resources.bonusScore || 0);
}

// Apply a site's one-time survey bonus (from config BODIES[].bonus).
// Returns the bonus text for the log/banner, or '' when there is none.
// Fuel is clamped to the tank; thrust stacks as a multiplier on the ship.
export function applySiteBonus(resources, ship, bonus) {
  if (!bonus) return '';
  if (bonus.kind === 'fuel') {
    resources.fuel = Math.min(TUNE.fuelMax, resources.fuel + bonus.amount);
  } else if (bonus.kind === 'credits') {
    resources.credits += bonus.amount;
  } else if (bonus.kind === 'ore') {
    resources.ore += bonus.amount;
  } else if (bonus.kind === 'thrust') {
    ship.thrustBoost = (ship.thrustBoost || 1) * (1 + bonus.amount / 100);
  } else if (bonus.kind === 'score') {
    resources.bonusScore = (resources.bonusScore || 0) + bonus.amount;
  }
  return bonus.text;
}

export function refuelCost(resources) {
  return Math.ceil((TUNE.fuelMax - resources.fuel) * TUNE.refuelPricePerUnit);
}

export function sellOreValue(resources) {
  return resources.ore * TUNE.orePrice;
}
