// Emberwick campaign data: six named flooded mazes, their wardens, the boon
// draft between levels, and every tuning number the HUD counts out loud.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAZE_X = 16;
export const MAZE_Y = 64;
export const MAZE_W = 928;
export const MAZE_H = 640;
export const HUD_X = 960;
export const HUD_W = 304;

export const KEY_COLOURS = [
  { id: 'brass', name: 'Brass Key', colour: '#f2c14e', dark: '#8a6414' },
  { id: 'teal', name: 'Teal Key', colour: '#2fd4c4', dark: '#0f6f66' },
  { id: 'rose', name: 'Rose Key', colour: '#f26d8d', dark: '#8c2b44' },
];

export const LEVELS = [
  {
    name: 'I. The Drowned Vestibule', seed: 1201, cols: 21, rows: 15, time: 150,
    keys: 1, doors: 0, coins: 14, gems: 2, traps: 0, oil: 2, hourglasses: 0,
    objective: 'Steal the Brass Key. Open the exit gate.',
    palette: { wall: '#2b4a5e', wallTop: '#4a7d99', floor: '#16242e', floorAlt: '#1b2e3a', water: '#1d4e5e', accent: '#f2c14e', fog: '#05090f' },
    wardens: [{ name: 'Warden Pell', kind: 'warden', speed: 2.05, vision: 4.6 }],
  },
  {
    name: 'II. The Silt Galleries', seed: 2207, cols: 25, rows: 17, time: 180,
    keys: 2, doors: 1, coins: 18, gems: 3, traps: 3, oil: 3, hourglasses: 1,
    objective: 'Two keys. One teal door guards the deep route.',
    palette: { wall: '#274a44', wallTop: '#478276', floor: '#12241f', floorAlt: '#18302a', water: '#14524a', accent: '#2fd4c4', fog: '#04100d' },
    wardens: [
      { name: 'Sister Vex', kind: 'warden', speed: 2.2, vision: 4.9 },
      { name: 'Old Tam', kind: 'warden', speed: 1.95, vision: 4.4 },
    ],
  },
  {
    name: 'III. The Lantern-Eater’s Court', seed: 3313, cols: 27, rows: 19, time: 205,
    keys: 2, doors: 1, coins: 22, gems: 4, traps: 6, oil: 3, hourglasses: 1,
    objective: 'The Lantern-Eater drinks your light. Keep moving.',
    palette: { wall: '#4a2b3e', wallTop: '#7d4a68', floor: '#24141e', floorAlt: '#2f1b28', water: '#4e1d3a', accent: '#f26d8d', fog: '#0f050c' },
    wardens: [
      { name: 'The Lantern-Eater', kind: 'eater', speed: 2.35, vision: 5.2 },
      { name: 'Warden Pell', kind: 'warden', speed: 2.25, vision: 4.9 },
      { name: 'Moth', kind: 'hound', speed: 2.75, vision: 3.9 },
    ],
  },
  {
    name: 'IV. The Bell Cisterns', seed: 4421, cols: 29, rows: 19, time: 225,
    keys: 3, doors: 2, coins: 26, gems: 5, traps: 9, oil: 4, hourglasses: 1,
    objective: 'Three keys under the bells. Sprinting rings them.',
    palette: { wall: '#3a3560', wallTop: '#655da3', floor: '#191730', floorAlt: '#201e3d', water: '#2a2a6e', accent: '#b7a6ff', fog: '#080714' },
    wardens: [
      { name: 'Bell-Keeper Ivo', kind: 'warden', speed: 2.4, vision: 5.3 },
      { name: 'Sister Vex', kind: 'warden', speed: 2.35, vision: 5.1 },
      { name: 'Rook', kind: 'hound', speed: 2.9, vision: 4.1 },
    ],
  },
  {
    name: 'V. The Ember Vaults', seed: 5531, cols: 31, rows: 21, time: 250,
    keys: 3, doors: 2, coins: 30, gems: 6, traps: 12, oil: 4, hourglasses: 2,
    objective: 'Ember vents and spike grates. Greed is timed.',
    palette: { wall: '#5e3226', wallTop: '#99543e', floor: '#2a1710', floorAlt: '#371e14', water: '#6e2a14', accent: '#ff9a3c', fog: '#120604' },
    wardens: [
      { name: 'Forge-Warden Ash', kind: 'warden', speed: 2.55, vision: 5.5 },
      { name: 'The Lantern-Eater', kind: 'eater', speed: 2.5, vision: 5.4 },
      { name: 'Moth', kind: 'hound', speed: 3.0, vision: 4.3 },
      { name: 'Old Tam', kind: 'warden', speed: 2.3, vision: 5.0 },
    ],
  },
  {
    name: 'VI. The Sunken Throne', seed: 6649, cols: 33, rows: 21, time: 285,
    keys: 3, doors: 3, coins: 34, gems: 8, traps: 15, oil: 5, hourglasses: 2,
    objective: 'Captain Mire holds the throne gate. Take all three keys.',
    palette: { wall: '#1f4a3a', wallTop: '#3f8a68', floor: '#0e241b', floorAlt: '#143025', water: '#0f5e4a', accent: '#ffd94e', fog: '#030f0a' },
    wardens: [
      { name: 'Captain Mire', kind: 'captain', speed: 2.75, vision: 6.0 },
      { name: 'Sister Vex', kind: 'warden', speed: 2.55, vision: 5.5 },
      { name: 'Rook', kind: 'hound', speed: 3.1, vision: 4.5 },
      { name: 'The Lantern-Eater', kind: 'eater', speed: 2.6, vision: 5.6 },
    ],
  },
];

export const BOONS = [
  { id: 'wick', icon: '✦', name: 'Bright Wick', text: '+1.1 lantern radius. Fog remembers more.' },
  { id: 'slippers', icon: '≋', name: 'Silent Slippers', text: 'Sprinting makes half the noise.' },
  { id: 'compass', icon: '➤', name: 'Thief’s Compass', text: 'Arrow points to the nearest key, then the gate.' },
  { id: 'aegis', icon: '⛨', name: 'Aegis of Ash', text: 'Survive one capture. The shield shatters instead.' },
  { id: 'boots', icon: '»', name: 'Swift Boots', text: '+14% walking and sprinting speed.' },
  { id: 'pockets', icon: '◉', name: 'Deep Pockets', text: 'Coins and gems are worth double.' },
  { id: 'flask', icon: '⚱', name: 'Endless Flask', text: 'Lantern oil drains 45% slower.' },
  { id: 'heart', icon: '⏳', name: 'Hourglass Heart', text: '+35 seconds on every level clock.' },
  { id: 'decoys', icon: '✿', name: 'Pocket Fireflies', text: '+3 decoys. Click to throw one; wardens chase it.' },
];

export const BARKS = {
  patrol: ['…', 'Drip. Drip. Drip.', 'Keys stay put.', 'Cold down here.'],
  suspicious: ['Who’s there?', 'A light…?', 'I heard that.', 'Show yourself!'],
  chase: ['THIEF!', 'The lantern! There!', 'No way out!', 'Grab her!'],
  decoy: ['Fireflies?!', 'What—?', 'Over there!'],
  lost: ['Gone. Hmph.', 'Must be the water.', 'I’ll find you.'],
};

export const SCORE = { coin: 25, gem: 150, key: 300, door: 120, level: 1000, secondLeft: 8, decoyFool: 60 };
