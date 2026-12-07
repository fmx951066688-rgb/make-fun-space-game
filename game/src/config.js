// Starfall Frontier — game tuning, names and palettes.
// One job: every number and name the rest of the game reads, in one place.

export const VIEW = { width: 1280, height: 800 };

export const WORLD = {
  // Half-extent of the playable system, in world units, from the star at 0,0.
  halfExtent: 3000,
  starRadius: 230,
  // How far from the star a planet's orbit may sit.
  orbitMin: 620,
  orbitMax: 2650,
  planetCount: 7,
  beltCount: 2,
  anomalyCount: 3,
};

export const SHIP = {
  thrust: 460, // acceleration, world units per second squared
  maxSpeed: 310,
  drag: 0.35, // velocity retained per second when not thrusting (exponential)
  radius: 16,
  fuelMax: 100,
  fuelDrain: 1.6, // per second at full thrust
  fuelScoop: 6, // per second while skimming a gas giant's upper atmosphere
  hullMax: 100,
  scanRange: 300, // distance from a planet's centre to hold a scan
  scanTime: 1.6, // seconds of holding still-ish to finish a survey scan
  mineRange: 280,
  mineTime: 2.2, // seconds of holding the drill to crack a deposit
  dockRange: 210, // distance from a station's centre to dock
  refuelCost: 12, // credits to refuel at the outpost; free at home station
  repairCost: 20, // credits to fully repair hull at a station
};

export const ECONOMY = {
  oreValue: 6, // credits per unit of ore when sold at a station
  derelictSalvage: 40, // credits from a derelict ship
  artifactData: 25, // survey data points from an ancient artifact
  startCredits: 30,
  startFuel: 100,
};

// Planet kinds: each reads as a different kind of place from orbit.
export const PLANET_TYPES = {
  ocean: { label: 'Ocean World', base: '#2b6cb0', dark: '#1a365d', light: '#63b3ed', land: '#38a169' },
  desert: { label: 'Desert World', base: '#c05621', dark: '#7b341e', light: '#f6ad55', land: '#b7791f' },
  ice: { label: 'Ice World', base: '#a0aec0', dark: '#4a5568', light: '#ebf8ff', land: '#90cdf4' },
  lava: { label: 'Volcanic World', base: '#9b2c2c', dark: '#1a202c', light: '#fc8181', land: '#e53e3e' },
  gas: { label: 'Gas Giant', base: '#d69e2e', dark: '#744210', light: '#fbd38d', land: '#b7791f' },
  rocky: { label: 'Rocky World', base: '#718096', dark: '#2d3748', light: '#cbd5e0', land: '#4a5568' },
  toxic: { label: 'Toxic World', base: '#38a169', dark: '#1c4532', light: '#9ae6b4', land: '#68d391' },
  jungle: { label: 'Jungle World', base: '#276749', dark: '#1a202c', light: '#68d391', land: '#2f855a' },
};

export const PLANET_NAMES = [
  'Kepler-442b', 'Vesper', 'Tarn', 'Aurelia', 'Nix', 'Halcyon', 'Ostro',
  'Pell', 'Sable', 'Iris', 'Corvus', 'Mire', 'Zephyr', 'Solace', 'Brume',
];

export const ANOMALY_KINDS = {
  derelict: { label: 'Derelict Freighter', color: '#f6e05e' },
  artifact: { label: 'Ancient Artifact', color: '#b794f4' },
  comet: { label: 'Comet', color: '#90cdf4' },
};

export const STATIONS = {
  home: { name: 'Home Station "Meridian"', color: '#63b3ed' },
  outpost: { name: 'Outpost "Lantern"', color: '#f6ad55' },
};

export const STEP = 1 / 60;
