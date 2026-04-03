import { useState, useRef, useEffect } from 'react';

export default function AIOverlay({ messages, learningMode, moveLog }) {
  const [expanded, setExpanded] = useState(false);
  const [showAlgo, setShowAlgo] = useState(false);
  const logRef = useRef(null);

  const latestMessage = messages[messages.length - 1];

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [moveLog]);

  if (!latestMessage) return null;

  return (
    <div className={`mc-floating-hud ${expanded ? 'expanded' : ''}`}>
      <div className="hud-header" onClick={() => setExpanded(e => !e)}>
        <span className="hud-icon">🧠</span>
        <span className="hud-title">AI Tutor</span>
        <span className="hud-mode">{learningMode ? '📚 Learn' : '🎮 Play'}</span>
        <span className="hud-toggle">{expanded ? '▼' : '▲'}</span>
      </div>

      <div className={`hud-content hud-${latestMessage.type}`}>
        {latestMessage.text.split('\n').map((line, i) => (
          <div key={i} className="hud-line">{line}</div>
        ))}
      </div>

      {expanded && moveLog && moveLog.length > 0 && (
        <div className="hud-log" ref={logRef}>
          <div className="hud-log-title">📋 Move History</div>
          {moveLog.map((entry, i) => (
            <div key={i} className="hud-log-entry">
              <span className="log-num">#{i + 1}</span>
              <span className="log-text">{entry.desc}</span>
            </div>
          ))}
        </div>
      )}

      {expanded && (
        <button className="hud-algo-btn" onClick={() => setShowAlgo(s => !s)}>
          {showAlgo ? 'Hide Algorithm' : '🧩 How does BFS work?'}
        </button>
      )}

      {expanded && showAlgo && (
        <div className="hud-algo">
          <div className="algo-step">
            <strong>🔍 Step 1:</strong> I explore all possible safe states step by step
          </div>
          <div className="algo-step">
            <strong>🔄 Step 2:</strong> I avoid repeating the same situation
          </div>
          <div className="algo-step">
            <strong>🎯 Step 3:</strong> I choose the shortest path to the solution
          </div>
          <div className="algo-note">
            BFS guarantees the optimal (fewest moves) solution!
          </div>
        </div>
      )}
    </div>
  );
}
