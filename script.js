const cells = Array.from(document.querySelectorAll(".cell"));
const status = document.querySelector("#status");
const restartButton = document.querySelector("#restart");
const themeToggle = document.querySelector("#theme-toggle");
const modeSelect = document.querySelector("#game-mode");
const difficultyControl = document.querySelector("#difficulty-control");
const difficultySelect = document.querySelector("#difficulty");
const labelO = document.querySelector("#label-o");
const scores = {
  X: document.querySelector("#score-x"),
  O: document.querySelector("#score-o"),
  draw: document.querySelector("#score-draw")
};

const winningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

let board = Array(9).fill("");
let currentPlayer = "X";
let gameOver = false;
let mode = "players";
let computerTimer = null;
const score = {
  players: { X: 0, O: 0, draw: 0 },
  computer: { X: 0, O: 0, draw: 0 }
};
let audioContext;

function getWinningLine(position, player) {
  return winningLines.find(line => line.every(index => position[index] === player));
}

function getAvailableMoves(position) {
  return position.map((value, index) => value ? -1 : index).filter(index => index !== -1);
}

function isValidMove(position, index) {
  return Number.isInteger(index) && index >= 0 && index < position.length && !position[index];
}

function positionAfterMove(position, index, player) {
  const next = position.slice();
  next[index] = player;
  return next;
}

function randomMove(moves) {
  return moves[Math.floor(Math.random() * moves.length)];
}

function chooseEasyMove(position) {
  return randomMove(getAvailableMoves(position));
}

function chooseMediumMove(position) {
  const moves = getAvailableMoves(position);
  for (const player of ["O", "X"]) {
    const move = moves.find(index => getWinningLine(positionAfterMove(position, index, player), player));
    if (move !== undefined) return move;
  }
  return moves.includes(4) ? 4 : randomMove(moves);
}

function minimax(position, player, depth) {
  if (getWinningLine(position, "O")) return 10 - depth;
  if (getWinningLine(position, "X")) return depth - 10;

  const moves = getAvailableMoves(position);
  if (moves.length === 0) return 0;

  const nextPlayer = player === "O" ? "X" : "O";
  const values = moves.map(index =>
    minimax(positionAfterMove(position, index, player), nextPlayer, depth + 1)
  );
  return player === "O" ? Math.max(...values) : Math.min(...values);
}

function getOptimalMoves(position) {
  let bestValue = -Infinity;
  let bestMoves = [];
  for (const index of getAvailableMoves(position)) {
    const value = minimax(positionAfterMove(position, index, "O"), "X", 1);
    if (value > bestValue) {
      bestValue = value;
      bestMoves = [index];
    } else if (value === bestValue) {
      bestMoves.push(index);
    }
  }
  return bestMoves;
}

function chooseHardMove(position) {
  return randomMove(getOptimalMoves(position));
}

function playSound(notes) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    console.warn("El navegador no admite efectos de sonido.");
    return;
  }

  try {
    if (!audioContext) audioContext = new AudioContext();
    if (audioContext.state === "suspended") {
      audioContext.resume().catch(error => console.warn("No se pudo activar el sonido.", error));
    }

    const start = audioContext.currentTime;
    notes.forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const volume = audioContext.createGain();
      const time = start + index * 0.12;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, time);
      volume.gain.exponentialRampToValueAtTime(0.08, time + 0.01);
      volume.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
      oscillator.connect(volume);
      volume.connect(audioContext.destination);
      oscillator.start(time);
      oscillator.stop(time + 0.12);
    });
  } catch (error) {
    console.warn("No se pudo reproducir el sonido.", error);
  }
}

function cellLabel(index, value) {
  const row = Math.floor(index / 3) + 1;
  const column = index % 3 + 1;
  return `Fila ${row}, columna ${column}, ${value || "vacía"}`;
}

function renderMove(index, player, winningLine, draw) {
  const cell = cells[index];
  cell.textContent = player;
  cell.classList.add(player.toLowerCase());
  cell.setAttribute("aria-label", cellLabel(index, player));
  cell.disabled = true;

  if (winningLine) {
    winningLine.forEach(position => cells[position].classList.add("winning"));
    status.textContent = mode === "computer"
      ? player === "X" ? "¡Gana el jugador (X)!" : "¡Gana el computador (O)!"
      : `¡Gana ${player}!`;
    scores[player].textContent = score[mode][player];
  } else if (draw) {
    status.textContent = "¡Empate!";
    scores.draw.textContent = score[mode].draw;
  } else {
    status.textContent = `Turno de ${currentPlayer}`;
  }

  if (gameOver) {
    cells.forEach(item => { item.disabled = true; });
  }
}

function play(index) {
  if (gameOver || !isValidMove(board, index)) return;

  const player = currentPlayer;
  board[index] = player;
  const winningLine = getWinningLine(board, player);
  const draw = !winningLine && board.every(Boolean);

  if (winningLine) {
    score[mode][player] += 1;
    gameOver = true;
  } else if (draw) {
    score[mode].draw += 1;
    gameOver = true;
  } else {
    currentPlayer = player === "X" ? "O" : "X";
  }

  renderMove(index, player, winningLine, draw);
  playSound(winningLine ? [523, 659, 784] : gameOver ? [392, 330, 294] : [440]);
}

function scheduleComputerMove() {
  if (computerTimer !== null || gameOver || mode !== "computer" || currentPlayer !== "O") return;

  status.textContent = "El computador está pensando...";
  cells.forEach(cell => { cell.disabled = true; });
  const delay = 400 + Math.floor(Math.random() * 301);

  computerTimer = setTimeout(() => {
    computerTimer = null;
    if (gameOver || mode !== "computer" || currentPlayer !== "O") return;

    const strategies = {
      easy: chooseEasyMove,
      medium: chooseMediumMove,
      hard: chooseHardMove
    };
    const index = strategies[difficultySelect.value](board);
    play(index);
    if (!gameOver) {
      cells.forEach((cell, position) => { cell.disabled = Boolean(board[position]); });
    }
  }, delay);
}

function restart() {
  clearTimeout(computerTimer);
  computerTimer = null;
  board = Array(9).fill("");
  currentPlayer = "X";
  gameOver = false;
  status.textContent = "Turno de X";
  cells.forEach((cell, index) => {
    cell.textContent = "";
    cell.classList.remove("x", "o", "winning");
    cell.setAttribute("aria-label", cellLabel(index, ""));
    cell.disabled = false;
  });
}

cells.forEach((cell, index) => {
  cell.addEventListener("click", () => {
    if (mode === "computer" && currentPlayer === "O") return;
    play(index);
    if (mode === "computer" && !gameOver && currentPlayer === "O") {
      scheduleComputerMove();
    }
  });
});
restartButton.addEventListener("click", restart);
modeSelect.addEventListener("change", () => {
  mode = modeSelect.value;
  restart();
  difficultyControl.hidden = mode !== "computer";
  labelO.textContent = mode === "computer" ? "Computador O" : "Jugador O";
  Object.keys(scores).forEach(key => { scores[key].textContent = score[mode][key]; });
});
difficultySelect.addEventListener("change", restart);
themeToggle.addEventListener("click", () => {
  const lightMode = document.body.classList.toggle("light");
  themeToggle.textContent = lightMode ? "Modo oscuro" : "Modo claro";
  themeToggle.setAttribute("aria-pressed", String(lightMode));
});
