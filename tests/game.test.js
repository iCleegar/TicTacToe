const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");

function createGame() {
  class Element {
    constructor() {
      this.textContent = "";
      this.value = "";
      this.disabled = false;
      this.hidden = false;
      this.listeners = {};
      const classes = new Set();
      this.classList = {
        add: name => classes.add(name),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle: name => classes.has(name) ? (classes.delete(name), false) : (classes.add(name), true)
      };
    }

    setAttribute() {}
    addEventListener(type, listener) { this.listeners[type] = listener; }
    dispatch(type) { this.listeners[type](); }
    click() { if (!this.disabled) this.dispatch("click"); }
  }

  const cells = Array.from({ length: 9 }, () => new Element());
  const elements = {};
  for (const id of ["status", "restart", "theme-toggle", "game-mode", "difficulty-control",
    "difficulty", "label-o", "score-x", "score-o", "score-draw"]) {
    elements[id] = new Element();
  }
  elements["game-mode"].value = "players";
  elements.difficulty.value = "easy";
  elements["difficulty-control"].hidden = true;

  const timers = new Map();
  let nextTimer = 0;
  const math = Object.create(Math);
  const context = vm.createContext({
    document: {
      querySelectorAll: () => cells,
      querySelector: selector => elements[selector.slice(1)],
      body: new Element()
    },
    window: {},
    console: { warn() {} },
    Math: math,
    setTimeout(callback, delay) {
      const id = ++nextTimer;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  });
  vm.runInContext(source, context);

  return {
    cells, elements, timers, math,
    api: vm.runInContext("({ chooseEasyMove, chooseMediumMove, chooseHardMove, getOptimalMoves, minimax })", context),
    runTimers() {
      for (const [id, timer] of timers) {
        timers.delete(id);
        timer.callback();
      }
    }
  };
}

const lines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

test("fácil elige únicamente casillas disponibles", () => {
  const { api, math } = createGame();
  const position = ["X", "", "O", "X", "", "O", "", "X", ""];
  for (const random of [0, 0.25, 0.5, 0.999]) {
    math.random = () => random;
    const move = api.chooseEasyMove(position);
    assert.equal(position[move], "");
  }
  assert.deepEqual(position, ["X", "", "O", "X", "", "O", "", "X", ""]);
});

test("medio prioriza ganar y bloquea amenazas en las ocho líneas", () => {
  const { api } = createGame();
  for (const line of lines) {
    const win = Array(9).fill("");
    win[line[0]] = "O";
    win[line[1]] = "O";
    assert.equal(api.chooseMediumMove(win), line[2]);

    const block = Array(9).fill("");
    block[line[0]] = "X";
    block[line[1]] = "X";
    assert.equal(api.chooseMediumMove(block), line[2]);
  }
  assert.equal(api.chooseMediumMove(["X", "X", "", "O", "O", "", "", "", ""]), 5);
  assert.equal(api.chooseMediumMove(["X", "", "", "", "", "", "", "", "O"]), 4);
  const fallback = ["X", "", "", "O", "O", "X", "", "", ""];
  assert.equal(fallback[api.chooseMediumMove(fallback)], "");
});

test("minimax conserva el tablero y elige aleatoriamente entre jugadas óptimas", () => {
  const { api, math } = createGame();
  const position = ["", "", "", "", "X", "", "", "", ""];
  const original = position.slice();
  const best = Array.from(api.getOptimalMoves(position));
  assert.ok(best.length > 1);
  math.random = () => 0;
  assert.equal(api.chooseHardMove(position), best[0]);
  math.random = () => 0.999;
  assert.equal(api.chooseHardMove(position), best[best.length - 1]);
  assert.deepEqual(position, original);
});

test("difícil no pierde frente a ninguna secuencia humana ni desempate óptimo", () => {
  const { api } = createGame();
  const seen = new Set();
  let terminals = 0;

  function winner(position, player) {
    return lines.some(line => line.every(index => position[index] === player));
  }

  function explore(position) {
    const key = position.map(value => value || "-").join("");
    if (seen.has(key)) return;
    seen.add(key);

    for (let human = 0; human < 9; human++) {
      if (position[human]) continue;
      const afterHuman = position.slice();
      afterHuman[human] = "X";
      assert.equal(winner(afterHuman, "X"), false, `Victoria humana: ${afterHuman}`);
      if (afterHuman.every(Boolean)) {
        terminals++;
        continue;
      }

      const snapshot = afterHuman.slice();
      const moves = Array.from(api.getOptimalMoves(afterHuman));
      assert.deepEqual(afterHuman, snapshot);
      assert.ok(moves.length > 0);
      for (const computer of moves) {
        assert.equal(afterHuman[computer], "");
        const afterComputer = afterHuman.slice();
        afterComputer[computer] = "O";
        if (winner(afterComputer, "O") || afterComputer.every(Boolean)) {
          terminals++;
        } else {
          explore(afterComputer);
        }
      }
    }
  }

  explore(Array(9).fill(""));
  assert.ok(seen.size > 100);
  assert.ok(terminals > 0);
});

test("minimax selecciona todas las mejores jugadas en posiciones legales", () => {
  const { api } = createGame();
  const memo = new Map();
  const seen = new Set();
  let prefersFastWin = false;
  let delaysLoss = false;

  function winner(position, player) {
    return lines.some(line => line.every(index => position[index] === player));
  }

  function afterPly(value) {
    return value > 0 ? value - 1 : value < 0 ? value + 1 : 0;
  }

  function reference(position, player) {
    if (winner(position, "O")) return 10;
    if (winner(position, "X")) return -10;
    const key = position.map(value => value || "-").join("") + player;
    if (memo.has(key)) return memo.get(key);
    const moves = position.flatMap((value, index) => value ? [] : [index]);
    if (!moves.length) return 0;
    const values = moves.map(index => {
      const next = position.slice();
      next[index] = player;
      return afterPly(reference(next, player === "O" ? "X" : "O"));
    });
    const value = player === "O" ? Math.max(...values) : Math.min(...values);
    memo.set(key, value);
    return value;
  }

  function explore(position, player) {
    if (winner(position, "X") || winner(position, "O")) return;
    const key = position.map(value => value || "-").join("") + player;
    if (seen.has(key)) return;
    seen.add(key);
    const moves = position.flatMap((value, index) => value ? [] : [index]);
    if (player === "O" && moves.length) {
      const values = moves.map(index => {
        const next = position.slice();
        next[index] = "O";
        return afterPly(reference(next, "X"));
      });
      const best = Math.max(...values);
      const expected = moves.filter((_, index) => values[index] === best);
      assert.deepEqual(Array.from(api.getOptimalMoves(position)), expected, `Posición: ${key}`);
      if (best > 0 && values.some(value => value > 0 && value < best)) prefersFastWin = true;
      if (best < 0 && values.some(value => value < best)) delaysLoss = true;
    }
    for (const index of moves) {
      const next = position.slice();
      next[index] = player;
      explore(next, player === "X" ? "O" : "X");
    }
  }

  explore(Array(9).fill(""), "X");
  assert.ok(prefersFastWin);
  assert.ok(delaysLoss);
});

test("reiniciar y cambiar dificultad o modo cancelan los movimientos pendientes", () => {
  const game = createGame();
  const { elements, cells, timers } = game;
  elements["game-mode"].value = "computer";
  elements["game-mode"].dispatch("change");
  assert.equal(elements["difficulty-control"].hidden, false);

  for (const action of ["restart", "difficulty", "game-mode"]) {
    cells[0].click();
    assert.equal(timers.size, 1);
    assert.ok([...timers.values()][0].delay >= 400 && [...timers.values()][0].delay <= 700);
    assert.ok(cells.every(cell => cell.disabled));
    if (action === "difficulty") elements.difficulty.value = "hard";
    if (action === "game-mode") elements["game-mode"].value = "players";
    elements[action].dispatch(action === "restart" ? "click" : "change");
    assert.equal(timers.size, 0);
    game.runTimers();
    assert.ok(cells.every(cell => cell.textContent === ""));
    if (action === "game-mode") {
      assert.equal(elements["difficulty-control"].hidden, true);
      elements["game-mode"].value = "computer";
      elements["game-mode"].dispatch("change");
    }
  }
  assert.equal(elements.difficulty.value, "hard");
});
