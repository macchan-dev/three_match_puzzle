import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { BOARD_SIZE, PIECE_TYPES } from "./game-config";
import {
  makeCell, randomPiece, cellType, deepCopy,
  isAdjacent, createBoard, findMatchGroups, allMatchedCells, findMatches,
  hasPossibleMoves, applyGravity, triggerSpecials,
} from "./game-logic";

// Helper: create a board from a 2D array of emoji strings
function boardFrom(grid) {
  return grid.map((row) => row.map((type) => (type ? makeCell(type) : null)));
}

// Helper: create an 8x8 board filled with a pattern that has no matches
function noMatchBoard() {
  const types = PIECE_TYPES;
  return Array.from({ length: BOARD_SIZE }, (_, r) =>
    Array.from({ length: BOARD_SIZE }, (_, c) => makeCell(types[(r * 3 + c) % types.length]))
  );
}

describe("makeCell", () => {
  it("creates a cell with type and default special", () => {
    const cell = makeCell("🍬");
    expect(cell).toEqual({ type: "🍬", special: null });
  });

  it("creates a cell with special", () => {
    const cell = makeCell("🍬", "bomb");
    expect(cell).toEqual({ type: "🍬", special: "bomb" });
  });
});

describe("cellType", () => {
  it("returns type for a valid cell", () => {
    expect(cellType(makeCell("🍭"))).toBe("🍭");
  });

  it("returns null for null cell", () => {
    expect(cellType(null)).toBeNull();
  });
});

describe("isAdjacent", () => {
  it("returns true for horizontally adjacent cells", () => {
    expect(isAdjacent(0, 0, 0, 1)).toBe(true);
  });

  it("returns true for vertically adjacent cells", () => {
    expect(isAdjacent(0, 0, 1, 0)).toBe(true);
  });

  it("returns false for diagonal cells", () => {
    expect(isAdjacent(0, 0, 1, 1)).toBe(false);
  });

  it("returns false for distant cells", () => {
    expect(isAdjacent(0, 0, 2, 0)).toBe(false);
  });

  it("returns false for same cell", () => {
    expect(isAdjacent(0, 0, 0, 0)).toBe(false);
  });
});

describe("deepCopy", () => {
  it("creates an independent copy", () => {
    const board = [[makeCell("🍬"), makeCell("🍭")]];
    const copy = deepCopy(board);
    copy[0][0].type = "🍫";
    expect(board[0][0].type).toBe("🍬");
  });

  it("preserves null cells", () => {
    const board = [[null, makeCell("🍬")]];
    const copy = deepCopy(board);
    expect(copy[0][0]).toBeNull();
    expect(copy[0][1].type).toBe("🍬");
  });
});

describe("createBoard", () => {
  it("creates an 8x8 board", () => {
    const board = createBoard();
    expect(board.length).toBe(BOARD_SIZE);
    board.forEach((row) => expect(row.length).toBe(BOARD_SIZE));
  });

  it("has no initial matches", () => {
    const board = createBoard();
    const matches = findMatches(board);
    expect(matches.size).toBe(0);
  });

  it("only contains valid piece types", () => {
    const board = createBoard();
    const validTypes = [...PIECE_TYPES];
    board.forEach((row) =>
      row.forEach((cell) => {
        expect(validTypes).toContain(cell.type);
      })
    );
  });
});

describe("findMatchGroups", () => {
  it("detects a horizontal match of 3", () => {
    const board = noMatchBoard();
    board[0][0] = makeCell("🍬");
    board[0][1] = makeCell("🍬");
    board[0][2] = makeCell("🍬");
    const groups = findMatchGroups(board);
    const hGroup = groups.find((g) => g.direction === "h" && g.type === "🍬");
    expect(hGroup).toBeDefined();
    expect(hGroup.length).toBe(3);
    expect(hGroup.cells.has("0,0")).toBe(true);
    expect(hGroup.cells.has("0,1")).toBe(true);
    expect(hGroup.cells.has("0,2")).toBe(true);
  });

  it("detects a vertical match of 3", () => {
    const board = noMatchBoard();
    // Use a type that doesn't appear in column 7 of noMatchBoard
    board[0][7] = makeCell("🍩");
    board[1][7] = makeCell("🍩");
    board[2][7] = makeCell("🍩");
    const groups = findMatchGroups(board);
    const vGroup = groups.find((g) => g.direction === "v" && g.type === "🍩" && g.cells.has("0,7"));
    expect(vGroup).toBeDefined();
    expect(vGroup.length).toBe(3);
  });

  it("detects a match of 4", () => {
    const board = noMatchBoard();
    board[3][0] = makeCell("🍪");
    board[3][1] = makeCell("🍪");
    board[3][2] = makeCell("🍪");
    board[3][3] = makeCell("🍪");
    const groups = findMatchGroups(board);
    const group = groups.find((g) => g.type === "🍪" && g.length === 4);
    expect(group).toBeDefined();
  });

  it("detects a match of 5", () => {
    const board = noMatchBoard();
    board[2][0] = makeCell("🧁");
    board[2][1] = makeCell("🧁");
    board[2][2] = makeCell("🧁");
    board[2][3] = makeCell("🧁");
    board[2][4] = makeCell("🧁");
    const groups = findMatchGroups(board);
    const group = groups.find((g) => g.type === "🧁" && g.length >= 5);
    expect(group).toBeDefined();
    expect(group.length).toBeGreaterThanOrEqual(5);
  });

  it("returns empty for no matches", () => {
    const board = noMatchBoard();
    const groups = findMatchGroups(board);
    expect(groups.length).toBe(0);
  });

  it("ignores rainbow pieces", () => {
    const board = noMatchBoard();
    board[0][0] = makeCell("🌈", "rainbow");
    board[0][1] = makeCell("🌈", "rainbow");
    board[0][2] = makeCell("🌈", "rainbow");
    const groups = findMatchGroups(board);
    const rainbowGroup = groups.find((g) => g.type === "🌈");
    expect(rainbowGroup).toBeUndefined();
  });
});

describe("allMatchedCells", () => {
  it("flattens multiple groups into a single set", () => {
    const groups = [
      { cells: new Set(["0,0", "0,1", "0,2"]), length: 3, direction: "h", type: "🍬" },
      { cells: new Set(["1,0", "2,0", "3,0"]), length: 3, direction: "v", type: "🍭" },
    ];
    const matched = allMatchedCells(groups);
    expect(matched.size).toBe(6);
  });

  it("deduplicates overlapping cells", () => {
    const groups = [
      { cells: new Set(["0,0", "0,1", "0,2"]), length: 3, direction: "h", type: "🍬" },
      { cells: new Set(["0,0", "1,0", "2,0"]), length: 3, direction: "v", type: "🍬" },
    ];
    const matched = allMatchedCells(groups);
    expect(matched.size).toBe(5);
  });
});

describe("hasPossibleMoves", () => {
  it("returns true for a board with possible swaps", () => {
    const board = noMatchBoard();
    // Place two same pieces with one different between, swappable
    board[0][0] = makeCell("🍬");
    board[0][1] = makeCell("🍭");
    board[0][2] = makeCell("🍬");
    board[0][3] = makeCell("🍬");
    expect(hasPossibleMoves(board)).toBe(true);
  });

  it("returns true when rainbow piece exists", () => {
    const board = noMatchBoard();
    board[0][0] = makeCell("🌈", "rainbow");
    expect(hasPossibleMoves(board)).toBe(true);
  });
});

describe("applyGravity", () => {
  let randomSpy;

  beforeEach(() => {
    let callCount = 0;
    randomSpy = vi.spyOn(Math, "random").mockImplementation(() => {
      return (callCount++ % PIECE_TYPES.length) / PIECE_TYPES.length;
    });
  });

  afterEach(() => {
    randomSpy.mockRestore();
  });

  it("drops pieces down to fill null gaps", () => {
    const board = noMatchBoard();
    const original = board[7][0].type;
    board[6][0] = null;
    applyGravity(board);
    // Row 7 should keep its piece, row 6 should now have what was in row 5, etc.
    expect(board[7][0].type).toBe(original);
    // No null cells should remain
    for (let r = 0; r < BOARD_SIZE; r++) {
      expect(board[r][0]).not.toBeNull();
    }
  });

  it("fills empty top rows with new pieces", () => {
    const board = noMatchBoard();
    board[0][3] = null;
    board[1][3] = null;
    board[2][3] = null;
    applyGravity(board);
    for (let r = 0; r < BOARD_SIZE; r++) {
      expect(board[r][3]).not.toBeNull();
    }
  });
});

describe("triggerSpecials", () => {
  it("striped_h clears entire row", () => {
    const board = noMatchBoard();
    board[3][4] = makeCell("🍬", "striped_h");
    const matched = new Set(["3,4"]);
    const result = triggerSpecials(board, matched);
    for (let c = 0; c < BOARD_SIZE; c++) {
      expect(result.has(`3,${c}`)).toBe(true);
    }
  });

  it("striped_v clears entire column", () => {
    const board = noMatchBoard();
    board[2][5] = makeCell("🍭", "striped_v");
    const matched = new Set(["2,5"]);
    const result = triggerSpecials(board, matched);
    for (let r = 0; r < BOARD_SIZE; r++) {
      expect(result.has(`${r},5`)).toBe(true);
    }
  });

  it("bomb clears 3x3 area", () => {
    const board = noMatchBoard();
    board[4][4] = makeCell("🍫", "bomb");
    const matched = new Set(["4,4"]);
    const result = triggerSpecials(board, matched);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        expect(result.has(`${4 + dr},${4 + dc}`)).toBe(true);
      }
    }
    expect(result.size).toBe(9);
  });

  it("bomb at corner only clears valid cells", () => {
    const board = noMatchBoard();
    board[0][0] = makeCell("🍫", "bomb");
    const matched = new Set(["0,0"]);
    const result = triggerSpecials(board, matched);
    expect(result.has("0,0")).toBe(true);
    expect(result.has("0,1")).toBe(true);
    expect(result.has("1,0")).toBe(true);
    expect(result.has("1,1")).toBe(true);
    // Should not include negative indices
    expect(result.size).toBe(4);
  });

  it("rainbow clears all pieces of the most common matched type", () => {
    const board = noMatchBoard();
    board[0][0] = makeCell("🌈", "rainbow");
    board[1][0] = makeCell("🍬");
    board[2][0] = makeCell("🍬");
    board[3][3] = makeCell("🍬");
    board[5][5] = makeCell("🍬");
    const matched = new Set(["0,0", "1,0", "2,0"]);
    const result = triggerSpecials(board, matched);
    expect(result.has("3,3")).toBe(true);
    expect(result.has("5,5")).toBe(true);
  });

  it("does not expand for normal pieces", () => {
    const board = noMatchBoard();
    const matched = new Set(["0,0", "0,1", "0,2"]);
    const result = triggerSpecials(board, matched);
    expect(result.size).toBe(3);
  });
});
