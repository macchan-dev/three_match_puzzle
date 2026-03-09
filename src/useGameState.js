import { useState, useEffect, useCallback, useRef } from "react";
import {
  makeCell, deepCopy, createBoard, findMatchGroups, allMatchedCells,
  findMatches, hasPossibleMoves, applyGravity, triggerSpecials, isAdjacent,
} from "./game-logic";
import {
  BOARD_SIZE, LEVELS, SWAP_DURATION, FALL_DURATION, POP_DURATION,
  GRAVITY_DELAY, SWIPE_THRESHOLD, POPUP_LIFETIME, SHAKE_DURATION,
  POINTS_PER_CELL, RAINBOW_POINTS_PER_CELL,
} from "./game-config";

export default function useGameState() {
  const [board, setBoard] = useState(createBoard);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [level, setLevel] = useState(0);
  const [moves, setMoves] = useState(LEVELS[0].moves);
  const [animating, setAnimating] = useState(false);
  const [matchedCells, setMatchedCells] = useState(new Set());
  const [swapAnim, setSwapAnim] = useState(null);
  const [fallingCells, setFallingCells] = useState(new Map());
  const [scorePopups, setScorePopups] = useState([]);
  const [shakeCell, setShakeCell] = useState(null);
  const [gameOver, setGameOver] = useState(false);
  const [levelCleared, setLevelCleared] = useState(false);
  const [highLevel, setHighLevel] = useState(0);
  const popupId = useRef(0);
  const touchStart = useRef(null);

  const currentLevel = LEVELS[Math.min(level, LEVELS.length - 1)];
  const target = currentLevel.target;
  const progress = Math.min(score / target, 1);

  const addPopup = useCallback((row, col, points) => {
    const id = popupId.current++;
    setScorePopups((prev) => [...prev, { id, row, col, points }]);
    setTimeout(() => setScorePopups((prev) => prev.filter((p) => p.id !== id)), POPUP_LIFETIME);
  }, []);

  const animateGravity = useCallback(async (newBoard) => {
    const fallMap = applyGravity(newBoard);
    setFallingCells(fallMap);
    setBoard(deepCopy(newBoard));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    setFallingCells(new Map());
    await new Promise((res) => setTimeout(res, FALL_DURATION + GRAVITY_DELAY));
  }, []);

  const processBoard = useCallback(
    async (b, comboLevel = 0) => {
      const groups = findMatchGroups(b);
      const basicMatched = allMatchedCells(groups);
      if (basicMatched.size === 0) {
        setCombo(0);
        if (!hasPossibleMoves(b)) setGameOver(true);
        return b;
      }

      const specialSpawns = [];
      for (const group of groups) {
        const cells = Array.from(group.cells).map((k) => k.split(",").map(Number));
        if (group.length === 4) {
          const mid = cells[Math.floor(cells.length / 2)];
          specialSpawns.push({ r: mid[0], c: mid[1], special: group.direction === "h" ? "striped_v" : "striped_h", type: group.type });
        } else if (group.length >= 5) {
          const mid = cells[Math.floor(cells.length / 2)];
          specialSpawns.push({ r: mid[0], c: mid[1], special: "rainbow", type: "🌈" });
        }
      }
      for (let i = 0; i < groups.length; i++) {
        for (let j = i + 1; j < groups.length; j++) {
          if (groups[i].type === groups[j].type && groups[i].direction !== groups[j].direction) {
            for (const c of groups[i].cells) {
              if (groups[j].cells.has(c)) {
                const [r, col] = c.split(",").map(Number);
                const idx = specialSpawns.findIndex((s) => s.r === r && s.c === col);
                if (idx >= 0) specialSpawns.splice(idx, 1);
                specialSpawns.push({ r, c: col, special: "bomb", type: groups[i].type });
                break;
              }
            }
          }
        }
      }

      const allToClear = triggerSpecials(b, basicMatched);
      setCombo(comboLevel + 1);
      setMatchedCells(allToClear);
      await new Promise((res) => setTimeout(res, POP_DURATION + 100));

      const newBoard = deepCopy(b);
      const points = allToClear.size * POINTS_PER_CELL * (comboLevel + 1);
      setScore((s) => s + points);

      const matchArr = Array.from(allToClear);
      if (matchArr.length > 0) {
        const [mr, mc] = matchArr[Math.floor(matchArr.length / 2)].split(",").map(Number);
        addPopup(mr, mc, points);
      }

      allToClear.forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        newBoard[r][c] = null;
      });

      for (const spawn of specialSpawns) {
        newBoard[spawn.r][spawn.c] = makeCell(spawn.type, spawn.special);
      }

      setMatchedCells(new Set());
      await animateGravity(newBoard);
      return processBoard(newBoard, comboLevel + 1);
    },
    [addPopup, animateGravity]
  );

  const handleSwap = useCallback(
    async (r1, c1, r2, c2) => {
      if (animating || gameOver || levelCleared || moves <= 0) return;
      if (!isAdjacent(r1, c1, r2, c2)) return;
      if (r2 < 0 || r2 >= BOARD_SIZE || c2 < 0 || c2 >= BOARD_SIZE) return;

      setAnimating(true);
      setSelected(null);

      setSwapAnim({ r1, c1, r2, c2 });
      await new Promise((res) => setTimeout(res, SWAP_DURATION));
      setSwapAnim(null);

      const newBoard = deepCopy(board);
      const cell1 = newBoard[r1][c1];
      const cell2 = newBoard[r2][c2];
      const isRainbow1 = cell1?.special === "rainbow";
      const isRainbow2 = cell2?.special === "rainbow";

      if (isRainbow1 || isRainbow2) {
        const rainbowR = isRainbow1 ? r1 : r2;
        const rainbowC = isRainbow1 ? c1 : c2;
        const otherCell = isRainbow1 ? cell2 : cell1;
        const targetType = otherCell?.type;

        if (targetType && targetType !== "🌈") {
          const toClear = new Set([`${rainbowR},${rainbowC}`]);
          for (let r = 0; r < BOARD_SIZE; r++)
            for (let c = 0; c < BOARD_SIZE; c++)
              if (newBoard[r][c]?.type === targetType) toClear.add(`${r},${c}`);
          const expanded = triggerSpecials(newBoard, toClear);
          setMatchedCells(expanded);
          await new Promise((res) => setTimeout(res, POP_DURATION + 100));
          const points = expanded.size * RAINBOW_POINTS_PER_CELL;
          setScore((s) => s + points);
          addPopup(rainbowR, rainbowC, points);
          expanded.forEach((key) => { const [r, c] = key.split(",").map(Number); newBoard[r][c] = null; });
          setMatchedCells(new Set());
          await animateGravity(newBoard);
          setMoves((m) => m - 1);
          const finalBoard = await processBoard(newBoard);
          setBoard(finalBoard);
          setAnimating(false);
          return;
        }
      }

      [newBoard[r1][c1], newBoard[r2][c2]] = [newBoard[r2][c2], newBoard[r1][c1]];
      const matches = findMatches(newBoard);
      if (matches.size === 0) {
        setSwapAnim({ r1: r2, c1: c2, r2: r1, c2: c1 });
        await new Promise((res) => setTimeout(res, SWAP_DURATION));
        setSwapAnim(null);
        setShakeCell(`${r1},${c1}`);
        setTimeout(() => setShakeCell(null), SHAKE_DURATION);
        setAnimating(false);
        return;
      }

      setBoard(newBoard);
      setMoves((m) => m - 1);
      const finalBoard = await processBoard(newBoard);
      setBoard(finalBoard);
      setAnimating(false);
    },
    [animating, board, gameOver, levelCleared, moves, processBoard, addPopup, animateGravity]
  );

  const handleClick = useCallback(
    (row, col) => {
      if (animating || gameOver || levelCleared || moves <= 0) return;
      if (!selected) { setSelected({ row, col }); return; }
      if (selected.row === row && selected.col === col) { setSelected(null); return; }
      if (isAdjacent(selected.row, selected.col, row, col)) { handleSwap(selected.row, selected.col, row, col); return; }
      setSelected({ row, col });
    },
    [animating, gameOver, levelCleared, moves, selected, handleSwap]
  );

  const handlePointerDown = useCallback((e, row, col) => {
    touchStart.current = { row, col, x: e.clientX, y: e.clientY };
  }, []);

  const handlePointerUp = useCallback(
    (e, row, col) => {
      if (!touchStart.current) return;
      const { row: sr, col: sc, x: sx, y: sy } = touchStart.current;
      touchStart.current = null;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) { handleClick(row, col); return; }
      let tr = sr, tc = sc;
      if (Math.abs(dx) > Math.abs(dy)) tc += dx > 0 ? 1 : -1;
      else tr += dy > 0 ? 1 : -1;
      handleSwap(sr, sc, tr, tc);
    },
    [handleClick, handleSwap]
  );

  useEffect(() => {
    if (animating || levelCleared || gameOver) return;
    if (score >= target) { setLevelCleared(true); setHighLevel((h) => Math.max(h, level + 1)); }
    else if (moves <= 0) setGameOver(true);
  }, [moves, animating, score, target, level, levelCleared, gameOver]);

  const clearState = () => {
    setCombo(0);
    setSelected(null);
    setMatchedCells(new Set());
    setFallingCells(new Map());
    setScorePopups([]);
  };

  const nextLevel = () => {
    const next = level + 1;
    const nextLvl = LEVELS[Math.min(next, LEVELS.length - 1)];
    setLevel(next);
    setBoard(createBoard());
    setScore(0);
    setMoves(nextLvl.moves);
    setLevelCleared(false);
    clearState();
  };

  const resetGame = () => {
    setBoard(createBoard());
    setScore(0);
    setLevel(0);
    setMoves(LEVELS[0].moves);
    setGameOver(false);
    setLevelCleared(false);
    clearState();
  };

  const retryLevel = () => {
    setBoard(createBoard());
    setScore(0);
    setMoves(currentLevel.moves);
    setGameOver(false);
    clearState();
  };

  return {
    board, selected, score, combo, level, moves, animating,
    matchedCells, swapAnim, fallingCells, scorePopups, shakeCell,
    gameOver, levelCleared, highLevel, target, progress,
    handlePointerDown, handlePointerUp, nextLevel, resetGame, retryLevel,
  };
}
