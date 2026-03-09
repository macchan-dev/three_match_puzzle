export const BOARD_SIZE = 8;
export const PIECE_TYPES = ["🍬", "🍭", "🍫", "🍩", "🍪", "🧁"];

export function makeCell(type, special = null) {
  return { type, special };
}

export function randomPiece() {
  return PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)];
}

export function randomCell() {
  return makeCell(randomPiece());
}

export function cellType(cell) {
  return cell ? cell.type : null;
}

export function deepCopy(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function isAdjacent(r1, c1, r2, c2) {
  return (Math.abs(r1 - r2) === 1 && c1 === c2) || (r1 === r2 && Math.abs(c1 - c2) === 1);
}

export function createBoard() {
  const board = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      let piece;
      do {
        piece = randomPiece();
      } while (
        (c >= 2 && row[c - 1].type === piece && row[c - 2].type === piece) ||
        (r >= 2 && board[r - 1][c].type === piece && board[r - 2][c].type === piece)
      );
      row.push(makeCell(piece));
    }
    board.push(row);
  }
  const seeds = 4 + Math.floor(Math.random() * 3);
  for (let s = 0; s < seeds; s++) {
    const hz = Math.random() < 0.5;
    if (hz) {
      const r = Math.floor(Math.random() * BOARD_SIZE);
      const c = Math.floor(Math.random() * (BOARD_SIZE - 2));
      const piece = randomPiece();
      board[r][c] = makeCell(piece);
      board[r][c + 2] = makeCell(piece);
      let mid; do { mid = randomPiece(); } while (mid === piece);
      board[r][c + 1] = makeCell(mid);
    } else {
      const r = Math.floor(Math.random() * (BOARD_SIZE - 2));
      const c = Math.floor(Math.random() * BOARD_SIZE);
      const piece = randomPiece();
      board[r][c] = makeCell(piece);
      board[r + 2][c] = makeCell(piece);
      let mid; do { mid = randomPiece(); } while (mid === piece);
      board[r + 1][c] = makeCell(mid);
    }
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < BOARD_SIZE; r++) {
      for (let c = 0; c < BOARD_SIZE - 2; c++) {
        if (board[r][c].type === board[r][c + 1].type && board[r][c].type === board[r][c + 2].type) {
          let rep; do { rep = randomPiece(); } while (rep === board[r][c].type);
          board[r][c + 1] = makeCell(rep);
          changed = true;
        }
      }
    }
    for (let c = 0; c < BOARD_SIZE; c++) {
      for (let r = 0; r < BOARD_SIZE - 2; r++) {
        if (board[r][c].type === board[r + 1][c].type && board[r][c].type === board[r + 2][c].type) {
          let rep; do { rep = randomPiece(); } while (rep === board[r][c].type);
          board[r + 1][c] = makeCell(rep);
          changed = true;
        }
      }
    }
  }
  return board;
}

export function findMatchGroups(board) {
  const groups = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    let c = 0;
    while (c < BOARD_SIZE) {
      const t = cellType(board[r][c]);
      if (!t || t === "🌈") { c++; continue; }
      let end = c;
      while (end + 1 < BOARD_SIZE && cellType(board[r][end + 1]) === t) end++;
      if (end - c + 1 >= 3) {
        const cells = new Set();
        for (let i = c; i <= end; i++) cells.add(`${r},${i}`);
        groups.push({ cells, length: end - c + 1, direction: "h", type: t });
      }
      c = end + 1;
    }
  }
  for (let c = 0; c < BOARD_SIZE; c++) {
    let r = 0;
    while (r < BOARD_SIZE) {
      const t = cellType(board[r][c]);
      if (!t || t === "🌈") { r++; continue; }
      let end = r;
      while (end + 1 < BOARD_SIZE && cellType(board[end + 1][c]) === t) end++;
      if (end - r + 1 >= 3) {
        const cells = new Set();
        for (let i = r; i <= end; i++) cells.add(`${i},${c}`);
        groups.push({ cells, length: end - r + 1, direction: "v", type: t });
      }
      r = end + 1;
    }
  }
  return groups;
}

export function allMatchedCells(groups) {
  const all = new Set();
  groups.forEach((g) => g.cells.forEach((c) => all.add(c)));
  return all;
}

export function findMatches(board) {
  return allMatchedCells(findMatchGroups(board));
}

export function hasPossibleMoves(board) {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (board[r][c]?.special === "rainbow") return true;
      if (c + 1 < BOARD_SIZE) {
        const cp = deepCopy(board);
        [cp[r][c], cp[r][c + 1]] = [cp[r][c + 1], cp[r][c]];
        if (findMatches(cp).size > 0) return true;
      }
      if (r + 1 < BOARD_SIZE) {
        const cp = deepCopy(board);
        [cp[r][c], cp[r + 1][c]] = [cp[r + 1][c], cp[r][c]];
        if (findMatches(cp).size > 0) return true;
      }
    }
  }
  return false;
}

export function applyGravity(newBoard) {
  const fallMap = new Map();
  for (let c = 0; c < BOARD_SIZE; c++) {
    const col = [];
    for (let r = 0; r < BOARD_SIZE; r++) col.push(newBoard[r][c]);
    let writeRow = BOARD_SIZE - 1;
    const dropDist = new Array(BOARD_SIZE).fill(0);
    for (let r = BOARD_SIZE - 1; r >= 0; r--) {
      if (col[r] !== null) {
        dropDist[r] = writeRow - r;
        newBoard[writeRow][c] = col[r];
        if (writeRow !== r) newBoard[r][c] = null;
        writeRow--;
      }
    }
    for (let r = 0; r < BOARD_SIZE; r++) {
      if (dropDist[r] > 0) fallMap.set(`${r + dropDist[r]},${c}`, { dist: dropDist[r], isNew: false });
    }
    const emptyCount = writeRow + 1;
    for (let r = 0; r <= writeRow; r++) {
      newBoard[r][c] = randomCell();
      fallMap.set(`${r},${c}`, { dist: emptyCount + (writeRow - r), isNew: true });
    }
  }
  return fallMap;
}

export function triggerSpecials(brd, matched) {
  const toClear = new Set(matched);
  const processed = new Set();
  const queue = [...matched];
  while (queue.length > 0) {
    const key = queue.shift();
    if (processed.has(key)) continue;
    processed.add(key);
    toClear.add(key);
    const [r, c] = key.split(",").map(Number);
    const cell = brd[r]?.[c];
    if (!cell) continue;
    if (cell.special === "striped_h") {
      for (let cc = 0; cc < BOARD_SIZE; cc++) {
        const k = `${r},${cc}`;
        if (!toClear.has(k)) { toClear.add(k); queue.push(k); }
      }
    } else if (cell.special === "striped_v") {
      for (let rr = 0; rr < BOARD_SIZE; rr++) {
        const k = `${rr},${c}`;
        if (!toClear.has(k)) { toClear.add(k); queue.push(k); }
      }
    } else if (cell.special === "bomb") {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE) {
            const k = `${nr},${nc}`;
            if (!toClear.has(k)) { toClear.add(k); queue.push(k); }
          }
        }
      }
    } else if (cell.special === "rainbow") {
      const neighborTypes = {};
      for (const mk of matched) {
        const [mr, mc] = mk.split(",").map(Number);
        const mt = brd[mr]?.[mc]?.type;
        if (mt && mt !== "🌈") neighborTypes[mt] = (neighborTypes[mt] || 0) + 1;
      }
      let targetType = null, maxCount = 0;
      for (const [t, cnt] of Object.entries(neighborTypes)) {
        if (cnt > maxCount) { maxCount = cnt; targetType = t; }
      }
      if (!targetType) targetType = randomPiece();
      for (let rr = 0; rr < BOARD_SIZE; rr++) {
        for (let cc = 0; cc < BOARD_SIZE; cc++) {
          if (brd[rr][cc]?.type === targetType) {
            const k = `${rr},${cc}`;
            if (!toClear.has(k)) { toClear.add(k); queue.push(k); }
          }
        }
      }
    }
  }
  return toClear;
}
