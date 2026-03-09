export default function LevelClearedOverlay({ level, score, moves, onNext }) {
  return (
    <div className="overlay-backdrop">
      <div className="overlay-panel overlay-panel--clear">
        <div className="overlay-icon">⭐</div>
        <h2 className="overlay-title overlay-title--clear">LEVEL {level + 1} CLEAR!</h2>
        <div className="overlay-subtitle" style={{ color: "rgba(255,255,255,0.7)" }}>SCORE</div>
        <div className="overlay-score">{score}</div>
        {moves > 0 && (
          <div style={{ color: "#74b9ff", fontSize: "13px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>
            残り {moves} 手 🎯
          </div>
        )}
        <button className="btn btn--next" onClick={onNext}>NEXT LEVEL →</button>
      </div>
    </div>
  );
}
