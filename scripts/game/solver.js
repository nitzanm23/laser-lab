/**
 * Laser Lab: solver and hints.
 *
 * Finds the fewest rotations that solve a chamber from any board, by trying every orientation of
 * the movable mirrors. No chamber has more than eight movable mirrors (256 boards), so this is
 * exact and fast; a test keeps every chamber at ten or fewer. The same search checks every level in the tests and powers the third hint.
 */

import { traceBeams } from "./engine.js";

// --- Solver ---
/**
 * The closest solved board to `current`, or null if the chamber cannot be solved.
 * @param {import("./level-map.js").Level} level
 * @param {("/" | "\\")[]} current
 * @returns {{ orientations: ("/" | "\\")[], changes: number[] } | null}
 *   `changes` lists the mirrors to rotate, in board order
 */
export function findSolution(level, current) {
  const movable = level.mirrors.flatMap((mirror, index) =>
    mirror.fixed ? [] : [index],
  );
  let best = null;
  for (let mask = 0; mask < 2 ** movable.length; mask++) {
    const orientations = [...current];
    movable.forEach((index, bit) => {
      orientations[index] = mask & (2 ** bit) ? "/" : "\\";
    });
    const changes = movable.filter(
      (index) => orientations[index] !== current[index],
    );
    if (best && changes.length >= best.changes.length) continue;
    if (traceBeams(level, orientations).won) best = { orientations, changes };
  }
  return best;
}

/**
 * How many different boards solve the chamber with the fewest rotations from its start. Used by
 * the tests to keep every chamber's best answer clear.
 */
export function countBestSolutions(level) {
  const start = level.mirrors.map((mirror) => mirror.initial);
  const best = findSolution(level, start);
  if (!best) return 0;
  const movable = level.mirrors.flatMap((mirror, index) =>
    mirror.fixed ? [] : [index],
  );
  let count = 0;
  for (let mask = 0; mask < 2 ** movable.length; mask++) {
    const orientations = [...start];
    movable.forEach((index, bit) => {
      orientations[index] = mask & (2 ** bit) ? "/" : "\\";
    });
    const changes = movable.filter(
      (index) => orientations[index] !== start[index],
    ).length;
    if (changes === best.changes.length && traceBeams(level, orientations).won)
      count += 1;
  }
  return count;
}

// --- Hints ---
const GENERAL_HINT =
  "Gold mirrors are fixed. Leave silver mirrors that already point the right way alone, and trace the beam from the emitter one turn at a time.";

/**
 * The hint for a tier: 1 is the chamber's own clue, 2 is general advice, and 3 points at one
 * mirror to rotate next (highlighted on the board through `index`).
 * @returns {{ text: string, index: number | null }}
 */
export function nextHint(level, game, tier) {
  if (tier === 1) return { text: level.hint, index: null };
  if (tier === 2) return { text: GENERAL_HINT, index: null };
  const solution = findSolution(level, game.orientations);
  if (!solution)
    return {
      text: "No path works from this board. Restart the chamber.",
      index: null,
    };
  const index = solution.changes[0];
  if (index === undefined)
    return {
      text: "Your mirrors are aligned. Fire the laser to make the connection.",
      index: null,
    };
  const mirror = level.mirrors[index];
  const kind = mirror.splitter ? "splitter" : "mirror";
  return {
    text: `Try rotating the ${kind} at ${cellName(mirror)}. It is highlighted on the board.`,
    index,
  };
}

/** A cell's board coordinate, such as "D5". */
export function cellName({ x, y }) {
  return `${String.fromCharCode(65 + x)}${y + 1}`;
}

// --- Chamber briefing ---
/**
 * How many movable mirrors the solved beam never passes: the chamber's distractions.
 * @param {import("./level-map.js").Level} level
 */
export function countDistractions(level) {
  const start = level.mirrors.map((mirror) => mirror.initial);
  const solution = findSolution(level, start);
  if (!solution) return 0;
  const touched = new Set(
    traceBeams(level, solution.orientations).paths.flatMap((path) =>
      path.points.map((point) => `${point.x},${point.y}`),
    ),
  );
  return level.mirrors.filter(
    (mirror) => !mirror.fixed && !touched.has(`${mirror.x},${mirror.y}`),
  ).length;
}
