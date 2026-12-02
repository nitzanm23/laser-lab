/**
 * Laser Lab: game rules.
 *
 * Pure functions with no DOM and no storage, so every rule can be tested in Node. A beam travels
 * one cell at a time: mirrors turn it 90 degrees, beam splitters send one copy straight on and one
 * reflected, walls stop it, and a receiver absorbs it. A chamber is solved when every receiver is
 * lit at the same time.
 */

// --- Directions and reflections ---
const STEPS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

const REFLECTIONS = {
  "/": { N: "E", E: "N", S: "W", W: "S" },
  "\\": { N: "W", W: "N", S: "E", E: "S" },
};

/**
 * The direction a beam takes after meeting a mirror.
 * @param {"N" | "E" | "S" | "W"} direction
 * @param {"/" | "\\"} mirror
 */
export function reflect(direction, mirror) {
  const result = REFLECTIONS[mirror]?.[direction];
  if (!result) throw new Error("Unknown direction or mirror.");
  return result;
}

// --- Beam tracing ---
/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {"hit" | "blocked" | "escaped" | "loop"} PathEnd
 * @typedef {{ points: Point[], end: PathEnd }} BeamPath
 * @typedef {{ paths: BeamPath[], lit: number[], won: boolean, outcome: "hit" | "partial" | PathEnd }} Beam
 */

/**
 * Traces every beam from the emitter. A splitter starts a second path, and a cell the light has
 * already crossed in the same direction ends a path, so loops always finish.
 * @param {import("./level-map.js").Level} level
 * @param {("/" | "\\")[]} orientations the current orientation of every mirror
 * @returns {Beam}
 */
export function traceBeams(level, orientations) {
  const { x, y, direction } = level.source;
  const queue = [{ x, y, direction, points: [{ x, y }] }];
  const visited = new Set();
  const paths = [];
  const lit = new Set();

  while (queue.length) {
    const beam = queue.shift();
    paths.push({
      points: beam.points,
      end: run(level, orientations, beam, queue, visited, lit),
    });
  }

  const won = lit.size === level.targets.length;
  const outcome = won ? "hit" : lit.size ? "partial" : paths[0].end;
  return { paths, lit: [...lit].sort((a, b) => a - b), won, outcome };
}

/** Moves one beam until it ends, adding new beams for splitters to `queue`. */
function run(level, orientations, beam, queue, visited, lit) {
  let { x, y, direction } = beam;
  while (true) {
    const key = `${x},${y},${direction}`;
    if (visited.has(key)) return "loop";
    visited.add(key);

    const [dx, dy] = STEPS[direction];
    x += dx;
    y += dy;
    if (x < 0 || y < 0 || x >= level.size || y >= level.size) {
      // The line stops at the board edge rather than outside it
      beam.points.push({
        x: Math.max(-0.5, Math.min(level.size - 0.5, x)),
        y: Math.max(-0.5, Math.min(level.size - 0.5, y)),
      });
      return "escaped";
    }
    beam.points.push({ x, y });

    if (level.walls.some((wall) => wall.x === x && wall.y === y))
      return "blocked";
    const target = level.targets.findIndex(
      (cell) => cell.x === x && cell.y === y,
    );
    if (target !== -1) {
      lit.add(target);
      return "hit";
    }

    const index = level.mirrors.findIndex(
      (mirror) => mirror.x === x && mirror.y === y,
    );
    if (index === -1) continue;
    const turned = reflect(direction, orientations[index]);
    if (level.mirrors[index].splitter) {
      queue.push({ x, y, direction: turned, points: [{ x, y }] });
    } else direction = turned;
  }
}

// --- Game state ---
/**
 * @typedef {object} Game
 * @property {("/" | "\\")[]} orientations
 * @property {number} moves rotations in this attempt
 * @property {{ orientations: ("/" | "\\")[], moves: number }[]} history for undo
 * @property {boolean[]} fixed which mirrors cannot rotate
 * @property {Beam | null} beam the last shot, cleared by any rotation
 * @property {boolean} won
 */

/**
 * A fresh attempt at a chamber.
 * @returns {Game}
 */
export function createGame(level) {
  return {
    orientations: level.mirrors.map((mirror) => mirror.initial),
    moves: 0,
    history: [],
    fixed: level.mirrors.map((mirror) => mirror.fixed),
    beam: null,
    won: false,
  };
}

/** Rotates one mirror and counts a move. Fixed mirrors and solved chambers do not change. */
export function rotateMirror(game, index) {
  if (
    game.won ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= game.orientations.length ||
    game.fixed[index]
  )
    return game;
  return {
    ...game,
    orientations: game.orientations.map((value, i) =>
      i === index ? (value === "/" ? "\\" : "/") : value,
    ),
    history: [
      ...game.history,
      { orientations: game.orientations, moves: game.moves },
    ],
    moves: game.moves + 1,
    beam: null,
  };
}

/** Fires the laser and records whether every receiver lit up. */
export function fireLaser(level, game) {
  if (game.won) return game;
  const beam = traceBeams(level, game.orientations);
  return { ...game, beam, won: beam.won };
}

/** Restores the board and the move count from before the last rotation. */
export function undoMove(game) {
  if (game.won || !game.history.length) return game;
  const previous = game.history.at(-1);
  return {
    ...game,
    orientations: [...previous.orientations],
    moves: previous.moves,
    history: game.history.slice(0, -1),
    beam: null,
  };
}

// --- Scoring ---
/**
 * Stars for a solved chamber: three at the target rotation count or fewer, two within two extra
 * rotations, and one for any other win.
 */
export function starsFor(moves, target) {
  if (
    !Number.isInteger(moves) ||
    moves < 0 ||
    !Number.isInteger(target) ||
    target < 0
  )
    throw new Error("Invalid score.");
  return moves <= target ? 3 : moves <= target + 2 ? 2 : 1;
}
