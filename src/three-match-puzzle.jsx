import { useState, useEffect, useCallback, useRef } from "react";
import {
  BOARD_SIZE, makeCell, randomPiece, randomCell, deepCopy,
  createBoard, findMatchGroups, allMatchedCells, findMatches,
  hasPossibleMoves, applyGravity, triggerSpecials, isAdjacent,
} from "./game-logic";

const SWAP_DURATION = 250;
const FALL_DURATION = 300;
const POP_DURATION = 200;

const LEVELS = [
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

const PIECE_COLORS = {
  "🍬": { bg: "linear-gradient(135deg, #ff6b6b, #ee5a24)", shadow: "#c0392b" },
  "🍭": { bg: "linear-gradient(135deg, #a29bfe, #6c5ce7)", shadow: "#4834d4" },
  "🍫": { bg: "linear-gradient(135deg, #fdcb6e, #e17055)", shadow: "#d35400" },
  "🍩": { bg: "linear-gradient(135deg, #fd79a8, #e84393)", shadow: "#b71540" },
  "🍪": { bg: "linear-gradient(135deg, #55efc4, #00b894)", shadow: "#009432" },
  "🧁": { bg: "linear-gradient(135deg, #74b9ff, #0984e3)", shadow: "#0652DD" },
  "🌈": { bg: "conic-gradient(from 0deg, #ff6b6b, #fdcb6e, #55efc4, #74b9ff, #a29bfe, #fd79a8, #ff6b6b)", shadow: "#6c5ce7" },
};

export default function ThreeMatchPuzzle() {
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
  const SWIPE_THRESHOLD = 20;

  const addPopup = useCallback((row, col, points) => {
    const id = popupId.current++;
    setScorePopups((prev) => [...prev, { id, row, col, points }]);
    setTimeout(() => setScorePopups((prev) => prev.filter((p) => p.id !== id)), 800);
  }, []);

  const animateGravity = useCallback(async (newBoard) => {
    const fallMap = applyGravity(newBoard);
    setFallingCells(fallMap);
    setBoard(deepCopy(newBoard));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    setFallingCells(new Map());
    await new Promise((res) => setTimeout(res, FALL_DURATION + 80));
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

      // Determine special piece spawns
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
      // L/T shape → bomb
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
      const points = allToClear.size * 10 * (comboLevel + 1);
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
    [addPopup, triggerSpecials, animateGravity]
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

      // Rainbow swap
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
          const points = expanded.size * 15;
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
        setTimeout(() => setShakeCell(null), 400);
        setAnimating(false);
        return;
      }

      setBoard(newBoard);
      setMoves((m) => m - 1);
      const finalBoard = await processBoard(newBoard);
      setBoard(finalBoard);
      setAnimating(false);
    },
    [animating, board, gameOver, levelCleared, moves, processBoard, triggerSpecials, addPopup, animateGravity]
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

  const currentLevel = LEVELS[Math.min(level, LEVELS.length - 1)];
  const target = currentLevel.target;
  const progress = Math.min(score / target, 1);

  useEffect(() => {
    if (animating || levelCleared || gameOver) return;
    if (score >= target) { setLevelCleared(true); setHighLevel((h) => Math.max(h, level + 1)); }
    else if (moves <= 0) setGameOver(true);
  }, [moves, animating, score, target, level, levelCleared, gameOver]);

  const nextLevel = () => {
    const next = level + 1;
    const nextLvl = LEVELS[Math.min(next, LEVELS.length - 1)];
    setLevel(next); setBoard(createBoard()); setScore(0); setMoves(nextLvl.moves);
    setCombo(0); setSelected(null); setLevelCleared(false);
    setMatchedCells(new Set()); setFallingCells(new Map()); setScorePopups([]);
  };

  const resetGame = () => {
    setBoard(createBoard()); setScore(0); setLevel(0); setMoves(LEVELS[0].moves);
    setCombo(0); setSelected(null); setGameOver(false); setLevelCleared(false);
    setMatchedCells(new Set()); setFallingCells(new Map()); setScorePopups([]);
  };

  const getCellStyle = (r, c) => {
    const cell = board[r][c];
    if (!cell) return {};
    const colors = PIECE_COLORS[cell.type] || PIECE_COLORS["🌈"];
    const isSelected = selected?.row === r && selected?.col === c;
    const isMatched = matchedCells.has(`${r},${c}`);
    const isShaking = shakeCell === `${r},${c}`;
    const fallInfo = fallingCells.get(`${r},${c}`);

    let transform = "";
    let transition = `all ${SWAP_DURATION}ms cubic-bezier(0.25, 0.46, 0.45, 0.94)`;

    if (swapAnim) {
      if (r === swapAnim.r1 && c === swapAnim.c1) {
        transform = `translate(${(swapAnim.c2 - swapAnim.c1) * 100}%, ${(swapAnim.r2 - swapAnim.r1) * 100}%)`;
      } else if (r === swapAnim.r2 && c === swapAnim.c2) {
        transform = `translate(${(swapAnim.c1 - swapAnim.c2) * 100}%, ${(swapAnim.r1 - swapAnim.r2) * 100}%)`;
      }
    }
    if (fallInfo) {
      transform = `translateY(${-fallInfo.dist * 100}%)`;
      transition = "none";
    } else if (!swapAnim && !isMatched && !isSelected) {
      transition = `transform ${FALL_DURATION}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${r * 15}ms, opacity ${POP_DURATION}ms ease, box-shadow 0.2s ease`;
    }
    if (isSelected) transform += " scale(1.15)";
    if (isMatched) transform += " scale(0) rotate(180deg)";

    let animation = "";
    if (isShaking) animation = "shake 0.4s ease-in-out";
    else if (cell.special === "rainbow" && !isMatched) animation = "rainbowSpin 3s linear infinite";
    else if (cell.special === "bomb" && !isMatched) animation = "bombPulse 1.5s ease-in-out infinite";

    let bg = colors.bg;
    if (cell.special === "rainbow") bg = "conic-gradient(from 0deg, #ff6b6b, #fdcb6e, #55efc4, #74b9ff, #a29bfe, #fd79a8, #ff6b6b)";

    let border = "none";
    if (cell.special === "striped_h" || cell.special === "striped_v") border = "2px solid rgba(255,255,255,0.6)";
    if (cell.special === "bomb") border = "2px solid #ffeaa7";

    return {
      background: bg,
      boxShadow: isSelected
        ? `0 0 0 3px #fff, 0 0 20px rgba(255,255,255,0.5), 0 4px 8px ${colors.shadow}88`
        : cell.special === "rainbow" ? `0 0 14px rgba(255,255,255,0.5), 0 3px 6px ${colors.shadow}66`
        : cell.special === "bomb" ? `0 0 10px rgba(255,234,167,0.5), 0 3px 6px ${colors.shadow}66`
        : `0 3px 6px ${colors.shadow}66, inset 0 1px 2px rgba(255,255,255,0.3)`,
      transform, transition, animation, border,
      opacity: isMatched ? 0 : 1,
      cursor: animating || gameOver ? "default" : "pointer",
    };
  };

  const renderOverlay = (cell) => {
    if (!cell?.special) return null;
    const base = { position: "absolute", pointerEvents: "none", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "12px" };
    if (cell.special === "striped_h") return <div style={base}><div style={{ width: "75%", height: "2px", background: "rgba(255,255,255,0.85)", boxShadow: "0 0 6px rgba(255,255,255,0.5)" }} /></div>;
    if (cell.special === "striped_v") return <div style={base}><div style={{ width: "2px", height: "75%", background: "rgba(255,255,255,0.85)", boxShadow: "0 0 6px rgba(255,255,255,0.5)" }} /></div>;
    if (cell.special === "bomb") return <div style={{ ...base, fontSize: "55%" }}>💥</div>;
    if (cell.special === "rainbow") return <div style={{ ...base, fontSize: "65%" }}>✨</div>;
    return null;
  };

  const cellSize = "min(9vw, 9vh, 52px)";

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg, #0c0015 0%, #1a0533 30%, #2d1b69 60%, #1a0533 100%)",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      fontFamily: "'Fredoka One', 'Baloo 2', sans-serif", overflow: "hidden", position: "relative", padding: "12px",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Fredoka+One&family=Baloo+2:wght@500;700&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }
        @keyframes popUp { 0%{transform:translateY(0) scale(0.5);opacity:1} 100%{transform:translateY(-60px) scale(1.2);opacity:0} }
        @keyframes comboFlash { 0%{transform:scale(0.5);opacity:0} 50%{transform:scale(1.3);opacity:1} 100%{transform:scale(1);opacity:1} }
        @keyframes gameOverIn { 0%{transform:scale(0.3) rotate(-10deg);opacity:0} 70%{transform:scale(1.1) rotate(2deg)} 100%{transform:scale(1) rotate(0deg);opacity:1} }
        @keyframes starFloat { 0%{transform:translateY(100vh) rotate(0deg);opacity:0} 10%{opacity:0.6} 90%{opacity:0.6} 100%{transform:translateY(-10vh) rotate(720deg);opacity:0} }
        @keyframes rainbowSpin { 0%{filter:hue-rotate(0deg)} 100%{filter:hue-rotate(360deg)} }
        @keyframes bombPulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.08)} }
      `}</style>

      {[...Array(12)].map((_, i) => (
        <div key={i} style={{ position: "fixed", left: `${Math.random() * 100}%`, fontSize: `${8 + Math.random() * 14}px`, animation: `starFloat ${8 + Math.random() * 12}s linear infinite`, animationDelay: `${Math.random() * 10}s`, pointerEvents: "none", opacity: 0.4, zIndex: 0 }}>✦</div>
      ))}

      <div style={{ textAlign: "center", marginBottom: "12px", zIndex: 1 }}>
        <h1 style={{ fontSize: "clamp(24px, 5vw, 36px)", margin: 0, background: "linear-gradient(135deg, #ffeaa7, #fdcb6e, #f39c12, #e17055)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", letterSpacing: "2px", fontFamily: "'Fredoka One', cursive" }}>
          🍬 スリーマッチパズル 🍬
        </h1>
      </div>

      <div style={{ display: "flex", gap: "16px", marginBottom: "12px", zIndex: 1, flexWrap: "wrap", justifyContent: "center" }}>
        {[
          { label: "LEVEL", value: level + 1, color: "#ffeaa7" },
          { label: "SCORE", value: `${score}/${target}`, color: score >= target ? "#55efc4" : "#ffeaa7" },
          { label: "MOVES", value: moves, color: moves <= 5 ? "#ff6b6b" : "#74b9ff" },
        ].map(({ label, value, color }) => (
          <div key={label} style={{ background: "rgba(255,255,255,0.08)", borderRadius: "14px", padding: "6px 18px", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.12)", textAlign: "center", minWidth: "80px" }}>
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)", letterSpacing: "2px", fontFamily: "'Baloo 2', cursive" }}>{label}</div>
            <div style={{ fontSize: "clamp(20px, 4vw, 28px)", fontWeight: 700, color, fontFamily: "'Fredoka One', cursive" }}>{value}</div>
          </div>
        ))}
      </div>

      <div style={{ width: "min(85vw, 440px)", height: "10px", background: "rgba(255,255,255,0.1)", borderRadius: "5px", marginBottom: "4px", overflow: "hidden", zIndex: 1, border: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ height: "100%", width: `${progress * 100}%`, background: progress >= 1 ? "linear-gradient(90deg, #55efc4, #00b894)" : "linear-gradient(90deg, #fdcb6e, #e17055)", borderRadius: "5px", transition: "width 0.3s ease-out", boxShadow: progress >= 1 ? "0 0 10px rgba(85,239,196,0.5)" : "0 0 8px rgba(225,112,85,0.3)" }} />
      </div>

      <div style={{ height: "32px", marginBottom: "8px", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}>
        {combo > 1 && (
          <div style={{ color: "#ffeaa7", fontSize: "clamp(16px, 3vw, 22px)", fontWeight: 700, animation: "comboFlash 0.4s ease-out", textShadow: "0 0 20px rgba(255,234,167,0.6)", fontFamily: "'Fredoka One', cursive" }}>
            🔥 {combo}x COMBO! 🔥
          </div>
        )}
      </div>

      <div style={{ position: "relative", background: "rgba(255,255,255,0.05)", borderRadius: "18px", padding: "10px", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)", zIndex: 1, touchAction: "none" }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${BOARD_SIZE}, ${cellSize})`, gridTemplateRows: `repeat(${BOARD_SIZE}, ${cellSize})`, gap: "4px" }}>
          {board.map((row, r) =>
            row.map((cell, c) => (
              <div
                key={`${r}-${c}`}
                onPointerDown={(e) => handlePointerDown(e, r, c)}
                onPointerUp={(e) => handlePointerUp(e, r, c)}
                style={{ width: cellSize, height: cellSize, borderRadius: "12px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: `calc(${cellSize} * 0.5)`, userSelect: "none", position: "relative", overflow: "hidden", ...getCellStyle(r, c) }}
              >
                {cell?.type || ""}
                {renderOverlay(cell)}
              </div>
            ))
          )}
        </div>
        {scorePopups.map((popup) => (
          <div key={popup.id} style={{ position: "absolute", left: `calc(10px + ${popup.col} * (${cellSize} + 4px) + ${cellSize} / 2)`, top: `calc(10px + ${popup.row} * (${cellSize} + 4px))`, transform: "translateX(-50%)", color: "#ffeaa7", fontSize: "clamp(14px, 2.5vw, 20px)", fontWeight: 700, pointerEvents: "none", animation: "popUp 0.8s ease-out forwards", textShadow: "0 2px 8px rgba(0,0,0,0.6)", fontFamily: "'Fredoka One', cursive", zIndex: 10 }}>
            +{popup.points}
          </div>
        ))}
      </div>

      {/* Level Cleared */}
      {levelCleared && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, backdropFilter: "blur(8px)" }}>
          <div style={{ background: "linear-gradient(160deg, #0a3d0c, #1a0533)", borderRadius: "24px", padding: "32px 40px", textAlign: "center", border: "1px solid rgba(85,239,196,0.3)", boxShadow: "0 16px 64px rgba(0,0,0,0.5), 0 0 40px rgba(85,239,196,0.15)", animation: "gameOverIn 0.5s ease-out", maxWidth: "90vw" }}>
            <div style={{ fontSize: "40px", marginBottom: "8px" }}>⭐</div>
            <h2 style={{ margin: "0 0 8px", background: "linear-gradient(135deg, #55efc4, #00b894)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "'Fredoka One', cursive", fontSize: "28px" }}>LEVEL {level + 1} CLEAR!</h2>
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "14px", marginBottom: "4px", fontFamily: "'Baloo 2', cursive" }}>SCORE</div>
            <div style={{ color: "#ffeaa7", fontSize: "36px", fontWeight: 700, fontFamily: "'Fredoka One', cursive", marginBottom: "4px" }}>{score}</div>
            {moves > 0 && <div style={{ color: "#74b9ff", fontSize: "13px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>残り {moves} 手 🎯</div>}
            <button onClick={nextLevel} style={{ background: "linear-gradient(135deg, #55efc4, #00b894)", border: "none", borderRadius: "14px", padding: "12px 36px", color: "#fff", fontSize: "18px", fontWeight: 700, cursor: "pointer", fontFamily: "'Fredoka One', cursive", boxShadow: "0 4px 16px rgba(0,184,148,0.4)", transition: "transform 0.15s ease" }} onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")} onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}>NEXT LEVEL →</button>
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameOver && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, backdropFilter: "blur(8px)" }}>
          <div style={{ background: "linear-gradient(160deg, #2d1b69, #1a0533)", borderRadius: "24px", padding: "32px 40px", textAlign: "center", border: "1px solid rgba(255,255,255,0.15)", boxShadow: "0 16px 64px rgba(0,0,0,0.5)", animation: "gameOverIn 0.5s ease-out", maxWidth: "90vw" }}>
            <div style={{ fontSize: "40px", marginBottom: "8px" }}>💔</div>
            <h2 style={{ margin: "0 0 8px", background: "linear-gradient(135deg, #ff6b6b, #e17055)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontFamily: "'Fredoka One', cursive", fontSize: "28px" }}>GAME OVER</h2>
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "14px", marginBottom: "4px", fontFamily: "'Baloo 2', cursive" }}>LEVEL {level + 1} — {score} / {target}</div>
            <div style={{ color: "#ff6b6b", fontSize: "16px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>目標スコアに届かなかった…</div>
            {highLevel > 0 && <div style={{ color: "#55efc4", fontSize: "13px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>最高到達 LEVEL {highLevel}</div>}
            <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
              <button onClick={resetGame} style={{ background: "linear-gradient(135deg, #fdcb6e, #e17055)", border: "none", borderRadius: "14px", padding: "12px 28px", color: "#fff", fontSize: "16px", fontWeight: 700, cursor: "pointer", fontFamily: "'Fredoka One', cursive", boxShadow: "0 4px 16px rgba(225,112,85,0.4)", transition: "transform 0.15s ease" }} onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")} onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}>LEVEL 1から</button>
              <button onClick={() => { setBoard(createBoard()); setScore(0); setMoves(currentLevel.moves); setCombo(0); setSelected(null); setGameOver(false); setMatchedCells(new Set()); setFallingCells(new Map()); setScorePopups([]); }} style={{ background: "linear-gradient(135deg, #74b9ff, #0984e3)", border: "none", borderRadius: "14px", padding: "12px 28px", color: "#fff", fontSize: "16px", fontWeight: 700, cursor: "pointer", fontFamily: "'Fredoka One', cursive", boxShadow: "0 4px 16px rgba(9,132,227,0.4)", transition: "transform 0.15s ease" }} onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")} onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}>リトライ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
