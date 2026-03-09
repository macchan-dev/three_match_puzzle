export default function GameOverOverlay({ level, score, target, highLevel, onReset, onRetry }) {
  return (
    <div className="overlay-backdrop">
      <div className="overlay-panel overlay-panel--gameover">
        <div className="overlay-icon">💔</div>
        <h2 className="overlay-title overlay-title--gameover">GAME OVER</h2>
        <div className="overlay-subtitle" style={{ color: "rgba(255,255,255,0.7)" }}>
          LEVEL {level + 1} — {score} / {target}
        </div>
        <div style={{ color: "#ff6b6b", fontSize: "16px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>
          目標スコアに届かなかった…
        </div>
        {highLevel > 0 && (
          <div style={{ color: "#55efc4", fontSize: "13px", marginBottom: "16px", fontFamily: "'Baloo 2', cursive" }}>
            最高到達 LEVEL {highLevel}
          </div>
        )}
        <div className="btn-row">
          <button className="btn btn--reset" onClick={onReset}>LEVEL 1から</button>
          <button className="btn btn--retry" onClick={onRetry}>リトライ</button>
        </div>
      </div>
    </div>
  );
}
