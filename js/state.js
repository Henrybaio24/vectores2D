// ========================================================
// STATE MANAGEMENT
// ========================================================
let activeSystem = 'cartesian'; // 'cartesian' | 'polar' | 'geographic'
let currentUnit = 'u'; // Single shared physical unit across Cartesian, Polar, and Geographic
let originSystem = 'cartesian';

// Global Vector state
let vector = {
  x: 4,
  y: 3,
  r: 5,
  thetaDeg: 36.87,
  phiDeg: 36.87,
  quadrant: 'I',
  alphaDeg: 36.87,
  betaDeg: 53.13,
  geoPrimary: 'N',
  geoAngle: 53.13,
  geoSecondary: 'E',
  geoStr: 'N 53.13° E',
  geoMeaning: 'Significa 5.00 u con dirección hacia el Noreste, desviándose 53.13° desde el Norte hacia el Este.',
  cartesianFormatted: 'A⃗ = 4.00î + 3.00ĵ [u]',
  ux: 0.8,
  uy: 0.6
};

// GeoGebra Viewports per system so zooming/panning is preserved when switching
const viewports = {
  cartesian:  { scale: 38, offsetX: 0, offsetY: 0, isDragging: false, startX: 0, startY: 0 },
  polar:      { scale: 38, offsetX: 0, offsetY: 0, isDragging: false, startX: 0, startY: 0 },
  geographic: { scale: 38, offsetX: 0, offsetY: 0, isDragging: false, startX: 0, startY: 0 }
};

// User-dragged custom label offsets relative to their initial default positions
const labelOffsets = {
  cartesian: {},
  polar: {},
  geographic: {}
};

// Keep track of active interactive badges on screen for hit-testing and dragging
let currentBadgesOnScreen = [];
let draggedBadgeId = null;
let dragBadgeMouseStartX = 0;
let dragBadgeMouseStartY = 0;
let dragBadgeInitialOffsetX = 0;
let dragBadgeInitialOffsetY = 0;
