export const BOARD_SIZE = 8;
export const PIECE_TYPES = ["🍬", "🍭", "🍫", "🍩", "🍪", "🧁"];

export const SWAP_DURATION = 250;
export const FALL_DURATION = 300;
export const POP_DURATION = 200;
export const GRAVITY_DELAY = 80;
export const SWIPE_THRESHOLD = 20;
export const POPUP_LIFETIME = 800;
export const SHAKE_DURATION = 400;
export const FALL_STAGGER = 15;
export const POINTS_PER_CELL = 10;
export const RAINBOW_POINTS_PER_CELL = 15;

export const LEVELS = [
  { target: 500, moves: 30 },
  { target: 1000, moves: 28 },
  { target: 1800, moves: 26 },
  { target: 2800, moves: 24 },
  { target: 4000, moves: 22 },
  { target: 5500, moves: 20 },
  { target: 7500, moves: 18 },
  { target: 10000, moves: 16 },
  { target: 13000, moves: 15 },
  { target: 17000, moves: 14 },
];

export const PIECE_COLORS = {
  "🍬": { bg: "linear-gradient(135deg, #ff6b6b, #ee5a24)", shadow: "#c0392b" },
  "🍭": { bg: "linear-gradient(135deg, #a29bfe, #6c5ce7)", shadow: "#4834d4" },
  "🍫": { bg: "linear-gradient(135deg, #fdcb6e, #e17055)", shadow: "#d35400" },
  "🍩": { bg: "linear-gradient(135deg, #fd79a8, #e84393)", shadow: "#b71540" },
  "🍪": { bg: "linear-gradient(135deg, #55efc4, #00b894)", shadow: "#009432" },
  "🧁": { bg: "linear-gradient(135deg, #74b9ff, #0984e3)", shadow: "#0652DD" },
  "🌈": { bg: "conic-gradient(from 0deg, #ff6b6b, #fdcb6e, #55efc4, #74b9ff, #a29bfe, #fd79a8, #ff6b6b)", shadow: "#6c5ce7" },
};

export const CELL_SIZE = "min(9vw, 9vh, 52px)";
