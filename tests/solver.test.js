/**
 * Laser Lab: solver and hint tests.
 *
 * Hints move from general to one legal step, always lead to a solution from any board, and the
 * briefing counts distractions.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { levels } from "../scripts/data/levels.js";
import { createGame, fireLaser, rotateMirror } from "../scripts/game/engine.js";
import {
  cellName,
  countDistractions,
  findSolution,
  nextHint,
} from "../scripts/game/solver.js";

test("hints move from general advice to one legal step, and lead to a solution", () => {
  for (const level of levels) {
    let game = createGame(level);
    assert.equal(nextHint(level, game, 1).text, level.hint);
    assert.equal(nextHint(level, game, 2).index, null);
    for (let step = 0; ; step++) {
      const hint = nextHint(level, game, 3);
      if (hint.index === null) {
        assert.equal(fireLaser(level, game).won, true, level.id);
        break;
      }
      assert.equal(level.mirrors[hint.index].fixed, false);
      game = rotateMirror(game, hint.index);
      assert.ok(step < 12, `${level.id}: hints must reach a solution`);
    }
  }
});

test("the solver recovers after a distraction or a correct mirror is rotated", () => {
  for (const level of levels) {
    let game = createGame(level);
    for (const index of level.mirrors.keys()) game = rotateMirror(game, index);
    const solution = findSolution(level, game.orientations);
    assert.ok(solution, level.id);
    for (const index of solution.changes) game = rotateMirror(game, index);
    assert.equal(fireLaser(level, game).won, true, level.id);
  }
});

test("the third hint names the mirror's cell", () => {
  const level = levels[0];
  const hint = nextHint(level, createGame(level), 3);
  assert.equal(hint.index, 0);
  assert.match(hint.text, /mirror at D5/);
  assert.equal(cellName({ x: 7, y: 0 }), "H1");
});

test("distractions are the movable mirrors the best answer never touches", () => {
  assert.equal(countDistractions(levels[0]), 0);
  assert.equal(
    countDistractions(levels.find((level) => level.id === "choose-wisely")),
    1,
  );
});
