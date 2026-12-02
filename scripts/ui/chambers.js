/**
 * Laser Lab: chamber list.
 *
 * The four chapters and their twenty chambers as tiles: the number, the best stars, or a lock.
 * Chambers open in order; a solved chamber can always be replayed.
 */

import { starsFor } from "../game/engine.js";
import { CHAPTERS } from "../data/levels.js";
import { unlockedLevel } from "../services/storage.js";
import { icon, starRow } from "./icons.js";

/**
 * Draws the chamber list.
 * @param {HTMLElement} container
 * @param {{ levels: import("../game/level-map.js").Level[], progress: import("../services/storage.js").Progress, current: number, locked: boolean, onSelect: (index: number) => void }} options
 */
export function renderChambers(
  container,
  { levels, progress, current, locked, onSelect },
) {
  const unlocked = unlockedLevel(progress);
  const chapters = Object.keys(CHAPTERS).map((name, chapter) => {
    const section = document.createElement("section");
    section.className = "chapter";
    const indexes = levels.flatMap((level, index) =>
      level.chapter === name ? [index] : [],
    );
    const solved = indexes.filter(
      (index) => progress.best[index] !== null,
    ).length;

    const title = document.createElement("h3");
    title.className = "chapter__title";
    const label = document.createElement("span");
    label.textContent = `${solved}/${indexes.length}`;
    title.append(`${chapter + 1}. ${name}`, label);

    const tiles = document.createElement("div");
    tiles.className = "chapter__tiles";
    for (const index of indexes) tiles.append(tile(levels[index], index));
    section.append(title, tiles);
    return section;
  });
  container.replaceChildren(...chapters);

  /** One chamber tile with its number and stars, or a lock. */
  function tile(level, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "tile";
    const best = progress.best[index];
    const isLocked = index > unlocked;
    button.disabled = isLocked || locked;
    if (index === current) button.setAttribute("aria-current", "step");

    const number = document.createElement("span");
    const code = String(index + 1).padStart(2, "0");
    number.textContent = code;
    button.append(number);
    let state = "";
    if (best !== null) {
      const stars = starsFor(best, level.targetMoves);
      const row = document.createElement("span");
      row.className = "tile__stars";
      row.append(...starRow(stars));
      button.append(row);
      state = `, ${stars} of 3 stars`;
    } else if (isLocked) {
      button.append(icon("lock"));
      state = ", locked";
    }
    button.setAttribute("aria-label", `Chamber ${code}: ${level.name}${state}`);
    button.addEventListener("click", () => onSelect(index));
    return button;
  }
}
