/* =============================================
   GAME.JS — Tic Tac Toe
   Supports: Multiplayer | VS AI (Easy/Medium/Hard)
   Features: Score tracking, Last Match Record,
             Persistent history via localStorage
   ============================================= */

'use strict';


// ─── State ──────────────────────────────────────
let board      = Array(9).fill(null);
let current    = 'X';
let gameOver   = false;
let gameMode   = null;   // 'multi' | 'ai'
let difficulty = null;   // 'easy' | 'medium' | 'hard'
let scores     = { X: 0, O: 0, D: 0 };
let lastMatch  = null;   // { result, detail, cssClass }

const HISTORY_KEY = 'ttt_match_history';

const WIN_COMBOS = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6]
];

// ─── Screen Navigation ──────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showModeSelect() {
  console.log('showModeSelect called');
  showScreen('modeSelect');
}

function selectMode(mode) {
  console.log('selectMode called with', mode);
  gameMode = mode;
  if (mode === 'ai') {
    showScreen('diffSelect');
  } else {
    difficulty = null;
    launchGame();
  }
}

function selectDiff(diff) {
  difficulty = diff;
  launchGame();
}

function resetAll() {
  scores     = { X: 0, O: 0, D: 0 };
  lastMatch  = null;
  gameMode   = null;
  difficulty = null;
}

// ─── History Screen ──────────────────────────────
function showHistory() {
  showScreen('history');
  loadHistory();
}

function loadHistory() {
  const matches = getStoredMatches();
  const list = document.getElementById('historyList');
  if (matches.length === 0) {
    list.innerHTML = '<p class="history-empty">No matches yet. Play a game!</p>';
    return;
  }
  list.innerHTML = matches.slice().reverse().map(m => {
    const date = new Date(m.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const winner = m.winner ? (m.mode === 'ai' ? (m.winner === 'X' ? 'You' : 'AI') : m.winner) : 'Draw';
    const result = winner === 'Draw' ? 'Draw!' : `${winner} Wins!`;
    const cssClass = m.winner === 'X' ? 'x-winner' : m.winner === 'O' ? '' : 'draw-result';
    const moves = m.board.filter(Boolean).length;
    return `
      <div class="history-row">
        <span class="hw ${cssClass}">${result}</span>
        <span>${date}</span>
        <span>${moves} moves</span>
      </div>
    `;
  }).join('');
}

function clearHistory() {
  localStorage.removeItem(HISTORY_KEY);
  lastMatch = null;
  renderLastMatch();
  loadHistory();
}

// ─── localStorage helpers ────────────────────────
function getStoredMatches() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function saveMatchToStorage(matchData) {
  const matches = getStoredMatches();
  matches.push({ ...matchData, createdAt: new Date().toISOString() });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(matches));
}

// ─── Last Match (from storage) ───────────────────
function loadLastMatch() {
  const matches = getStoredMatches();
  if (matches.length === 0) return;

  const m      = matches[matches.length - 1];    // most recent
  const winner = m.winner
    ? (m.mode === 'ai' ? (m.winner === 'X' ? 'You' : 'AI') : m.winner)
    : 'Draw';
  const detail   = `${m.mode === 'ai' ? `VS AI (${m.difficulty})` : 'Multiplayer'} · ${m.board.filter(Boolean).length} moves`;
  const cssClass = m.winner === 'X' ? 'win-x' : m.winner === 'O' ? 'win-o' : 'draw';

  lastMatch = {
    result   : winner === 'Draw' ? 'Draw!' : `${winner} Wins!`,
    detail,
    cssClass
  };
  renderLastMatch();
}

// ─── Game Launch ────────────────────────────────
function launchGame() {
  showScreen('game');

  // Show last match from storage BEFORE resetting board
  loadLastMatch();

  // Score labels
  document.getElementById('labelX').textContent = 'X  (You)';
  document.getElementById('labelO').textContent = gameMode === 'ai' ? 'O  (AI)' : 'O';

  // Mode badge
  const badge = document.getElementById('modeBadge');
  if (gameMode === 'ai') {
    const icons = { easy: '🌱 Easy', medium: '⚡ Medium', hard: '💀 Hard' };
    badge.textContent = `🤖 VS AI · ${icons[difficulty]}`;
  } else {
    badge.textContent = '👥 Multiplayer';
  }

  updateScores();
  buildBoard();
  resetBoard();
}

// ─── Board Setup ────────────────────────────────
function buildBoard() {
  const b = document.getElementById('board');
  b.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className   = 'cell';
    cell.dataset.i   = i;
    const mark       = document.createElement('span');
    mark.className   = 'mark';
    cell.appendChild(mark);
    cell.addEventListener('click', () => handleClick(i));
    b.appendChild(cell);
  }
}

function resetBoard() {
  board    = Array(9).fill(null);
  current  = 'X';
  gameOver = false;

  document.querySelectorAll('.cell').forEach(c => {
    c.classList.remove('taken', 'win-cell');
    const m = c.querySelector('.mark');
    m.className  = 'mark';
    m.textContent = '';
  });

  // Keep (don't clear) lastMatch so the banner stays visible between rounds
  renderLastMatch();
  setStatus("X's turn");
  updatePips();
}

// ─── Click Handler ──────────────────────────────
function handleClick(i) {
  console.log('handleClick called with', i);
  if (gameOver || board[i]) return;
  if (gameMode === 'ai' && current === 'O') return;   // block clicks during AI turn

  placeMove(i, current);
  if (gameOver) return;

  if (gameMode === 'ai' && !gameOver) {
    setStatus('AI is thinking…');
    setTimeout(() => {
      const move = getAIMove();
      if (move !== -1) placeMove(move, 'O');
    }, 420);
  }
}

function placeMove(i, player) {
  board[i] = player;
  const cell = document.querySelector(`.cell[data-i="${i}"]`);
  cell.classList.add('taken');
  const mark       = cell.querySelector('.mark');
  mark.textContent = player === 'X' ? '✕' : '○';
  mark.className   = `mark ${player === 'X' ? 'x-mark' : 'o-mark'}`;
  setTimeout(() => mark.classList.add('show'), 10);

  const winResult = checkWin(board);
  if (winResult) {
    gameOver = true;
    winResult.cells.forEach(idx =>
      document.querySelector(`.cell[data-i="${idx}"]`).classList.add('win-cell')
    );
    scores[player]++;
    updateScores();

    const winnerLabel = getPlayerLabel(player);
    const detail      = buildMatchDetail();
    setStatus(`${winnerLabel} wins! 🎉`);
    saveLastMatch(`${winnerLabel} Wins!`, detail, player === 'X' ? 'win-x' : 'win-o');

    saveMatchToStorage({
      winner    : player,
      mode      : gameMode,
      difficulty,
      board     : [...board]
    });
    return;
  }

  if (board.every(v => v)) {
    gameOver = true;
    scores.D++;
    updateScores();
    const detail = buildMatchDetail();
    setStatus("It's a draw!");
    saveLastMatch("Draw!", detail, 'draw');

    saveMatchToStorage({
      winner    : null,
      mode      : gameMode,
      difficulty,
      board     : [...board]
    });
    return;
  }

  current = player === 'X' ? 'O' : 'X';
  setStatus(gameMode === 'ai' && current === 'O' ? 'AI is thinking…' : `${current}'s turn`);
  updatePips();
}

function getPlayerLabel(p) {
  if (gameMode === 'ai') return p === 'X' ? 'You' : 'AI';
  return p;
}

function buildMatchDetail() {
  const movesPlayed = board.filter(Boolean).length;
  const modeStr     = gameMode === 'ai' ? `VS AI (${difficulty})` : 'Multiplayer';
  return `${modeStr} · ${movesPlayed} moves`;
}

// ─── Last Match Banner ───────────────────────────
function saveLastMatch(result, detail, cssClass) {
  lastMatch = { result, detail, cssClass };
  renderLastMatch();
}

function renderLastMatch() {
  const banner = document.getElementById('lastMatchBanner');
  if (!lastMatch) { banner.style.display = 'none'; return; }
  banner.style.display = 'flex';
  const res        = document.getElementById('lastMatchResult');
  res.textContent  = lastMatch.result;
  res.className    = `last-match-result ${lastMatch.cssClass}`;
  document.getElementById('lastMatchDetail').textContent = lastMatch.detail;
}

// ─── Win Check ──────────────────────────────────
function checkWin(b) {
  for (const combo of WIN_COMBOS) {
    const [a, c1, c2] = combo;
    if (b[a] && b[a] === b[c1] && b[a] === b[c2])
      return { cells: combo, winner: b[a] };
  }
  return null;
}

// ─── AI Logic ───────────────────────────────────
function getAIMove() {
  const empty = board.map((v, i) => v === null ? i : -1).filter(i => i !== -1);
  if (empty.length === 0) return -1;

  if (difficulty === 'easy')   return aiEasy(empty);
  if (difficulty === 'medium') return aiMedium(empty);
  if (difficulty === 'hard')   return aiHard();
  return aiEasy(empty);
}

function aiEasy(empty) {
  return empty[Math.floor(Math.random() * empty.length)];
}

function aiMedium(empty) {
  // Win if possible
  for (const i of empty) {
    const test = [...board]; test[i] = 'O';
    if (checkWin(test)) return i;
  }
  // Block player win
  for (const i of empty) {
    const test = [...board]; test[i] = 'X';
    if (checkWin(test)) return i;
  }
  // Prefer center
  if (board[4] === null) return 4;
  return aiEasy(empty);
}

function aiHard() {
  let best = -Infinity, bestMove = -1;
  const empty = board.map((v, i) => v === null ? i : -1).filter(i => i !== -1);
  for (const i of empty) {
    board[i] = 'O';
    const score = minimax(board, 0, false);
    board[i]    = null;
    if (score > best) { best = score; bestMove = i; }
  }
  return bestMove;
}

function minimax(b, depth, isMax) {
  const result = checkWin(b);
  if (result) return result.winner === 'O' ? 10 - depth : depth - 10;
  if (b.every(v => v)) return 0;

  const empty = b.map((v, i) => v === null ? i : -1).filter(i => i !== -1);
  if (isMax) {
    let best = -Infinity;
    for (const i of empty) {
      b[i]  = 'O';
      best  = Math.max(best, minimax(b, depth + 1, false));
      b[i]  = null;
    }
    return best;
  } else {
    let best = Infinity;
    for (const i of empty) {
      b[i]  = 'X';
      best  = Math.min(best, minimax(b, depth + 1, true));
      b[i]  = null;
    }
    return best;
  }
}

// ─── UI Helpers ─────────────────────────────────
function setStatus(msg) { document.getElementById('status').textContent = msg; }

function updatePips() {
  document.getElementById('pipX').className = 'turn-pip' + (current === 'X' ? ' active-x' : '');
  document.getElementById('pipO').className = 'turn-pip' + (current === 'O' ? ' active-o' : '');
}

function updateScores() {
  document.getElementById('scoreX').textContent    = scores.X;
  document.getElementById('scoreO').textContent    = scores.O;
  document.getElementById('scoreDraw').textContent = scores.D;
}