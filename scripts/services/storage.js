/**
 * Laser Lab: saved progress.
 *
 * Best rotation counts, the selected chamber, and the sound setting are kept in localStorage.
 * Every value is checked when it is loaded; anything missing, edited by hand, or from another
 * version starts a fresh game, and a browser that blocks storage can still play.
 */

// --- Storage key ---
/**
 * The site shares its origin (nitzanm23.github.io) with my other projects, so the key starts with
 * the project name and ends with a version (the name:key:version convention).
 */
export const STORAGE_KEY = "laser-lab:progress:v1";

// --- Progress ---
/**
 * @typedef {{ best: (number | null)[], current: number, sound: boolean }} Progress
 * `best[i]` is the fewest rotations that solved chamber i, or null while it is unsolved.
 */

/**
 * Progress for a new player: nothing solved, the first chamber selected, and sound off.
 * @returns {Progress}
 */
export function emptyProgress(count) {
  return { best: Array(count).fill(null), current: 0, sound: false };
}

/** The furthest chamber the player may open: the first unsolved one. */
export function unlockedLevel(progress) {
  const first = progress.best.findIndex((score) => score === null);
  return first === -1 ? progress.best.length - 1 : first;
}

/** Stars earned across all chambers, from the best scores. */
export function totalStars(progress, levels, starsFor) {
  return progress.best.reduce(
    (sum, best, index) =>
      sum + (best === null ? 0 : starsFor(best, levels[index].targetMoves)),
    0,
  );
}

// --- Loading and saving ---
/**
 * The saved progress, checked value by value.
 * @param {number} count how many chambers the game has
 * @param {Pick<Storage, "getItem">} [storage]
 * @returns {{ progress: Progress, available: boolean }} `available` is false if storage failed
 */
export function loadProgress(count, storage = globalThis.localStorage) {
  const fallback = emptyProgress(count);
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { progress: fallback, available: false };
  }
  if (raw === null) return { progress: fallback, available: true };
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { progress: fallback, available: true };
  }
  const valid =
    Array.isArray(data?.best) &&
    data.best.length === count &&
    data.best.every(
      (score) => score === null || (Number.isSafeInteger(score) && score >= 0),
    ) &&
    Number.isInteger(data.current) &&
    data.current >= 0 &&
    data.current < count &&
    // Chambers unlock in order, so a solved chamber after an unsolved one means edited data
    data.best.every(
      (score, index, all) =>
        score === null || index === 0 || all[index - 1] !== null,
    );
  if (!valid) return { progress: fallback, available: true };
  return {
    progress: {
      best: data.best,
      sound: data.sound === true,
      current: Math.min(data.current, unlockedLevel(data)),
    },
    available: true,
  };
}

/**
 * Saves the progress. A full or blocked storage is reported, never thrown.
 * @returns {boolean} true if it was saved
 */
export function saveProgress(progress, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

/** Records a solved chamber, keeping the better of the old and new rotation counts. */
export function recordWin(progress, index, moves) {
  const best = [...progress.best];
  best[index] = best[index] === null ? moves : Math.min(best[index], moves);
  return { ...progress, best };
}
