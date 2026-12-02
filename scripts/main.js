/**
 * Laser Lab: app.
 *
 * Connects the player's actions to the game rules, the board view, sound, and saved progress:
 * choosing a chamber, rotating mirrors, firing, undo and restart, hints, the result card, and
 * the keyboard shortcuts. The rules live in scripts/game/; this file only wires them to the page.
 */

import { CHAPTERS, levels } from "./data/levels.js";
import {
  createGame,
  fireLaser,
  rotateMirror,
  starsFor,
  undoMove,
} from "./game/engine.js";
import { inventory } from "./game/level-map.js";
import { countDistractions, nextHint } from "./game/solver.js";
import { createSound } from "./services/sound.js";
import {
  loadProgress,
  recordWin,
  saveProgress,
  totalStars,
  unlockedLevel,
} from "./services/storage.js";
import {
  clearBeam,
  highlightMirror,
  mountBoard,
  showBeam,
  updateBoard,
} from "./ui/board.js";
import { renderChambers } from "./ui/chambers.js";
import { confirmDialog, openDialog, setupDialog } from "./ui/dialogs.js";
import { starRow } from "./ui/icons.js";

// --- Elements ---
const $ = (selector) => document.querySelector(selector);

const elements = {
  board: $("#board"),
  chambers: $("[data-chambers]"),
  fire: $("#fire"),
  undo: $("#undo"),
  restart: $("#restart"),
  next: $("#next"),
  replay: $("#replay"),
  result: $("[data-result]"),
  status: $("#status"),
  hint: $("#hint"),
  hintText: $("[data-hint-text]"),
  hintButton: $("#hint-button"),
  sound: $("#sound-button"),
  help: $("#help"),
  confirm: $("#confirm"),
};

// --- State ---
const loaded = loadProgress(levels.length);
let progress = loaded.progress;
let storageWorks = loaded.available;
let levelIndex = progress.current;
let game;
let board;
let hintTier = 0;
/** True while the beam is drawing: the board and controls wait for it. */
let tracing = false;
const sound = createSound(progress.sound);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// --- Saving ---
function save() {
  storageWorks = saveProgress(progress) && storageWorks;
  $("[data-storage-note]").textContent = storageWorks
    ? "Progress is saved in this browser."
    : "Saving is blocked in this browser. You can still play this visit.";
}

// --- Rendering ---
const pad = (value) => String(value).padStart(2, "0");

/** Shows the current game everywhere: board, stats, stars, controls, and the chamber list. */
function render(message) {
  const level = levels[levelIndex];
  updateBoard(board, level, game, { locked: tracing });

  const best = progress.best[levelIndex];
  $("[data-moves]").textContent = pad(game.moves);
  $("[data-target-moves]").textContent = pad(level.targetMoves);
  $("[data-best]").textContent = best === null ? "-" : pad(best);

  const stars = best === null ? 0 : starsFor(best, level.targetMoves);
  const rating = $("[data-stars]");
  rating.replaceChildren(...starRow(stars));
  rating.setAttribute("aria-label", `Best: ${stars} of 3 stars`);

  elements.fire.disabled = game.won || tracing;
  elements.undo.disabled = game.won || tracing || !game.history.length;
  elements.restart.disabled = tracing;
  elements.hintButton.disabled = tracing || game.won;
  elements.hint.hidden = game.won;

  const state = $("[data-board-state]");
  state.dataset.state = tracing ? "tracing" : game.won ? "won" : "";
  state.textContent = tracing
    ? "Tracing"
    : game.won
      ? "Connected"
      : game.beam
        ? "Beam off"
        : "Standby";

  if (message !== undefined) setStatus(message);
  renderList();
}

function setStatus(message, tone = "") {
  elements.status.textContent = message;
  elements.status.className = `status${tone ? ` is-${tone}` : ""}`;
}

function renderList() {
  renderChambers(elements.chambers, {
    levels,
    progress,
    current: levelIndex,
    locked: tracing,
    onSelect: selectLevel,
  });
  const solved = progress.best.filter((score) => score !== null).length;
  $("[data-completion]").textContent = `${solved} / ${levels.length}`;
  $("[data-progress]").style.width = `${(solved / levels.length) * 100}%`;
  $("[data-total-stars]").textContent =
    `${totalStars(progress, levels, starsFor)} / ${levels.length * 3}`;
}

/** The chamber header and its briefing: what is on the board and what to light. */
function renderBriefing(level) {
  const { receivers, mirrors, fixed, splitters } = inventory(level);
  $("[data-chamber-code]").textContent =
    `${level.chapter} · Chamber ${pad(levelIndex + 1)} / ${levels.length}`;
  $("[data-chamber-name]").textContent = level.name;
  $("[data-chamber-lesson]").textContent = CHAPTERS[level.chapter];
  $("[data-objective]").textContent =
    receivers > 1
      ? `Light all ${receivers} receivers at once.`
      : "Light the receiver.";

  const count = (value, word) => `${value} ${word}${value === 1 ? "" : "s"}`;
  const pieces = [
    count(mirrors, "mirror"),
    ...(fixed ? [count(fixed, "fixed mirror")] : []),
    ...(splitters ? [count(splitters, "splitter")] : []),
  ];
  const distractions = countDistractions(level);
  if (distractions) pieces.push(count(distractions, "distraction"));
  $("[data-pieces]").replaceChildren(
    ...pieces.map((text) =>
      Object.assign(document.createElement("li"), { textContent: text }),
    ),
  );
  $("[data-target]").textContent =
    `3 stars: ${count(level.targetMoves, "rotation")} or fewer · 2 stars: up to ${level.targetMoves + 2}`;
}

// --- Chambers ---
/** Opens a chamber, asking first if an unfinished attempt would be lost. */
async function selectLevel(index, { ask = true, focus = true } = {}) {
  if (tracing || index < 0 || index > unlockedLevel(progress)) return;
  if (index === levelIndex && board) return;
  if (ask && game && game.moves > 0 && !game.won) {
    const leave = await confirmDialog(elements.confirm, {
      title: "Switch chambers?",
      text: "This attempt starts over. Your best scores stay saved.",
      confirm: "Switch",
    });
    if (!leave) return;
  }

  levelIndex = index;
  progress = { ...progress, current: index };
  const level = levels[index];
  game = createGame(level);
  board = mountBoard(elements.board, level, rotate);
  $(".optics").style.setProperty("--size", String(level.size));
  renderCoordinates(level.size);
  renderBriefing(level);
  resetHints();
  elements.result.hidden = true;
  render("Trace the path, then rotate only the mirrors you need.");
  save();
  if (focus) {
    const bench = $("#bench");
    if (bench.getBoundingClientRect().top < 0)
      scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
    bench.focus({ preventScroll: true });
  }
}

function renderCoordinates(size) {
  const labels = (make) =>
    Array.from({ length: size }, (_, i) =>
      Object.assign(document.createElement("span"), { textContent: make(i) }),
    );
  $("[data-columns]").replaceChildren(
    ...labels((i) => String.fromCharCode(65 + i)),
  );
  $("[data-rows]").replaceChildren(...labels((i) => String(i + 1)));
}

// --- Playing ---
function rotate(index) {
  if (tracing) return;
  const next = rotateMirror(game, index);
  if (next === game) return;
  game = next;
  clearBeam(board);
  highlightMirror(board, null);
  sound.play("rotate");
  render("Mirror rotated. Fire the laser to test your path.");
}

function fire() {
  if (tracing || game.won) return;
  highlightMirror(board, null);
  sound.play("fire");
  const shot = fireLaser(levels[levelIndex], game);
  const duration = showBeam(board, shot.beam, {
    animate: !reducedMotion.matches,
  });
  if (!duration) {
    finishShot(shot);
    return;
  }
  tracing = true;
  game = { ...shot, won: false };
  render("Tracing the beam…");
  setTimeout(() => finishShot(shot), duration + 150);
}

const MISSES = {
  blocked: "The beam hit a wall. Try another reflection.",
  escaped: "The beam left the chamber. Adjust a mirror and fire again.",
  loop: "The beam is caught in a loop. Change a reflection to break it.",
};

/** Settles a shot once the beam has finished drawing. */
function finishShot(shot) {
  tracing = false;
  game = shot;
  if (!game.won) {
    const { beam } = game;
    const level = levels[levelIndex];
    sound.play(beam.outcome === "partial" ? "partial" : "miss");
    render(
      beam.outcome === "partial"
        ? `${beam.lit.length} of ${level.targets.length} receivers lit. Every receiver must glow at once.`
        : MISSES[beam.outcome],
    );
    setStatus(elements.status.textContent, "miss");
    return;
  }

  const previous = progress.best[levelIndex];
  progress = recordWin(progress, levelIndex, game.moves);
  save();
  sound.play("win");
  render();
  showResult(previous);
}

/** The result card over the board: stars, rotations, and the next step. */
function showResult(previousBest) {
  const level = levels[levelIndex];
  const stars = starsFor(game.moves, level.targetMoves);
  const last = levelIndex === levels.length - 1;
  const allSolved = progress.best.every((score) => score !== null);
  const improved = previousBest !== null && game.moves < previousBest;

  $("[data-result-eyebrow]").textContent =
    last && allSolved ? "Lab complete" : "Connection made";
  $("[data-result-title]").textContent =
    last && allSolved
      ? `All ${levels.length} chambers solved`
      : `${level.name} solved`;
  $("[data-result-stars]").replaceChildren(...starRow(stars));
  const summary = $("[data-result-summary]");
  summary.textContent = `${game.moves} ${game.moves === 1 ? "rotation" : "rotations"} · target ${level.targetMoves}`;
  if (last && allSolved) {
    summary.append(" · ");
    const total = document.createElement("strong");
    total.textContent = `${totalStars(progress, levels, starsFor)} of ${levels.length * 3} stars`;
    summary.append(total);
  } else if (improved) {
    summary.append(" · ");
    summary.append(
      Object.assign(document.createElement("strong"), {
        textContent: "New best",
      }),
    );
  }
  $("[data-next-label]").textContent = last
    ? "Back to chamber 1"
    : "Next chamber";

  setStatus(
    `Connected with ${stars} of 3 stars in ${game.moves} ${game.moves === 1 ? "rotation" : "rotations"}.${last ? "" : " The next chamber is open."}`,
    "success",
  );
  elements.result.hidden = false;
  // On a short screen the card sits below the fold, so bring it into view
  elements.result.scrollIntoView({
    block: "nearest",
    behavior: reducedMotion.matches ? "auto" : "smooth",
  });
  elements.next.focus({ preventScroll: true });
}

function undo() {
  if (tracing) return;
  const next = undoMove(game);
  if (next === game) return;
  game = next;
  clearBeam(board);
  highlightMirror(board, null);
  sound.play("rotate");
  render("Last rotation undone, and the rotation given back.");
}

async function restart() {
  if (tracing) return;
  if (game.moves > 0 && !game.won) {
    const ok = await confirmDialog(elements.confirm, {
      title: "Restart this chamber?",
      text: "Your mirrors go back to the start. Your best score stays saved.",
      confirm: "Restart",
    });
    if (!ok) return;
  }
  game = createGame(levels[levelIndex]);
  clearBeam(board);
  resetHints();
  elements.result.hidden = true;
  render("Fresh start. Your best score stays saved.");
  board.mirrors
    .find((cell) => cell.tagName === "BUTTON")
    ?.focus({ preventScroll: true });
}

function next() {
  if (!game.won) return;
  selectLevel(levelIndex === levels.length - 1 ? 0 : levelIndex + 1, {
    ask: false,
  });
}

// --- Hints ---
function resetHints() {
  hintTier = 0;
  elements.hint.open = false;
  elements.hintText.textContent =
    "Three hints, from a gentle clue to the exact mirror. Hints never cost stars.";
  elements.hintButton.textContent = "Show hint 1 of 3";
}

function showHint() {
  if (tracing || game.won) return;
  elements.hint.open = true;
  hintTier = Math.min(3, hintTier + 1);
  const hint = nextHint(levels[levelIndex], game, hintTier);
  elements.hintText.textContent = hint.text;
  highlightMirror(board, hint.index);
  elements.hintButton.textContent =
    hintTier < 3 ? `Show hint ${hintTier + 1} of 3` : "Show the next step";
}

// --- Sound ---
function renderSound() {
  elements.sound.setAttribute("aria-pressed", String(progress.sound));
  elements.sound
    .querySelector("use")
    .setAttribute(
      "href",
      `./assets/icons/icons.svg#${progress.sound ? "sound-on" : "sound-off"}`,
    );
}

// --- Events ---
elements.fire.addEventListener("click", fire);
elements.undo.addEventListener("click", undo);
elements.restart.addEventListener("click", restart);
elements.next.addEventListener("click", next);
elements.replay.addEventListener("click", () => {
  elements.result.hidden = true;
  game = createGame(levels[levelIndex]);
  clearBeam(board);
  resetHints();
  render("Replay to beat your best.");
  board.mirrors
    .find((cell) => cell.tagName === "BUTTON")
    ?.focus({ preventScroll: true });
});
elements.hintButton.addEventListener("click", showHint);
elements.sound.addEventListener("click", () => {
  progress = { ...progress, sound: !progress.sound };
  sound.setEnabled(progress.sound);
  sound.play("rotate");
  renderSound();
  save();
});
setupDialog(elements.help);
$("#help-button").addEventListener("click", () => openDialog(elements.help));

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (document.querySelector("dialog[open]")) return;
  if (event.target.closest?.("input, textarea, select, [contenteditable]"))
    return;
  const action = { f: fire, u: undo, r: restart, h: showHint, n: next }[
    event.key.toLowerCase()
  ];
  if (!action) return;
  event.preventDefault();
  action();
});

// --- Start ---
$("[data-year]").textContent = String(new Date().getFullYear());
renderSound();
selectLevel(levelIndex, { ask: false, focus: false });
