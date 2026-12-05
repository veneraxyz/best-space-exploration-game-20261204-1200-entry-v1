// config.js — every tunable number and every named place in the Reach.
// One job: the game's data. Nothing here draws, moves, or decides.
export const WORLD = { w: 4600, h: 3400, starX: 2300, starY: 1700 };

export const TUNE = {
  thrustAccel: 260, // px/s^2 at full thrust
  turnRate: 3.4, // rad/s
  drag: 0.35, // 1/s velocity damping
  maxSpeed: 420,
  fuelMax: 100,
  thrustFuelPerSec: 2.2,
  scanFuel: 3,
  scanRange: 300,
  mineFuel: 2,
  mineRange: 170,
  dockRange: 200,
  orePrice: 8, // credits per unit of ore
  refuelPricePerUnit: 1, // credits per unit of fuel
  solSeconds: 90, // real seconds per mission sol
  chartGoal: 9,
};

// Chartable bodies: scan each once to chart the Reach. Names are original.
// bonus: a one-time survey bonus applied on first chart. Remote sites
// (far from Port Meridian) pay more than near ones, so the route matters:
// a near site tops off the tank, a far one pays in credits, ore, or speed.
export const BODIES = [
  { id: 'thale', kind: 'planet', name: 'Thale', x: 1750, y: 1300, r: 74, color: '#3f8fbf', atmo: '#7fd0ff', blurb: 'Ocean world, cloud bands over deep blue seas.', resource: 'Water ice', yield: 'ice', bonus: { kind: 'fuel', amount: 10, text: 'Ice cracked for fuel — +10 fuel' } },
  { id: 'kestrel', kind: 'planet', name: 'Kestrel-3', x: 2900, y: 1050, r: 58, color: '#c98a4b', atmo: '#f0c080', blurb: 'Dune seas and rust-red canyons. Old survey beacons.', resource: 'Ferrite', yield: 'ore', bonus: { kind: 'credits', amount: 15, text: 'Old beacons sold as salvage — +15 cr' } },
  { id: 'voss', kind: 'planet', name: 'Voss', x: 3300, y: 2100, r: 62, color: '#cfe8f5', atmo: '#ffffff', blurb: 'Frozen oceans under a cracked ice shell.', resource: 'Cryo crystals', yield: 'ice', bonus: { kind: 'fuel', amount: 20, text: 'Cryo melt refined — +20 fuel' } },
  { id: 'emberline', kind: 'planet', name: 'Emberline', x: 1150, y: 2350, r: 52, color: '#b3402a', atmo: '#ff8a4d', blurb: 'Volcanic plains, rivers of slow lava.', resource: 'Magma ore', yield: 'ore', bonus: { kind: 'ore', amount: 12, text: 'Magma ore stockpiled — +12 ore' } },
  { id: 'myrrh', kind: 'planet', name: 'Myrrh', x: 3600, y: 900, r: 66, color: '#4fae62', atmo: '#a8e6a1', blurb: 'Jungle continents, spore clouds drifting high.', resource: 'Bio resin', yield: 'ore', bonus: { kind: 'credits', amount: 30, text: 'Bio resin sold to the labs — +30 cr' } },
  { id: 'halcyon', kind: 'planet', name: 'Halcyon Ring', x: 900, y: 900, r: 88, color: '#d9b380', atmo: '#f2d5a0', ring: true, blurb: 'Gas giant wrapped in a bright debris ring.', resource: 'Helium-3', yield: 'gas', bonus: { kind: 'thrust', amount: 10, text: 'Helium-3 refined — thrust +10%' } },
  { id: 'calanthe', kind: 'derelict', name: 'SS Calanthe', x: 2600, y: 2600, r: 30, color: '#9aa5b1', atmo: '#d8dee6', blurb: 'Generation ship, dark for forty years. Holds cargo.', resource: 'Salvage', yield: 'ore', bonus: { kind: 'ore', amount: 20, text: 'Cargo holds cracked open — +20 ore' } },
  { id: 'relay9', kind: 'derelict', name: 'Relay 9', x: 4100, y: 1900, r: 24, color: '#8fa3b8', atmo: '#cfe0f0', blurb: 'A listening post that still answers in static.', resource: 'Data cores', yield: 'gas', bonus: { kind: 'credits', amount: 40, text: 'Data cores sold to the archive — +40 cr' } },
  { id: 'choir', kind: 'anomaly', name: 'The Choir', x: 4200, y: 600, r: 44, color: '#b78cff', atmo: '#d9b8ff', blurb: 'A signal that sings in prime numbers. No source found.', resource: 'Signal data', yield: 'gas', bonus: { kind: 'score', amount: 75, text: 'Prime signal decoded — +75 score' } },
];

// Mineable asteroid fields (not chartable, but they pay).
export const FIELDS = [
  { id: 'shatter', name: 'The Shatter', x: 2100, y: 2200, r: 220, rocks: 14 },
  { id: 'pale', name: 'Pale Belt', x: 3900, y: 2700, r: 190, rocks: 11 },
];

export const STATION = { name: 'Port Meridian', x: 1960, y: 1520, r: 46 };

export const SHIP = { name: 'SV Kestrel Dawn', startX: 2320, startY: 1820, startAngle: -2.2 };

export const NEBULAE = [
  { x: 700, y: 2600, r: 700, color: 'rgba(90,60,160,0.16)' },
  { x: 4000, y: 800, r: 650, color: 'rgba(40,120,140,0.14)' },
  { x: 2600, y: 500, r: 550, color: 'rgba(160,70,90,0.12)' },
];
