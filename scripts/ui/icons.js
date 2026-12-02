/**
 * Laser Lab: icons.
 *
 * Creates an icon from the shared sprite (assets/icons/icons.svg) for elements built in
 * JavaScript, matching the <use> icons written in index.html.
 */

const SVG = "http://www.w3.org/2000/svg";

/**
 * An icon element, hidden from screen readers.
 * @param {string} name the symbol id in the sprite, such as "star"
 * @param {string} [className]
 * @returns {SVGSVGElement}
 */
export function icon(name, className = "") {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  if (className) svg.setAttribute("class", className);
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `./assets/icons/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

/** Three stars, the first `count` filled. */
export function starRow(count) {
  return [0, 1, 2].map((index) =>
    icon("star", index < count ? "" : "is-empty"),
  );
}
