import useGameState from "./useGameState";
import BoardCell from "./BoardCell";
import LevelClearedOverlay from "./LevelClearedOverlay";
import GameOverOverlay from "./GameOverOverlay";
import { BOARD_SIZE, CELL_SIZE } from "./game-config";
import "./three-match-puzzle.css";

export default function ThreeMatchPuzzle() {
  const {
    board, selected, score, combo, level, moves, animating,
    matchedCells, swapAnim, fallingCells, scorePopups, shakeCell,
    gameOver, levelCleared, highLevel, target, progress,
    handlePointerDown, handlePointerUp, nextLevel, resetGame, retryLevel,
  } = useGameState();

  const stats = [
    { label: "LEVEL", value: level + 1, color: "#ffeaa7" },
    { label: "SCORE", value: `${score}/${target}`, color: score >= target ? "#55efc4" : "#ffeaa7" },
    { label: "MOVES", value: moves, color: moves <= 5 ? "#ff6b6b" : "#74b9ff" },
  ];

  return (
    <div className="game-container">
      {[...Array(12)].map((_, i) => (
        <div
          key={i}
          className="star-particle"
          style={{
            left: `${Math.random() * 100}%`,
            fontSize: `${8 + Math.random() * 14}px`,
            animation: `starFloat ${8 + Math.random() * 12}s linear infinite`,
            animationDelay: `${Math.random() * 10}s`,
          }}
        >✦</div>
      ))}

      <div className="game-header">
        <h1 className="game-title">🍬 スリーマッチパズル 🍬</h1>
      </div>

      <div className="stats-row">
        {stats.map(({ label, value, color }) => (
          <div key={label} className="stat-card">
            <div className="stat-label">{label}</div>
            <div className="stat-value" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>

      <div className="progress-track">
        <div
          className={`progress-fill ${progress >= 1 ? "progress-fill--complete" : "progress-fill--active"}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="combo-area">
        {combo > 1 && <div className="combo-text">🔥 {combo}x COMBO! 🔥</div>}
      </div>

      <div className="board-wrapper">
        <div
          className="board-grid"
          style={{
            gridTemplateColumns: `repeat(${BOARD_SIZE}, ${CELL_SIZE})`,
            gridTemplateRows: `repeat(${BOARD_SIZE}, ${CELL_SIZE})`,
          }}
        >
          {board.map((row, r) =>
            row.map((cell, c) => (
              <BoardCell
                key={`${r}-${c}`}
                cell={cell}
                row={r}
                col={c}
                selected={selected}
                matchedCells={matchedCells}
                shakeCell={shakeCell}
                fallingCells={fallingCells}
                swapAnim={swapAnim}
                animating={animating}
                gameOver={gameOver}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
              />
            ))
          )}
        </div>
        {scorePopups.map((popup) => (
          <div
            key={popup.id}
            className="score-popup"
            style={{
              left: `calc(10px + ${popup.col} * (${CELL_SIZE} + 4px) + ${CELL_SIZE} / 2)`,
              top: `calc(10px + ${popup.row} * (${CELL_SIZE} + 4px))`,
            }}
          >
            +{popup.points}
          </div>
        ))}
      </div>

      {levelCleared && (
        <LevelClearedOverlay level={level} score={score} moves={moves} onNext={nextLevel} />
      )}

      {gameOver && (
        <GameOverOverlay
          level={level} score={score} target={target} highLevel={highLevel}
          onReset={resetGame} onRetry={retryLevel}
        />
      )}
    </div>
  );
}
