/**
 * Laser Lab: storage tests.
 *
 * Saving and loading, the unlock order, best scores, total stars, edited or corrupt data, a
 * blocked storage, and the storage key convention.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { levels } from "../scripts/data/levels.js";
import { starsFor } from "../scripts/game/engine.js";
import {
  STORAGE_KEY,
  emptyProgress,
  loadProgress,
  recordWin,
  saveProgress,
  totalStars,
  unlockedLevel,
} from "../scripts/services/storage.js";

/** An in-memory stand-in for localStorage. */
function memoryStorage(value = null) {
  return {
    value,
    getItem() {
      return this.value;
    },
    setItem(_key, next) {
      this.value = next;
    },
  };
}

test("a win keeps the best score and unlocks exactly one chamber", () => {
  const start = emptyProgress(5);
  const one = recordWin(start, 0, 3);
  assert.equal(unlockedLevel(start), 0);
  assert.equal(unlockedLevel(one), 1);
  assert.equal(start.best[0], null);
  assert.equal(recordWin(one, 0, 5).best[0], 3);
  assert.equal(recordWin(one, 0, 1).best[0], 1);
  assert.equal(unlockedLevel({ best: [1, 1, 1] }), 2);
});

test("progress survives a reload", () => {
  const storage = memoryStorage();
  const progress = {
    best: [1, null, null, null, null],
    current: 1,
    sound: true,
  };
  assert.equal(saveProgress(progress, storage), true);
  assert.deepEqual(loadProgress(5, storage), { progress, available: true });
});

test("a locked chamber cannot be selected through saved data", () => {
  const storage = memoryStorage(
    JSON.stringify({ best: [null, null, null], current: 2 }),
  );
  assert.equal(loadProgress(3, storage).progress.current, 0);
});

test("edited or corrupt progress starts a fresh game", () => {
  for (const raw of [
    "broken",
    "null",
    "{}",
    JSON.stringify({ best: [null, 1, null], current: 0 }),
    JSON.stringify({ best: [-1, null, null], current: 0 }),
    JSON.stringify({ best: [1, null], current: 0 }),
    JSON.stringify({ best: [1.5, null, null], current: 0 }),
  ]) {
    const result = loadProgress(3, memoryStorage(raw));
    assert.deepEqual(result.progress, emptyProgress(3), raw);
    assert.equal(result.available, true);
  }
});

test("a blocked storage never stops the game", () => {
  const blocked = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("quota");
    },
  };
  assert.deepEqual(loadProgress(20, blocked), {
    progress: emptyProgress(20),
    available: false,
  });
  assert.equal(saveProgress(emptyProgress(20), blocked), false);
});

test("total stars add up the best score of every solved chamber", () => {
  const progress = {
    best: [levels[0].targetMoves, levels[1].targetMoves + 2, 99],
  };
  assert.equal(
    totalStars(
      { best: [...progress.best, ...Array(17).fill(null)] },
      levels,
      starsFor,
    ),
    6,
  );
});

test("the storage key follows the name:key:version convention", () => {
  assert.match(STORAGE_KEY, /^laser-lab:[a-z]+:v1$/);
});
