import { memo } from "react";
import {
  PIECE_COLORS, CELL_SIZE, SWAP_DURATION, FALL_DURATION, POP_DURATION, FALL_STAGGER,
} from "./game-config";

function getCellStyle(cell, r, c, selected, matchedCells, shakeCell, fallingCells, swapAnim, animating, gameOver) {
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
    transition = `transform ${FALL_DURATION}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${r * FALL_STAGGER}ms, opacity ${POP_DURATION}ms ease, box-shadow 0.2s ease`;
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
}

function renderOverlay(cell) {
  if (!cell?.special) return null;
  if (cell.special === "striped_h") return <div className="cell-overlay"><div className="cell-overlay--stripe-h" /></div>;
  if (cell.special === "striped_v") return <div className="cell-overlay"><div className="cell-overlay--stripe-v" /></div>;
  if (cell.special === "bomb") return <div className="cell-overlay" style={{ fontSize: "55%" }}>💥</div>;
  if (cell.special === "rainbow") return <div className="cell-overlay" style={{ fontSize: "65%" }}>✨</div>;
  return null;
}

function BoardCell({ cell, row, col, selected, matchedCells, shakeCell, fallingCells, swapAnim, animating, gameOver, onPointerDown, onPointerUp }) {
  const dynamicStyle = getCellStyle(cell, row, col, selected, matchedCells, shakeCell, fallingCells, swapAnim, animating, gameOver);

  return (
    <div
      className="cell"
      onPointerDown={(e) => onPointerDown(e, row, col)}
      onPointerUp={(e) => onPointerUp(e, row, col)}
      style={{ width: CELL_SIZE, height: CELL_SIZE, fontSize: `calc(${CELL_SIZE} * 0.5)`, ...dynamicStyle }}
    >
      {cell?.type || ""}
      {renderOverlay(cell)}
    </div>
  );
}

export default memo(BoardCell);
