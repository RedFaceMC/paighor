'use strict';

/* ============================================================
   PAIGHOR — districts of the north
   Every district re-uses the same road grid but changes density,
   palette, sky, landmark, traffic, pedestrians and mission pay.
   ============================================================ */

const REGION_ORDER = ['islamabad', 'rawalpindi', 'peshawar', 'mansehra'];

const REGIONS = {
  islamabad: {
    id: 'islamabad',
    name: 'ISLAMABAD',
    urdu: 'اسلام آباد',
    tag: 'The planned capital',
    subtitle: 'Wide roads, Margalla air, Faisal Mosque on the skyline.',
    landmarkName: 'Faisal Mosque',
    missionLabel: 'DELIVERY',
    missionText: 'PARCEL RUN',
    reward: 1.0,
    parkChance: 0.15,
    plazaChance: 0.07,
    wildChance: 0.02,
    density: 0.95,
    towerChance: 0.26,
    heightScale: 1.0,
    landmark: 'mosque',
    reserved: [[4, 1], [5, 1], [4, 2], [5, 2]],
    awnings: false,
    stalls: false,
    river: false,
    palette: [
      { base: '#33404e', glow: '#ffd39a', roof: 0x23272d },
      { base: '#3d4651', glow: '#ffe6bb', roof: 0x262b31 },
      { base: '#49413a', glow: '#ffc98c', roof: 0x2b2723 }
    ],
    ground: {
      asphalt: '#24272d', sidewalk: '#6a6f77', edge: '#464a51',
      park: '#2f5638', path: 'rgba(188,176,146,0.5)', plaza: '#8d8a82',
      block: '#50545c', line: 'rgba(216,192,98,0.62)'
    },
    minimap: { city: '#2b323b', park: '#25502f', plaza: '#4b4a44', wild: '#204a2b' },
    hills: {
      color: 0x2c3b31, snow: false, count: 30, ring: [760, 1080],
      height: [90, 240], radius: [120, 240],
      ridgeCount: 10, ridgeRing: [700, 860], ridgeHeight: [130, 250], ridgeRadius: [100, 180]
    },
    trees: { park: [6, 10], plaza: [1, 3], wild: [8, 14] },
    trafficCount: 32,
    pedCount: 132,
    trafficColors: [0xe6e2d8, 0x9aa0a8, 0x1d2026, 0x8e2f2a, 0x2a4b7c, 0x3c6b4c, 0xc9a23c, 0x6b6f76, 0xb8b4aa],
    shirtColors: [0xb8423d, 0x3c5f9e, 0x3f7a55, 0xc49a3d, 0xd6d0c2, 0x76508f, 0x2f343b, 0x9a5c30, 0xa33b52, 0x2f6f78],
    carColors: [0xe9e7df, 0xb9bec5, 0x23262c, 0x7d2f2b, 0x2f4d76, 0xc8c3b6],
    parkedTypes: ['civic', 'hilux', 'mehran', 'landcruiser', 'rickshaw'],
    weather: 'rain',
    env: { top: 0x3d6fa6, bottom: 0xc6d8e4, haze: 0xb9cbd8, fogNear: 190, fogFar: 900 }
  },

  rawalpindi: {
    id: 'rawalpindi',
    name: 'RAWALPINDI',
    urdu: 'راولپنڈی',
    tag: 'The old bazaar city',
    subtitle: 'Dense brick blocks, hanging awnings and the Raja Bazaar clock tower.',
    landmarkName: 'Raja Bazaar Clock Tower',
    missionLabel: 'CONTRACT',
    missionText: 'BAZAAR RUN',
    reward: 1.15,
    parkChance: 0.06,
    plazaChance: 0.05,
    wildChance: 0.01,
    density: 0.99,
    towerChance: 0.14,
    heightScale: 0.78,
    landmark: 'clock',
    reserved: [[4, 1], [5, 1], [4, 2], [5, 2]],
    awnings: true,
    stalls: true,
    river: false,
    palette: [
      { base: '#5a4638', glow: '#ffbf72', roof: 0x33271f },
      { base: '#6d513d', glow: '#ffd08a', roof: 0x3a2c22 },
      { base: '#4a4038', glow: '#ffb867', roof: 0x2b241e }
    ],
    ground: {
      asphalt: '#26262a', sidewalk: '#77705f', edge: '#4c4638',
      park: '#3c5a37', path: 'rgba(190,170,130,0.45)', plaza: '#8a7a62',
      block: '#5a5347', line: 'rgba(226,196,102,0.55)'
    },
    minimap: { city: '#3a332c', park: '#2d4a30', plaza: '#4a4236', wild: '#27402a' },
    hills: {
      color: 0x3d4030, snow: false, count: 28, ring: [720, 1000],
      height: [80, 200], radius: [120, 230],
      ridgeCount: 9, ridgeRing: [660, 800], ridgeHeight: [110, 210], ridgeRadius: [100, 170]
    },
    trees: { park: [5, 9], plaza: [1, 2], wild: [7, 12] },
    trafficCount: 42,
    pedCount: 164,
    trafficColors: [0xd8cdb8, 0x8e2f2a, 0x2a4b7c, 0x3c6b4c, 0xc9a23c, 0x6b6f76, 0xe7dcc4, 0x53311f, 0x29514f],
    shirtColors: [0xb8423d, 0xc49a3d, 0x2f343b, 0x9a5c30, 0xd6d0c2, 0x76508f, 0x3f7a55, 0xa33b52, 0x2f6f78, 0x8a3a2e],
    carColors: [0xe7dcc4, 0x8e2f2a, 0x3b5a7a, 0x4a6b4c, 0xc9a23c, 0x2a2b2e, 0xd8cdb8],
    parkedTypes: ['rickshaw', 'mehran', 'civic', 'hilux', 'rickshaw'],
    weather: 'clear',
    env: { top: 0x4c7290, bottom: 0xdfcfb4, haze: 0xd8c6a8, fogNear: 160, fogFar: 780 }
  },

  peshawar: {
    id: 'peshawar',
    name: 'PESHAWAR',
    urdu: 'پشاور',
    tag: 'The frontier city',
    subtitle: 'Sandstone streets, Bala Hisar fort and the scent of qehwa.',
    landmarkName: 'Bala Hisar Fort',
    missionLabel: 'CONTRACT',
    missionText: 'KHYBER RUN',
    reward: 1.3,
    parkChance: 0.05,
    plazaChance: 0.09,
    wildChance: 0.02,
    density: 0.96,
    towerChance: 0.16,
    heightScale: 0.8,
    landmark: 'fort',
    reserved: [[4, 1], [5, 1], [4, 2], [5, 2]],
    awnings: true,
    stalls: true,
    river: false,
    palette: [
      { base: '#6b5641', glow: '#ffc27d', roof: 0x3a2d22 },
      { base: '#7a6248', glow: '#ffd79a', roof: 0x453627 },
      { base: '#5f4f3e', glow: '#ffbe6e', roof: 0x342a20 }
    ],
    ground: {
      asphalt: '#2a2826', sidewalk: '#8a7c66', edge: '#5a4f3f',
      park: '#4a5c36', path: 'rgba(200,180,140,0.45)', plaza: '#967f5e',
      block: '#665946', line: 'rgba(230,200,120,0.5)'
    },
    minimap: { city: '#3d3428', park: '#33452a', plaza: '#554834', wild: '#2d3d26' },
    hills: {
      color: 0x4a4533, snow: false, count: 30, ring: [740, 1020],
      height: [100, 230], radius: [120, 240],
      ridgeCount: 10, ridgeRing: [680, 840], ridgeHeight: [140, 260], ridgeRadius: [100, 180]
    },
    trees: { park: [4, 8], plaza: [1, 2], wild: [6, 11] },
    trafficCount: 38,
    pedCount: 148,
    trafficColors: [0xd8cdb8, 0x6b5641, 0x2a4b7c, 0x7d2f2b, 0xc9a23c, 0x4a6b4c, 0x8a7a62, 0x2b2b2b],
    shirtColors: [0xd6d0c2, 0x8a7a62, 0x3c5f9e, 0x9a5c30, 0x2f343b, 0x3f7a55, 0xc49a3d, 0x76508f, 0xb8423d, 0x2f6f78],
    carColors: [0xd8cdb8, 0x8a7a62, 0x3b5a7a, 0x2a2b2e, 0xc9a23c, 0x4a6b4c, 0xe7dcc4],
    parkedTypes: ['rickshaw', 'hilux', 'mehran', 'civic', 'landcruiser'],
    weather: 'clear',
    env: { top: 0x527a99, bottom: 0xe7d6b8, haze: 0xe0c9a6, fogNear: 150, fogFar: 760 }
  },

  mansehra: {
    id: 'mansehra',
    name: 'MANSEHRA',
    urdu: 'مانسہرہ',
    tag: 'The mountain valley',
    subtitle: 'Thin air, snow on the ridgeline and long empty mountain roads.',
    landmarkName: 'Mansehra Rock Edicts',
    missionLabel: 'SUPPLY',
    missionText: 'MOUNTAIN SUPPLY',
    reward: 1.2,
    parkChance: 0.22,
    plazaChance: 0.05,
    wildChance: 0.16,
    density: 0.72,
    towerChance: 0.06,
    heightScale: 0.55,
    landmark: 'rock',
    reserved: [[4, 1], [5, 1], [4, 2], [5, 2]],
    awnings: false,
    stalls: false,
    river: true,
    palette: [
      { base: '#4a5148', glow: '#ffd9a0', roof: 0x2c322b },
      { base: '#55604f', glow: '#ffe4b8', roof: 0x303a30 },
      { base: '#4a4436', glow: '#ffcf8f', roof: 0x2d2a22 }
    ],
    ground: {
      asphalt: '#2b2e2c', sidewalk: '#6f756a', edge: '#4a4f45',
      park: '#31583a', path: 'rgba(180,180,150,0.4)', plaza: '#8b8a7c',
      block: '#4f574d', line: 'rgba(220,205,150,0.5)'
    },
    minimap: { city: '#2c3730', park: '#1f4a2b', plaza: '#48503f', wild: '#1c4526' },
    hills: {
      color: 0x2f4a35, snow: true, count: 36, ring: [480, 760],
      height: [150, 330], radius: [100, 200],
      ridgeCount: 14, ridgeRing: [430, 620], ridgeHeight: [220, 380], ridgeRadius: [90, 160]
    },
    trees: { park: [10, 16], plaza: [2, 4], wild: [14, 24] },
    trafficCount: 20,
    pedCount: 86,
    trafficColors: [0x9aa0a8, 0x23262c, 0x3d5b48, 0x7d2f2b, 0xc8c3b6, 0x4a6b4c],
    shirtColors: [0x3f7a55, 0x2e3138, 0xd6d0c2, 0x76508f, 0x9a5c30, 0xb8423d, 0x2f6f78],
    carColors: [0x9aa0a8, 0x3d5b48, 0x2a2b2e, 0xc8c3b6, 0x4a6b4c, 0x7d2f2b],
    parkedTypes: ['hilux', 'landcruiser', 'mehran', 'hilux'],
    weather: 'snow',
    env: { top: 0x2f6ba0, bottom: 0xd3e6ee, haze: 0xc7d9dd, fogNear: 240, fogFar: 1150 }
  }
};
