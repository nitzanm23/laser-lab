/**
 * Laser Lab: level maps.
 *
 * Chambers are written as small text maps, one string per row, so a level can be read and edited
 * at a glance. This module turns a map into the level object the engine uses, and rejects maps
 * with a missing emitter, a stray character, or a row of the wrong length.
 *
 *   .  empty floor          #  wall              O  receiver
 *   >  <  ^  v  emitter, pointing right, left, up, or down
 *   /  \  mirror that rotates
 *   F  B  fixed gold mirror, as / and as \
 *   Z  S  beam splitter that rotates, starting as / and as \
 */

// --- Legend ---
const EMITTERS = { ">": "E", "<": "W", "^": "N", v: "S" };

const MIRRORS = {
  "/": { initial: "/", fixed: false, splitter: false },
  "\\": { initial: "\\", fixed: false, splitter: false },
  F: { initial: "/", fixed: true, splitter: false },
  B: { initial: "\\", fixed: true, splitter: false },
  Z: { initial: "/", fixed: false, splitter: true },
  S: { initial: "\\", fixed: false, splitter: true },
};

// --- Types ---
/**
 * @typedef {object} LevelDefinition
 * @property {string} id
 * @property {string} name
 * @property {string} chapter
 * @property {string} hint
 * @property {number} targetMoves the fewest rotations that solve it (checked by the tests)
 * @property {string[]} map
 *
 * @typedef {object} Level
 * @property {string} id
 * @property {string} name
 * @property {string} chapter
 * @property {string} hint
 * @property {number} targetMoves
 * @property {number} size
 * @property {{ x: number, y: number, direction: "N" | "E" | "S" | "W" }} source
 * @property {{ x: number, y: number }[]} targets
 * @property {{ x: number, y: number, initial: "/" | "\\", fixed: boolean, splitter: boolean }[]} mirrors
 * @property {{ x: number, y: number }[]} walls
 */

// --- Parsing ---
/**
 * Turns a level definition into a level. Throws a clear error for an invalid map.
 * @param {LevelDefinition} definition
 * @returns {Level}
 */
export function parseLevel({ map, ...details }) {
  const size = map.length;
  const level = {
    ...details,
    size,
    source: null,
    targets: [],
    mirrors: [],
    walls: [],
  };

  map.forEach((row, y) => {
    if (row.length !== size)
      throw new Error(`${details.id}: row ${y + 1} is not ${size} wide.`);
    [...row].forEach((character, x) => {
      if (character === ".") return;
      if (character === "#") level.walls.push({ x, y });
      else if (character === "O") level.targets.push({ x, y });
      else if (EMITTERS[character]) {
        if (level.source)
          throw new Error(`${details.id}: more than one emitter.`);
        level.source = { x, y, direction: EMITTERS[character] };
      } else if (MIRRORS[character])
        level.mirrors.push({ x, y, ...MIRRORS[character] });
      else throw new Error(`${details.id}: unknown character "${character}".`);
    });
  });

  if (!level.source) throw new Error(`${details.id}: no emitter.`);
  if (!level.targets.length) throw new Error(`${details.id}: no receiver.`);
  return level;
}

/**
 * Counts what makes a chamber harder, for its briefing.
 * @param {Level} level
 */
export function inventory(level) {
  return {
    receivers: level.targets.length,
    mirrors: level.mirrors.filter((mirror) => !mirror.fixed && !mirror.splitter)
      .length,
    fixed: level.mirrors.filter((mirror) => mirror.fixed).length,
    splitters: level.mirrors.filter((mirror) => mirror.splitter).length,
  };
}
