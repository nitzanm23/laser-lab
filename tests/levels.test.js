/**
 * Laser Lab: chamber tests.
 *
 * Every chamber is checked with the solver: it parses, starts unsolved, can be solved, and its
 * three-star target is exactly the fewest rotations. Map errors are reported clearly.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { CHAPTERS, levels } from "../scripts/data/levels.js";
import {
  createGame,
  fireLaser,
  rotateMirror,
  starsFor,
  traceBeams,
} from "../scripts/game/engine.js";
import { parseLevel } from "../scripts/game/level-map.js";
import { countBestSolutions, findSolution } from "../scripts/game/solver.js";

test("twenty chambers in four chapters of five", () => {
  assert.equal(levels.length, 20);
  assert.deepEqual(Object.keys(CHAPTERS), [
    ...new Set(levels.map((level) => level.chapter)),
  ]);
  for (const chapter of Object.keys(CHAPTERS))
    assert.equal(levels.filter((level) => level.chapter === chapter).length, 5);
  assert.equal(new Set(levels.map((level) => level.id)).size, levels.length);
});

test("every chamber stays small enough for the exact solver", () => {
  for (const level of levels) {
    const movable = level.mirrors.filter((mirror) => !mirror.fixed).length;
    assert.ok(movable <= 10, `${level.id} has ${movable} movable mirrors`);
  }
});

for (const [index, level] of levels.entries()) {
  test(`${index + 1}. ${level.name}: starts unsolved and solves in exactly ${level.targetMoves}`, () => {
    let game = createGame(level);
    assert.equal(traceBeams(level, game.orientations).won, false);
    const solution = findSolution(level, game.orientations);
    assert.ok(solution, "the chamber must be solvable");
    assert.equal(solution.changes.length, level.targetMoves);
    for (const mirror of solution.changes) game = rotateMirror(game, mirror);
    const won = fireLaser(level, game);
    assert.equal(won.won, true);
    assert.equal(starsFor(won.moves, level.targetMoves), 3);
  });
}

test("splitter chambers have one best answer and need their splitters", () => {
  for (const level of levels.filter((item) => item.chapter === "Spectrum")) {
    assert.ok(level.targets.length >= 2, level.id);
    assert.ok(
      level.mirrors.some((mirror) => mirror.splitter),
      level.id,
    );
    assert.equal(countBestSolutions(level), 1, level.id);
  }
});

test("invalid maps are rejected with a clear message", () => {
  const base = { id: "broken" };
  assert.throws(
    () => parseLevel({ ...base, map: ["..O", "...", "..."] }),
    /no emitter/,
  );
  assert.throws(
    () => parseLevel({ ...base, map: [">..", "...", "..."] }),
    /no receiver/,
  );
  assert.throws(
    () => parseLevel({ ...base, map: [">.O", "..", "..."] }),
    /row 2/,
  );
  assert.throws(
    () => parseLevel({ ...base, map: [">.O", ".x.", "..."] }),
    /unknown character "x"/,
  );
  assert.throws(
    () => parseLevel({ ...base, map: [">.O", "...", "..<"] }),
    /more than one emitter/,
  );
});

test("the legend maps every piece", () => {
  const level = parseLevel({
    id: "legend",
    map: [">/\\F", "BZS#", "O...", "...."],
  });
  assert.deepEqual(level.source, { x: 0, y: 0, direction: "E" });
  assert.deepEqual(
    level.mirrors.map(({ initial, fixed, splitter }) => [
      initial,
      fixed,
      splitter,
    ]),
    [
      ["/", false, false],
      ["\\", false, false],
      ["/", true, false],
      ["\\", true, false],
      ["/", false, true],
      ["\\", false, true],
    ],
  );
  assert.deepEqual(level.walls, [{ x: 3, y: 1 }]);
  assert.deepEqual(level.targets, [{ x: 0, y: 2 }]);
});
