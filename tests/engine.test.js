/**
 * Laser Lab: engine tests.
 *
 * Reflections, walls, board exits, loops, beam splitters and several receivers, fixed mirrors,
 * immutable updates, undo, win locking, and star boundaries.
 */

import assert from "node:assert/strict";
import test from "node:test";

import { levels } from "../scripts/data/levels.js";
import {
  createGame,
  fireLaser,
  reflect,
  rotateMirror,
  starsFor,
  traceBeams,
  undoMove,
} from "../scripts/game/engine.js";
import { parseLevel } from "../scripts/game/level-map.js";

/** A small test chamber from a text map. */
const chamber = (...map) => parseLevel({ id: "test", map });

const startOf = (level) => level.mirrors.map((mirror) => mirror.initial);

test("both mirror types reflect all four directions", () => {
  assert.deepEqual(
    ["N", "E", "S", "W"].map((direction) => reflect(direction, "/")),
    ["E", "N", "W", "S"],
  );
  assert.deepEqual(
    ["N", "E", "S", "W"].map((direction) => reflect(direction, "\\")),
    ["W", "S", "E", "N"],
  );
  assert.throws(() => reflect("up", "/"));
});

test("a shot ends at a wall, at the board edge, or in the receiver", () => {
  assert.equal(
    traceBeams(chamber(">.#O", "....", "....", "...."), []).outcome,
    "blocked",
  );
  assert.equal(
    traceBeams(chamber(">...", "....", "....", "...O"), []).outcome,
    "escaped",
  );
  const hit = traceBeams(chamber(">..O", "....", "....", "...."), []);
  assert.equal(hit.outcome, "hit");
  assert.equal(hit.won, true);
  assert.deepEqual(hit.paths[0].points.at(-1), { x: 3, y: 0 });
});

test("a beam that repeats its position and direction ends as a loop", () => {
  // Right, up, left, down, and back through the emitter's cell, forever
  const level = chamber("/.\\.", "....", "\\>/.", "...O");
  assert.equal(traceBeams(level, startOf(level)).outcome, "loop");
});

test("a beam may cross its own path without looping", () => {
  // Down, right, up through the first leg, then right into the receiver
  const level = chamber(
    ".\\...O",
    "......",
    ".v....",
    "......",
    ".\\./..",
    "......",
  );
  const beam = traceBeams(level, ["/", "\\", "/"]);
  assert.notEqual(beam.outcome, "loop");
});

test("a splitter sends one beam straight on and one reflected", () => {
  const level = chamber(">.Z.O", "..O..", ".....", ".....", ".....");
  const beam = traceBeams(level, ["\\"]);
  assert.equal(beam.paths.length, 2);
  assert.deepEqual(beam.lit, [0, 1]);
  assert.equal(beam.won, true);
});

test("every receiver must be lit to win", () => {
  const level = chamber(">.Z.O", ".....", "..O..", ".....", ".....");
  const beam = traceBeams(level, ["/"]);
  assert.equal(beam.outcome, "partial");
  assert.deepEqual(beam.lit, [0]);
  assert.equal(traceBeams(level, ["\\"]).won, true);
});

test("fixed mirrors cannot rotate and leave no undo history", () => {
  const level = levels.find((item) =>
    item.mirrors.some((mirror) => mirror.fixed),
  );
  const game = createGame(level);
  const index = level.mirrors.findIndex((mirror) => mirror.fixed);
  assert.equal(rotateMirror(game, index), game);
});

test("invalid rotations change nothing", () => {
  const game = createGame(levels[0]);
  for (const value of [-1, Number.NaN, 1.5, 200])
    assert.equal(rotateMirror(game, value), game);
});

test("undo restores the board and the move count without changing earlier states", () => {
  const start = createGame(levels[0]);
  const rotated = rotateMirror(start, 0);
  const fired = fireLaser(levels[0], rotateMirror(rotated, 0));
  const snapshot = structuredClone(fired);
  const undone = undoMove(fired);
  assert.equal(undone.moves, 1);
  assert.equal(undone.beam, null);
  assert.deepEqual(undone.orientations, rotated.orientations);
  assert.deepEqual(fired, snapshot);
  assert.equal(undoMove(undoMove(fired)).moves, 0);
  assert.equal(undoMove(start), start);
});

test("a solved chamber locks: no rotation, undo, or second shot", () => {
  const level = levels[0];
  const won = fireLaser(level, rotateMirror(createGame(level), 0));
  assert.equal(won.won, true);
  assert.equal(rotateMirror(won, 0), won);
  assert.equal(undoMove(won), won);
  assert.equal(fireLaser(level, won), won);
});

test("stars reward the target and every other win", () => {
  assert.equal(starsFor(3, 3), 3);
  assert.equal(starsFor(4, 3), 2);
  assert.equal(starsFor(5, 3), 2);
  assert.equal(starsFor(6, 3), 1);
  assert.throws(() => starsFor(-1, 3));
});
