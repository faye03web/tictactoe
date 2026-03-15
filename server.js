const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, 'frontend')));

const PORT = 5000;
const MATCHES_FILE = path.join(__dirname, 'matches.json');
let matches = [];
let matchIdCounter = 1;

// Load matches from file
function loadMatches() {
  if (fs.existsSync(MATCHES_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(MATCHES_FILE, 'utf8'));
      matches = data.matches || [];
      matchIdCounter = data.nextId || 1;
    } catch (err) {
      console.error('Error loading matches:', err);
    }
  }
}

// Save matches to file
function saveMatches() {
  const data = {
    matches,
    nextId: matchIdCounter
  };
  fs.writeFileSync(MATCHES_FILE, JSON.stringify(data, null, 2));
}

loadMatches();

// Middleware: Validate match data
function validateMatchData(req, res, next) {
  const { winner, mode, difficulty, board } = req.body;
  
  // Required fields
  if (mode === undefined || board === undefined) {
    return res.status(400).json({ error: 'Missing required fields: mode, board' });
  }
  
  // Validate mode
  if (mode !== 'multi' && mode !== 'ai') {
    return res.status(400).json({ error: 'Invalid mode. Must be "multi" or "ai"' });
  }
  
  // Validate difficulty (required for AI mode)
  if (mode === 'ai' && (!difficulty || !['easy', 'medium', 'hard'].includes(difficulty))) {
    return res.status(400).json({ error: 'Invalid or missing difficulty for AI mode' });
  }
  
  // Validate board is an array of 9 elements
  if (!Array.isArray(board) || board.length !== 9) {
    return res.status(400).json({ error: 'Board must be an array of 9 elements' });
  }
  
  // Validate winner (must be 'X', 'O', null, or undefined for draw)
  if (winner !== undefined && winner !== null && winner !== 'X' && winner !== 'O') {
    return res.status(400).json({ error: 'Invalid winner. Must be "X", "O", or null' });
  }
  
  next();
}

// Root endpoint - serve index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// Get all matches
app.get('/matches', (req, res) => {
  const { limit, offset } = req.query;
  
  let result = [...matches].reverse(); // Most recent first
  
  const total = result.length;
  
  if (offset) result = result.slice(parseInt(offset));
  if (limit) result = result.slice(0, parseInt(limit));
  
  res.json({
    matches: result,
    total,
    limit: limit ? parseInt(limit) : total,
    offset: offset ? parseInt(offset) : 0
  });
});

// Get a specific match by ID
app.get('/matches/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const match = matches.find(m => m.id === id);
  
  if (!match) {
    return res.status(404).json({ error: 'Match not found' });
  }
  
  res.json(match);
});

// Get match statistics
app.get('/stats', (req, res) => {
  const stats = {
    totalMatches: matches.length,
    winsX: matches.filter(m => m.winner === 'X').length,
    winsO: matches.filter(m => m.winner === 'O').length,
    draws: matches.filter(m => m.winner === null || m.winner === undefined).length,
    multiplayer: matches.filter(m => m.mode === 'multi').length,
    ai: matches.filter(m => m.mode === 'ai').length
  };
  res.json(stats);
});

// Save a new match
app.post('/match', validateMatchData, (req, res) => {
  const { winner, mode, difficulty, board } = req.body;

  const newMatch = {
    id: matchIdCounter++,
    winner,
    mode,
    difficulty: mode === 'ai' ? difficulty : null,
    board,
    createdAt: new Date().toISOString()
  };

  matches.push(newMatch);
  saveMatches();

  res.status(201).json({
    message: "Match saved!",
    match: newMatch,
    totalMatches: matches.length
  });
});

// Delete all matches (clear history)
app.delete('/matches', (req, res) => {
  const count = matches.length;
  matches = [];
  matchIdCounter = 1;
  
  res.json({
    message: 'All matches deleted',
    deletedCount: count
  });
});

// Delete a specific match by ID
app.delete('/matches/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = matches.findIndex(m => m.id === id);
  
  if (index === -1) {
    return res.status(404).json({ error: 'Match not found' });
  }
  
  const deleted = matches.splice(index, 1)[0];
  res.json({
    message: 'Match deleted',
    match: deleted
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
