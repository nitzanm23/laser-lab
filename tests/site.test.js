/**
 * Laser Lab: site tests.
 *
 * Static checks on the page and its files: every id the scripts look for exists, ARIA
 * references point at real elements, every icon, file, and stylesheet the page uses is present,
 * the manifest and sitemap are valid, and the README's local links work.
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const html = read("index.html");
const scripts = [
  "main.js",
  "ui/board.js",
  "ui/chambers.js",
  "ui/dialogs.js",
  "ui/icons.js",
]
  .map((file) => read(`scripts/${file}`))
  .join("\n");

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);

test("ids are unique", () => {
  assert.equal(new Set(ids).size, ids.length);
});

test("every id and data hook the scripts query exists in the page", () => {
  for (const [, id] of scripts.matchAll(/\$\("#([\w-]+)/g))
    assert.ok(ids.includes(id), `#${id}`);
  for (const [, hook] of scripts.matchAll(/\$\("\[(data-[\w-]+)\]/g))
    assert.ok(html.includes(hook), `[${hook}]`);
});

test("ARIA references point at real elements", () => {
  for (const [, attribute, value] of html.matchAll(
    /\s(aria-labelledby|aria-describedby|aria-controls|href)="#?([^"]*)"/g,
  )) {
    if (attribute === "href" && !html.includes(`href="#${value}"`)) continue;
    for (const id of value.split(" "))
      assert.ok(ids.includes(id), `${attribute}="${id}"`);
  }
});

test("every icon used exists in the sprite", () => {
  const sprite = read("assets/icons/icons.svg");
  const symbols = new Set(
    [...sprite.matchAll(/<symbol id="([\w-]+)"/g)].map((m) => m[1]),
  );
  const used = [
    ...[...html.matchAll(/icons\.svg#([\w-]+)/g)].map((m) => m[1]),
    ...[...scripts.matchAll(/icon\("([\w-]+)"/g)].map((m) => m[1]),
    "star",
    "sound-on",
    "sound-off",
  ];
  for (const name of used) assert.ok(symbols.has(name), name);
});

test("every local file the page links to exists", () => {
  const links = [...html.matchAll(/(?:href|src)="\.\/([^"#]+)/g)].map(
    (m) => m[1],
  );
  assert.ok(links.length > 10);
  for (const path of links) assert.ok(existsSync(new URL(path, root)), path);

  const fonts = read("vendor/fonts/fonts.css");
  for (const [, file] of fonts.matchAll(/url\("?\.\/([^")]+)/g))
    assert.ok(existsSync(new URL(`vendor/fonts/${file}`, root)), file);
});

test("the manifest is valid and its icons exist", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.name, "Laser Lab");
  assert.equal(
    manifest.theme_color,
    html.match(/name="theme-color" content="([^"]+)"/)[1],
  );
  for (const icon of manifest.icons)
    assert.ok(
      existsSync(new URL(icon.src, new URL("manifest.webmanifest", root))),
      icon.src,
    );
  assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
});

test("the social preview points at the published site", () => {
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
  assert.equal(canonical, "https://nitzanm23.github.io/laser-lab/");
  const image = html.match(/property="og:image"\s+content="([^"]+)"/)[1];
  assert.ok(image.startsWith(canonical));
  assert.ok(existsSync(new URL(image.slice(canonical.length), root)));
});

test("the sitemap lists the published page", () => {
  const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
  const sitemap = read("sitemap.xml");
  assert.match(
    sitemap,
    /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/,
  );
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]),
    [canonical],
  );
});

test("the page never uses the browser's own alert or confirm boxes", () => {
  for (const file of readdirSync(new URL("scripts/", root), {
    recursive: true,
  })) {
    if (!String(file).endsWith(".js")) continue;
    assert.doesNotMatch(
      read(`scripts/${file}`),
      /\b(alert|confirm|prompt)\(/,
      String(file),
    );
  }
});

test("the README's local links and images exist", () => {
  const readme = read("README.md");
  const links = [
    ...readme.matchAll(
      /(?:\]\(|src=")\.?\/?((?:docs|assets|\.github|LICENSE)[^)"#\s]*)/g,
    ),
  ];
  assert.ok(links.length > 5);
  for (const [, path] of links)
    assert.ok(existsSync(new URL(path, root)), path);
});
