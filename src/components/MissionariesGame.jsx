import { useState, useCallback, useEffect, useRef } from 'react';
import { checkWin, getStateFromCharacters, checkGameOver } from '../logic/gameRules';
import { solve, getNextBestMove, getHintCharacters, explainMove, explainWhySafe, explainWhyNotOthers, generateAITeaching } from '../logic/bfsSolver';
import River from './River';
import Boat from './Boat';
import Character from './Character';
import Bank from './Bank';
import Controls from './Controls';
import AIOverlay from './AIOverlay';
import './MissionariesGame.css';

const INITIAL_CHARACTERS = [
  { id: 'M1', type: 'missionary', side: 'left', label: 'M1' },
  { id: 'M2', type: 'missionary', side: 'left', label: 'M2' },
  { id: 'M3', type: 'missionary', side: 'left', label: 'M3' },
  { id: 'C1', type: 'cannibal', side: 'left', label: 'C1' },
  { id: 'C2', type: 'cannibal', side: 'left', label: 'C2' },
  { id: 'C3', type: 'cannibal', side: 'left', label: 'C3' },
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

export default function MissionariesGame() {
  const [characters, setCharacters] = useState(INITIAL_CHARACTERS);
  const [boatSide, setBoatSide] = useState('left');
  const [passengers, setPassengers] = useState([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [gameStatus, setGameStatus] = useState('playing');
  const [moveCount, setMoveCount] = useState(0);
  const [learningMode, setLearningMode] = useState(true);
  const [messages, setMessages] = useState([
    { text: '🧠 Welcome! Move all 3 humans safely across the river.\n🎯 Rule: Monsters must never outnumber humans on either bank.\n👆 Click characters to board, then press GO!', type: 'info' },
  ]);
  const [showHints, setShowHints] = useState(false);
  const [hintChars, setHintChars] = useState(null);
  const [shakeScene, setShakeScene] = useState(false);
  const [unsafeSide, setUnsafeSide] = useState(null);
  const [autoSolving, setAutoSolving] = useState(false);
  const [moveHistory, setMoveHistory] = useState([]);
  const autoSolveRef = useRef(false);

  // Refs for fresh async values
  const charsRef = useRef(characters);
  const boatRef = useRef(boatSide);
  const moveCountRef = useRef(moveCount);
  const learningRef = useRef(learningMode);
  useEffect(() => { charsRef.current = characters; }, [characters]);
  useEffect(() => { boatRef.current = boatSide; }, [boatSide]);
  useEffect(() => { moveCountRef.current = moveCount; }, [moveCount]);
  useEffect(() => { learningRef.current = learningMode; }, [learningMode]);

  // Compute fear state: are humans outnumbered on any side?
  const getFearSide = useCallback(() => {
    const state = getStateFromCharacters(characters, boatSide);
    // Show fear when it's getting close (equal or outnumbered)
    const leftDanger = state.left.M > 0 && state.left.C >= state.left.M && state.left.C > 0;
    const rightDanger = state.right.M > 0 && state.right.C >= state.right.M && state.right.C > 0;
    if (leftDanger && rightDanger) return 'both';
    if (leftDanger) return 'left';
    if (rightDanger) return 'right';
    return null;
  }, [characters, boatSide]);

  const fearSide = getFearSide();

  // Compute hints
  useEffect(() => {
    if (showHints && gameStatus === 'playing') {
      const state = getStateFromCharacters(characters, boatSide);
      const hint = getHintCharacters(state);
      setHintChars(hint);
    } else {
      setHintChars(null);
    }
  }, [showHints, characters, boatSide, gameStatus]);

  const addMessage = useCallback((text, type = 'info') => {
    setMessages(prev => [...prev.slice(-19), { text, type, id: Date.now() }]);
  }, []);

  // ---------- BOARDING ----------
  const handleSelect = useCallback((charId) => {
    if (isAnimating || gameStatus !== 'playing') return;

    if (passengers.includes(charId)) {
      setPassengers(prev => prev.filter(id => id !== charId));
      return;
    }

    const char = characters.find(c => c.id === charId);
    if (!char || char.side !== boatSide) return;
    if (passengers.length >= 2) return;

    setPassengers(prev => [...prev, charId]);
  }, [isAnimating, gameStatus, characters, boatSide, passengers]);

  // ---------- EXECUTE MOVE ----------
  const executeMove = useCallback(async (passengerIds) => {
    if (passengerIds.length === 0 || passengerIds.length > 2) return false;

    const curChars = charsRef.current;
    const curBoatSide = boatRef.current;
    const curMoveCount = moveCountRef.current;
    const isLearning = learningRef.current;

    setIsAnimating(true);

    const movingChars = curChars.filter(c => passengerIds.includes(c.id));
    const moveLabel = movingChars.map(c => c.label).join(' & ');
    const currentState = getStateFromCharacters(curChars, curBoatSide);
    const newSide = curBoatSide === 'left' ? 'right' : 'left';

    const updatedChars = curChars.map(c =>
      passengerIds.includes(c.id) ? { ...c, side: newSide } : c
    );
    const newState = getStateFromCharacters(updatedChars, newSide);

    // ANIMATE: boat crosses
    setBoatSide(newSide);
    await sleep(1300);

    // LAND
    setCharacters(updatedChars);
    setPassengers([]);
    await sleep(300);

    // CHECK: game over?
    const gameOverSide = checkGameOver(newState);
    if (gameOverSide) {
      setGameStatus('gameover');
      setUnsafeSide(gameOverSide);
      setShakeScene(true);
      addMessage('💀 The monsters overpowered the humans!', 'error');
      if (isLearning) {
        const side = gameOverSide === 'left' ? 'Left' : 'Right';
        const sM = gameOverSide === 'left' ? newState.left.M : newState.right.M;
        const sC = gameOverSide === 'left' ? newState.left.C : newState.right.C;
        addMessage(`🧠 ${side} bank had ${sM} human${sM !== 1 ? 's' : ''} vs ${sC} monster${sC !== 1 ? 's' : ''}. Monsters outnumbered humans — they attacked!`, 'info');
      }
      setIsAnimating(false);
      return false;
    }

    // UPDATE move count
    const newMoveCount = curMoveCount + 1;
    setMoveCount(newMoveCount);

    const moveDesc = `Move ${newMoveCount}: ${moveLabel} → ${newSide}`;
    setMoveHistory(prev => [...prev, { desc: moveDesc, state: newState }]);
    addMessage(`✅ ${moveDesc}`, 'success');

    // EXPLAIN in learning mode
    if (isLearning) {
      const explanation = explainMove(currentState, newState, {
        m: movingChars.filter(c => c.type === 'missionary').length,
        c: movingChars.filter(c => c.type === 'cannibal').length,
        label: moveLabel,
      });
      addMessage(`📝 ${explanation}`, 'info');

      const whySafe = explainWhySafe(currentState, newState, {
        m: movingChars.filter(c => c.type === 'missionary').length,
        c: movingChars.filter(c => c.type === 'cannibal').length,
        label: moveLabel,
      });
      if (whySafe) addMessage(`🛡️ ${whySafe}`, 'info');
    }

    // CHECK: win?
    if (checkWin(updatedChars)) {
      setGameStatus('won');
      addMessage(`🎉 YOU WIN in ${newMoveCount} moves!`, 'success');
      addMessage(newMoveCount <= 11 ? '🏆 Optimal solution!' : `🏆 Optimal is 11 moves. Can you do better?`, newMoveCount <= 11 ? 'success' : 'info');
      if (isLearning) {
        addMessage('🧠 BFS found this solution by exploring states level-by-level, guaranteeing the shortest path!', 'info');
      }
    } else {
      // AI TUTOR suggestion
      const aiMsg = generateAITeaching(newState, newMoveCount, isLearning);
      addMessage(aiMsg.text, aiMsg.type);
    }

    setIsAnimating(false);
    return true;
  }, [addMessage]);

  // ---------- GO BUTTON ----------
  const handleGo = useCallback(() => {
    if (isAnimating || gameStatus !== 'playing') return;
    if (passengers.length === 0) {
      addMessage('⚠️ Board characters first, then press GO!', 'warning');
      return;
    }
    executeMove([...passengers]);
  }, [isAnimating, gameStatus, passengers, executeMove, addMessage]);

  // ---------- RESET ----------
  const handleReset = useCallback(() => {
    autoSolveRef.current = false;
    setAutoSolving(false);
    setCharacters(INITIAL_CHARACTERS);
    setBoatSide('left');
    setPassengers([]);
    setIsAnimating(false);
    setGameStatus('playing');
    setMoveCount(0);
    setMoveHistory([]);
    setShakeScene(false);
    setUnsafeSide(null);
    setMessages([{
      text: '🔄 Game reset!\n👆 Click characters to board the boat, then press GO.\n🎯 Keep humans safe from monsters!',
      type: 'info'
    }]);
  }, []);

  // ---------- AUTO SOLVE ----------
  const handleAutoSolve = useCallback(async () => {
    const state = getStateFromCharacters(charsRef.current, boatRef.current);
    const solution = solve(state);
    if (!solution || solution.length === 0) {
      addMessage('😰 No solution from current state. Reset the game!', 'error');
      return;
    }

    setAutoSolving(true);
    autoSolveRef.current = true;
    addMessage('🤖 Auto-solving with BFS... Watch and learn!', 'info');

    let localChars = [...charsRef.current.map(c => ({ ...c }))];
    let localBoat = boatRef.current;

    for (let i = 0; i < solution.length; i++) {
      if (!autoSolveRef.current) break;
      await sleep(800);
      if (!autoSolveRef.current) break;

      const step = solution[i];
      const mCount = step.move.m;
      const cCount = step.move.c;

      const mOnSide = localChars.filter(c => c.type === 'missionary' && c.side === localBoat);
      const cOnSide = localChars.filter(c => c.type === 'cannibal' && c.side === localBoat);
      const toBoard = [
        ...mOnSide.slice(0, mCount),
        ...cOnSide.slice(0, cCount),
      ].map(c => c.id);

      setPassengers(toBoard);
      await sleep(600);
      if (!autoSolveRef.current) break;

      const success = await executeMove(toBoard);
      if (!success) break;

      const newSide = localBoat === 'left' ? 'right' : 'left';
      localChars = localChars.map(c =>
        toBoard.includes(c.id) ? { ...c, side: newSide } : c
      );
      localBoat = newSide;
    }

    autoSolveRef.current = false;
    setAutoSolving(false);
  }, [executeMove, addMessage]);

  const handleStopSolve = useCallback(() => {
    autoSolveRef.current = false;
    setAutoSolving(false);
    addMessage('⏹️ Auto-solve stopped.', 'info');
  }, [addMessage]);

  // ---------- POSITIONING ----------
  const getCharPosition = useCallback((char) => {
    const isPassenger = passengers.includes(char.id);
    if (isPassenger) {
      const idx = passengers.indexOf(char.id);
      const bx = boatSide === 'left' ? 33 : 59;
      return { left: bx + idx * 8, top: 52 };
    }
    const sameType = characters.filter(
      c => c.type === char.type && c.side === char.side && !passengers.includes(c.id)
    );
    const typeIdx = sameType.findIndex(c => c.id === char.id);
    const isMissionary = char.type === 'missionary';
    const baseX = char.side === 'left' ? 3 : 76;
    const yRow = isMissionary ? 38 : 54;
    return { left: baseX + typeIdx * 7, top: yRow };
  }, [characters, passengers, boatSide]);

  const isHinted = useCallback((char) => {
    if (!showHints || !hintChars || gameStatus !== 'playing') return false;
    if (char.side !== boatSide) return false;
    const onSide = characters.filter(
      c => c.type === char.type && c.side === boatSide && !passengers.includes(c.id)
    );
    const idx = onSide.findIndex(c => c.id === char.id);
    const needed = char.type === 'missionary' ? hintChars.missionaries : hintChars.cannibals;
    return idx < needed;
  }, [showHints, hintChars, gameStatus, boatSide, characters, passengers]);

  const boatX = boatSide === 'left' ? 30 : 58;

  return (
    <div className="mc-app fullscreen-mode">
      <div className={`mc-scene ${shakeScene ? 'shake' : ''}`}>
        <div className="scene-sky">
          <div className="cloud cloud-1" />
          <div className="cloud cloud-2" />
          <div className="cloud cloud-3" />
          <div className="sun" />
        </div>

        {/* GO BUTTON */}
        {gameStatus === 'playing' && (
          <button
            className={`go-button ${passengers.length > 0 ? 'ready' : ''}`}
            onClick={handleGo}
            disabled={isAnimating || passengers.length === 0}
          >
            {passengers.length > 0 ? `GO ⛵ (${passengers.length})` : 'Select passengers'}
          </button>
        )}

        {/* Move counter */}
        <div className="move-counter">
          ⛵ Moves: {moveCount}
        </div>

        <Bank side="left" unsafe={unsafeSide === 'left'} />
        <River />
        <Bank side="right" unsafe={unsafeSide === 'right'} />
        <Boat
          side={boatSide}
          x={boatX}
          passengerCount={passengers.length}
          onClick={handleGo}
        />

        {characters.map(char => {
          const pos = getCharPosition(char);
          const charFearful = char.type === 'missionary' && (
            fearSide === char.side || fearSide === 'both'
          );
          return (
            <Character
              key={char.id}
              char={char}
              position={pos}
              isSelected={passengers.includes(char.id)}
              isHinted={isHinted(char)}
              onClick={() => handleSelect(char.id)}
              disabled={isAnimating || gameStatus !== 'playing'}
              isEaten={gameStatus === 'gameover' && char.side === unsafeSide && char.type === 'missionary'}
              isAttacking={gameStatus === 'gameover' && char.side === unsafeSide && char.type === 'cannibal'}
              isFearful={charFearful}
            />
          );
        })}

        {gameStatus === 'won' && (
          <div className="win-overlay">
            <div className="win-content">
              <h2>🎉 Victory!</h2>
              <p>All crossed safely in <strong>{moveCount}</strong> moves!</p>
              <button onClick={handleReset} className="btn btn-primary">Play Again</button>
            </div>
          </div>
        )}

        {gameStatus === 'gameover' && (
          <div className="win-overlay gameover-overlay">
            <div className="win-content gameover-content">
              <h2>💀 Game Over</h2>
              <p>The monsters devoured the humans!</p>
              <button onClick={handleReset} className="btn btn-primary btn-gameover">Try Again</button>
            </div>
          </div>
        )}

        <AIOverlay
          messages={messages}
          learningMode={learningMode}
          moveLog={moveHistory}
        />

        <Controls
          onReset={handleReset}
          onHint={() => setShowHints(p => !p)}
          onAutoSolve={autoSolving ? handleStopSolve : handleAutoSolve}
          onToggleLearn={() => setLearningMode(p => !p)}
          showHints={showHints}
          autoSolving={autoSolving}
          learningMode={learningMode}
          disabled={isAnimating || gameStatus !== 'playing'}
        />
      </div>
    </div>
  );
}
