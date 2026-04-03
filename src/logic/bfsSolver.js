const MOVES = [
  { m: 1, c: 0, label: '1 human' },
  { m: 0, c: 1, label: '1 monster' },
  { m: 1, c: 1, label: '1 human and 1 monster' },
  { m: 2, c: 0, label: '2 humans' },
  { m: 0, c: 2, label: '2 monsters' },
];

function stateKey(s) {
  return `${s.left.M},${s.left.C},${s.boat}`;
}

function isValid(s) {
  const leftM = s.left.M;
  const leftC = s.left.C;
  const rightM = s.right.M;
  const rightC = s.right.C;
  if (leftM < 0 || leftC < 0 || rightM < 0 || rightC < 0) return false;
  if (leftM > 3 || leftC > 3) return false;
  if (leftM > 0 && leftC > leftM) return false;
  if (rightM > 0 && rightC > rightM) return false;
  return true;
}

function getSuccessors(state) {
  const results = [];
  const dir = state.boat === 'left' ? -1 : 1;
  for (const move of MOVES) {
    const leftM = state.left.M + dir * move.m;
    const leftC = state.left.C + dir * move.c;
    const ns = {
      left: { M: leftM, C: leftC },
      right: { M: 3 - leftM, C: 3 - leftC },
      boat: state.boat === 'left' ? 'right' : 'left',
    };
    if (isValid(ns)) {
      results.push({ state: ns, move });
    }
  }
  return results;
}

export function solve(initialState) {
  if (!initialState) initialState = { left: { M: 3, C: 3 }, right: { M: 0, C: 0 }, boat: 'left' };
  const goal = s => s.left.M === 0 && s.left.C === 0 && s.boat === 'right';
  if (goal(initialState)) return [];

  const queue = [{ state: initialState, path: [] }];
  const visited = new Set();
  visited.add(stateKey(initialState));

  while (queue.length > 0) {
    const { state, path } = queue.shift();
    for (const { state: ns, move } of getSuccessors(state)) {
      const key = stateKey(ns);
      if (visited.has(key)) continue;
      visited.add(key);
      const newPath = [...path, {
        state: ns,
        move,
        explanation: explainMove(state, ns, move)
      }];
      if (goal(ns)) return newPath;
      queue.push({ state: ns, path: newPath });
    }
  }
  return null;
}

export function getNextBestMove(currentState) {
  const solution = solve(currentState);
  if (solution && solution.length > 0) return solution[0];
  return null;
}

export function getHintCharacters(currentState) {
  const next = getNextBestMove(currentState);
  if (!next) return { missionaries: 0, cannibals: 0 };
  return { missionaries: next.move.m, cannibals: next.move.c, move: next.move };
}

export function explainMove(fromState, toState, move) {
  const dir = fromState.boat === 'left' ? 'Left → Right' : 'Right → Left';
  const lM = toState.left.M, lC = toState.left.C;
  const rM = toState.right.M, rC = toState.right.C;
  let msg = `Moved ${move.label} (${dir}).`;
  msg += ` Now: Left(${lM}H, ${lC}Z) | Right(${rM}H, ${rC}Z).`;
  if ((lM === 0 || lM >= lC) && (rM === 0 || rM >= rC)) {
    msg += ' ✅ Safe — humans are protected on both sides!';
  }
  return msg;
}

// Enhanced: explain WHY a move is safe
export function explainWhySafe(fromState, toState, move) {
  const lM = toState.left.M, lC = toState.left.C;
  const rM = toState.right.M, rC = toState.right.C;
  const reasons = [];

  if (lM === 0) reasons.push('Left bank has no humans to protect.');
  else if (lM >= lC) reasons.push(`Left bank: ${lM} humans ≥ ${lC} monsters — humans are safe.`);

  if (rM === 0) reasons.push('Right bank has no humans to protect.');
  else if (rM >= rC) reasons.push(`Right bank: ${rM} humans ≥ ${rC} monsters — humans are safe.`);

  return reasons.join(' ');
}

// Enhanced: explain why alternative moves would fail
export function explainWhyNotOthers(currentState) {
  const warnings = [];
  const dir = currentState.boat === 'left' ? -1 : 1;

  for (const move of MOVES) {
    const nLM = currentState.left.M + dir * move.m;
    const nLC = currentState.left.C + dir * move.c;
    const nRM = 3 - nLM;
    const nRC = 3 - nLC;

    if (nLM < 0 || nLC < 0 || nRM < 0 || nRC < 0) continue; // impossible
    const unsafe = (nLM > 0 && nLC > nLM) || (nRM > 0 && nRC > nRM);
    if (unsafe) {
      let why = `Moving ${move.label} → `;
      if (nLM > 0 && nLC > nLM) why += `Left bank would have ${nLM}H vs ${nLC}Z — humans outnumbered!`;
      else if (nRM > 0 && nRC > nRM) why += `Right bank would have ${nRM}H vs ${nRC}Z — humans outnumbered!`;
      warnings.push(why);
    }
  }
  return warnings;
}

export function explainInvalidMove(fromState, move) {
  const dir = fromState.boat === 'left' ? -1 : 1;
  const nLM = fromState.left.M + dir * move.m;
  const nLC = fromState.left.C + dir * move.c;
  const nRM = 3 - nLM;
  const nRC = 3 - nLC;
  if (nLM < 0 || nLC < 0 || nRM < 0 || nRC < 0) return 'Not enough characters on this bank.';
  let r = `Would result in Left(${nLM}H, ${nLC}Z), Right(${nRM}H, ${nRC}Z). `;
  if (nLM > 0 && nLC > nLM) r += `Left bank: ${nLC} monsters outnumber ${nLM} humans!`;
  if (nRM > 0 && nRC > nRM) r += `Right bank: ${nRC} monsters outnumber ${nRM} humans!`;
  return r;
}

export function explainAlgorithm() {
  return [
    { title: '🔍 What is BFS?', text: 'I explore all possible safe states step by step — like ripples spreading in a pond. First all states 1 move away, then 2 moves, and so on.' },
    { title: '🎯 Why BFS works here', text: 'Because I check every possibility level by level, I guarantee finding the SHORTEST solution — the fewest boat trips needed.' },
    { title: '🧩 How I think', text: 'Each state is: "How many humans & monsters are on each bank, and where is the boat?" From any state, I try all valid boat loads.' },
    { title: '🔄 Avoiding repeats', text: 'I remember every state I\'ve visited. If I see the same combination again, I skip it — no infinite loops!' },
    { title: '🏆 Finding the path', text: 'Once I reach the goal (everyone on the right), I trace back through my memory to rebuild the exact sequence of optimal moves.' },
  ];
}

// Enhanced: generate rich teaching messages
export function generateAITeaching(currentState, moveNum, learningMode) {
  const solution = solve(currentState);

  if (!solution || solution.length === 0) {
    if (currentState.left.M === 0 && currentState.left.C === 0) {
      return { text: '🎉 Perfect! Everyone crossed safely!', type: 'success' };
    }
    return { text: '😰 No safe path exists from here — this state is a dead end. Try restarting!', type: 'error' };
  }

  const next = solution[0];
  const remaining = solution.length;
  const m = next.move.m;
  const c = next.move.c;
  const parts = [];
  if (m > 0) parts.push(`${m} Human${m > 1 ? 's' : ''}`);
  if (c > 0) parts.push(`${c} Monster${c > 1 ? 's' : ''}`);
  const direction = currentState.boat === 'left' ? 'Right' : 'Left';

  if (!learningMode) {
    return {
      text: `💡 Hint: Move ${parts.join(' & ')} → ${direction} (${remaining} moves to win)`,
      type: 'hint'
    };
  }

  // Learning mode: richer explanation
  const whySafe = explainWhySafe(
    currentState,
    next.state,
    next.move
  );
  const badMoves = explainWhyNotOthers(currentState);
  const badPreview = badMoves.length > 0 ? `\n⚠️ ${badMoves[0]}` : '';

  return {
    text: `💡 Best: Move ${parts.join(' & ')} → ${direction}\n✅ ${whySafe}${badPreview}\n📊 ${remaining} moves remain on the optimal path.`,
    type: 'hint'
  };
}

export function generateAIMessage(currentState, moveNum) {
  return generateAITeaching(currentState, moveNum, false);
}

export { MOVES };
