/**
 * Laser Lab: board view.
 *
 * Builds the board for a chamber, keeps every mirror's orientation and label in sync with the
 * game, and draws the beam: each path traces at the speed of the one before it, with a flash
 * where the light turns, splits, or stops, and each receiver lights the moment its beam arrives.
 * It never decides whether a chamber is solved; that is the engine's job.
 */

import { cellName } from "../game/solver.js";

const SVG = "http://www.w3.org/2000/svg";

/** Time the beam takes to cross one cell, in milliseconds. */
const STEP = 55;

const DIRECTION_NAMES = { N: "up", E: "right", S: "down", W: "left" };

// --- Building the board ---
/**
 * Draws a chamber into `container` and returns the view used by the other functions.
 * @param {HTMLElement} container
 * @param {import("../game/level-map.js").Level} level
 * @param {(index: number) => void} onRotate called with the mirror's index on a click or key
 */
export function mountBoard(container, level, onRotate) {
  container.replaceChildren();
  container.style.setProperty("--size", String(level.size));
  const grid = document.createElement("div");
  grid.className = "cells";

  const mirrors = [];
  const receivers = [];
  const receiverAt = new Map();
  for (let y = 0; y < level.size; y++) {
    for (let x = 0; x < level.size; x++) {
      const cell = createCell(level, x, y, onRotate);
      if (cell.dataset.mirror) mirrors[Number(cell.dataset.mirror)] = cell;
      if (cell.dataset.receiver) {
        receivers[Number(cell.dataset.receiver)] = cell;
        receiverAt.set(`${x},${y}`, cell);
      }
      grid.append(cell);
    }
  }

  const svg = document.createElementNS(SVG, "svg");
  svg.classList.add("beam-layer");
  svg.setAttribute("viewBox", `0 0 ${level.size * 100} ${level.size * 100}`);
  svg.setAttribute("aria-hidden", "true");
  container.append(grid, svg);

  grid.addEventListener("keydown", (event) => moveFocus(event, mirrors));
  return { container, mirrors, receivers, receiverAt, svg, timers: [] };
}

/** One board cell: a mirror button, or a labelled piece, or empty floor. */
function createCell(level, x, y, onRotate) {
  const index = level.mirrors.findIndex(
    (mirror) => mirror.x === x && mirror.y === y,
  );
  const mirror = level.mirrors[index];
  const cell = document.createElement(
    mirror && !mirror.fixed ? "button" : "div",
  );
  cell.className = "cell";

  if (mirror) {
    cell.classList.add("mirror");
    cell.classList.toggle("mirror--fixed", mirror.fixed);
    cell.classList.toggle("mirror--splitter", mirror.splitter);
    cell.dataset.mirror = String(index);
    cell.innerHTML =
      '<span class="mirror__glass" aria-hidden="true"></span><span class="mirror__pivot" aria-hidden="true"></span>';
    if (mirror.fixed) cell.setAttribute("role", "img");
    else {
      cell.type = "button";
      cell.addEventListener("click", () => onRotate(index));
    }
    return cell;
  }

  const source = level.source.x === x && level.source.y === y;
  const target = level.targets.findIndex(
    (item) => item.x === x && item.y === y,
  );
  const wall = level.walls.some((item) => item.x === x && item.y === y);
  if (source) {
    cell.classList.add("emitter");
    cell.innerHTML = '<span class="emitter__body"><span></span></span>';
    cell.style.setProperty(
      "--emitter-angle",
      `${{ E: 0, S: 90, W: 180, N: 270 }[level.source.direction]}deg`,
    );
    cell.setAttribute("role", "img");
    cell.setAttribute(
      "aria-label",
      `Laser emitter at ${cellName({ x, y })}, pointing ${DIRECTION_NAMES[level.source.direction]}`,
    );
  } else if (target !== -1) {
    cell.classList.add("receiver");
    cell.dataset.receiver = String(target);
    cell.innerHTML = '<span class="receiver__ring"><span></span></span>';
    cell.setAttribute("role", "img");
  } else if (wall) {
    cell.classList.add("wall");
    cell.innerHTML = "<span></span>";
    cell.setAttribute("role", "img");
    cell.setAttribute("aria-label", `Wall at ${cellName({ x, y })}`);
  } else cell.setAttribute("aria-hidden", "true");
  return cell;
}

/** Arrow keys, Home, and End move the focus between the mirrors that can rotate. */
function moveFocus(event, mirrors) {
  const keys = [
    "ArrowRight",
    "ArrowDown",
    "ArrowLeft",
    "ArrowUp",
    "Home",
    "End",
  ];
  if (!keys.includes(event.key) || !event.target.matches("button.mirror"))
    return;
  event.preventDefault();
  const available = mirrors.filter(
    (cell) => cell.tagName === "BUTTON" && !cell.disabled,
  );
  const position = available.indexOf(event.target);
  const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? available.length - 1
        : (position + step + available.length) % available.length;
  available[next]?.focus();
}

// --- Keeping the board in sync ---
/**
 * Shows every mirror's orientation, whether it can be rotated now, and its spoken label.
 * @param {ReturnType<typeof mountBoard>} view
 */
export function updateBoard(view, level, game, { locked = false } = {}) {
  view.mirrors.forEach((cell, index) => {
    const mirror = level.mirrors[index];
    const orientation = game.orientations[index];
    cell.classList.toggle("is-backslash", orientation === "\\");
    if (!mirror.fixed) cell.disabled = game.won || locked;
    const kind = mirror.splitter
      ? "Beam splitter"
      : mirror.fixed
        ? "Fixed mirror"
        : "Mirror";
    const shape = orientation === "/" ? "slash" : "backslash";
    cell.setAttribute(
      "aria-label",
      `${kind} at ${cellName(mirror)}, ${shape}${mirror.fixed ? "" : ". Press to rotate"}`,
    );
  });
  view.receivers.forEach((cell, index) => {
    const lit = cell.classList.contains("is-lit");
    cell.setAttribute(
      "aria-label",
      `Receiver at ${cellName(level.targets[index])}${lit ? ", lit" : ""}`,
    );
  });
}

/** Outlines the mirror the third hint suggests, or removes the outline with null. */
export function highlightMirror(view, index) {
  view.mirrors.forEach((cell, i) =>
    cell.classList.toggle("is-hinted", i === index),
  );
}

// --- Beam ---
/** Removes the beam, its flashes, and any lit receivers, and cancels a beam still drawing. */
export function clearBeam(view) {
  view.timers.forEach(clearTimeout);
  view.timers = [];
  view.svg.replaceChildren();
  view.receivers.forEach((cell) => cell.classList.remove("is-lit"));
  view.container.classList.remove("is-solved");
}

/**
 * Draws a shot. Animated, each path starts when the light reaches its splitter.
 * @param {ReturnType<typeof mountBoard>} view
 * @param {import("../game/engine.js").Beam} beam
 * @param {{ animate: boolean }} options
 * @returns {number} how long the drawing takes, in milliseconds
 */
export function showBeam(view, beam, { animate }) {
  clearBeam(view);
  const timeline = schedule(beam.paths);
  let total = 0;

  beam.paths.forEach((path, index) => {
    const { delay, duration } = timeline[index];
    total = Math.max(total, delay + duration);
    const points = path.points
      .map((p) => `${(p.x + 0.5) * 100},${(p.y + 0.5) * 100}`)
      .join(" ");
    for (const name of ["beam-glow", "beam-core"]) {
      const line = document.createElementNS(SVG, "polyline");
      line.setAttribute("points", points);
      line.setAttribute("class", name);
      line.setAttribute("pathLength", "1");
      line.style.setProperty("--delay", `${animate ? delay : 0}ms`);
      line.style.setProperty("--duration", `${animate ? duration : 1}ms`);
      view.svg.append(line);
    }
    for (const turn of turns(path.points))
      addSpark(
        view,
        path.points[turn],
        animate ? delay + turn * STEP : 0,
        false,
      );
    if (path.end === "blocked" || path.end === "escaped")
      addSpark(view, path.points.at(-1), animate ? delay + duration : 0, true);
  });

  // Each receiver lights when its own beam arrives
  beam.paths.forEach((path, index) => {
    if (path.end !== "hit") return;
    const last = path.points.at(-1);
    const cell = view.receiverAt.get(`${last.x},${last.y}`);
    if (!cell) return;
    const light = () => cell.classList.add("is-lit");
    const at = timeline[index].delay + timeline[index].duration;
    if (animate) view.timers.push(setTimeout(light, at));
    else light();
  });

  if (beam.won) {
    const solved = () => view.container.classList.add("is-solved");
    if (animate) view.timers.push(setTimeout(solved, total));
    else solved();
  }
  return animate ? total : 0;
}

/** When each path starts and how long it draws: a split path starts when its parent arrives. */
function schedule(paths) {
  const timeline = [];
  paths.forEach((path, index) => {
    let delay = 0;
    if (index > 0) {
      const start = path.points[0];
      for (let parent = 0; parent < index; parent++) {
        const at = paths[parent].points.findIndex(
          (p) => p.x === start.x && p.y === start.y,
        );
        if (at !== -1) {
          delay = timeline[parent].delay + at * STEP;
          break;
        }
      }
    }
    timeline.push({ delay, duration: (path.points.length - 1) * STEP });
  });
  return timeline;
}

/** Indexes of the points where a path changes direction. */
function turns(points) {
  const result = [];
  for (let i = 1; i < points.length - 1; i++) {
    const before = [
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
    ];
    const after = [
      points[i + 1].x - points[i].x,
      points[i + 1].y - points[i].y,
    ];
    if (before[0] !== after[0] || before[1] !== after[1]) result.push(i);
  }
  return result;
}

function addSpark(view, point, delay, stop) {
  const spark = document.createElementNS(SVG, "circle");
  spark.setAttribute("cx", String((point.x + 0.5) * 100));
  spark.setAttribute("cy", String((point.y + 0.5) * 100));
  spark.setAttribute("r", stop ? "14" : "9");
  spark.setAttribute("class", stop ? "spark spark--stop" : "spark");
  spark.style.setProperty("--delay", `${delay}ms`);
  view.svg.append(spark);
}
