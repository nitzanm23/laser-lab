<a id="top"></a>

<div align="center">

  <img src="./assets/logos/mark.svg" alt="Laser Lab logo" width="140" />

  <h1>🔦 Laser Lab</h1>

  <h3>A laser and mirror puzzle with beam splitters and twenty chambers, built with vanilla JavaScript.</h3>

  <p>
    <a href="https://nitzanm23.github.io/laser-lab/">
      <img src="https://img.shields.io/badge/🎮_Play_Now-Live_Demo-4CAF50?style=for-the-badge" alt="Play the live demo" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Tests-node%3Atest-339933?logo=nodedotjs&logoColor=white" alt="Tested with node:test" />
    <a href="https://github.com/nitzanm23/laser-lab/actions/workflows/ci.yml">
      <img src="https://github.com/nitzanm23/laser-lab/actions/workflows/ci.yml/badge.svg" alt="CI status" />
    </a>
  </p>

</div>

<p align="center">
  <img src="./docs/demo.gif" alt="Laser Lab demo on desktop: a first shot that misses, three mirrors rotated, the beam splitting to light both receivers, and the next chamber opening" width="640" />
</p>

---

## 🎯 Overview

**Laser Lab** is a logic puzzle about light. Each chamber has a laser emitter, one or more receivers, walls, and mirrors. Rotate the mirrors, fire the laser, and light every receiver with as few rotations as you can.

It has no framework and no build step. The rules live in a pure JavaScript engine with no DOM, and a small solver finds the best answer for any board. The tests use that solver to prove that every one of the twenty chambers can be solved in exactly its target number of moves, and the game uses it to point at the next mirror when you ask for the last hint.

> **Scope:** A single-player puzzle that runs entirely in the browser. There are no accounts; your stars and the chamber you were on are saved on your own device.

---

## 🎲 How to Play

1. The laser leaves the emitter in the direction it points. Mirrors turn the beam 90 degrees and walls stop it.
2. Click or tap a **silver mirror** to rotate it between `/` and `\`. **Gold mirrors** are fixed.
3. **Fire** the laser to test your path. A missed shot costs nothing; adjust and fire again.
4. **Beam splitters** let the light pass straight through and reflect a copy, so one laser can light two receivers. Every receiver must be lit at the same time.
5. Solve with the target number of rotations for three stars, up to two more for two stars, or any number for one. Undo gives a rotation back.

---

## ✨ Features

- **Twenty chambers in four chapters:** Foundations, Reflections, Interference (fixed mirrors and crossing beams), and Spectrum (beam splitters and two receivers).
- **An animated beam:** The light draws itself cell by cell, flashes where it turns, splits at the same moment it reaches a splitter, and stops with a red flash at a wall or the edge.
- **Three-step hints:** A clue for the chamber, a general strategy, and then the exact mirror to rotate next, outlined on the board. The last hint is worked out from your current board, so it still helps after a wrong turn. Hints never cost stars.
- **A clear briefing:** Each chamber lists its mirrors, fixed mirrors, splitters, and how many mirrors are distractions, so you know what you are up against.
- **Stars and progress:** Best scores per chamber, a total out of 60, and chambers that open in order. A solved chamber can be replayed to beat your best.
- **Full keyboard play:** Arrow keys move between mirrors, Enter or Space rotates, and single keys fire (F), undo (U), restart (R), show a hint (H), and open the next chamber (N).
- **Synthesized sound:** Short tones for rotating, firing, a miss, a partial hit, and a win, made with the Web Audio API. Sound starts off and remembers your choice.
- **Works on any screen:** Three columns on desktop, and on a phone the chambers become a scrolling strip above the board, with the result card placed right under it.

---

## 🧠 Technical Highlights

- **One engine for every beam:** `traceBeams` follows the light with a queue. A splitter adds a second beam to the queue, and every cell and direction is visited at most once, so beams that circle back end as a loop instead of running forever. The result is a list of paths with how each one ended: hit, blocked, escaped, or loop.
- **Chambers written as text maps:** Each chamber is an 8 × 8 grid of characters (`>` emitter, `O` receiver, `#` wall, `/` `\` mirrors, `F` `B` fixed mirrors, `Z` `S` splitters), checked by a parser with clear errors. Twenty chambers take about 370 lines instead of more than 1,100 lines of coordinates.
- **Puzzles that are proven, not hoped:** An exact solver tries every orientation of the movable mirrors. The tests use it to check that every chamber starts unsolved, needs exactly its target number of rotations, and, for the splitter chambers, has only one best answer.
- **Hints from the same solver:** The third hint finds the closest solved board to the player's current one and names the first mirror that differs (for example "D5").
- **Beam timing from the paths:** The board view schedules each path from the moment its parent beam reaches the splitter, and lights each receiver when its own beam arrives. With reduced motion turned on, the whole beam appears at once.
- **Saved data that is checked:** Progress is stored under a versioned key (`laser-lab:progress:v1`) and validated on load. Edited or corrupt data, such as a solved chamber after an unsolved one, starts fresh instead of breaking the game, and a blocked storage is reported on the page.
- **Accessible by design:** Mirrors are real buttons labeled with their coordinate, type, and angle ("Mirror at D5, slash. Press to rotate"), the status line is a live region, and both dialogs are native `<dialog>` elements that return focus when they close. The browser's own `confirm` box is replaced by a styled dialog.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    main["main.js<br/>actions, keyboard, state"] --> engine["game/engine.js<br/>rules and beams"]
    main --> solver["game/solver.js<br/>best answer and hints"]
    main --> levels["data/levels.js<br/>twenty text maps"]
    main --> ui["ui/<br/>board, chambers, dialogs"]
    main --> services["services/<br/>storage and sound"]
    levels --> parser["game/level-map.js<br/>map parser"]
    solver --> engine
```

| Module                | Responsibility                                                           | Touches the DOM |
| --------------------- | ------------------------------------------------------------------------ | :-------------: |
| `game/engine.js`      | Reflections, beam tracing with splitters, rotations, undo, firing, stars |       No        |
| `game/solver.js`      | Fewest-rotation solutions, the three hints, coordinates, distractions    |       No        |
| `game/level-map.js`   | Turns a text map into a chamber, with clear errors for invalid maps      |       No        |
| `data/levels.js`      | The four chapters and twenty chambers                                    |       No        |
| `services/storage.js` | Loading, validating, and saving progress, unlock order, and total stars  |       No        |
| `services/sound.js`   | Synthesized sound effects, created only when first needed                |       No        |
| `ui/board.js`         | Drawing the board, keeping mirrors in sync, the animated beam            |       Yes       |
| `ui/chambers.js`      | The chapter list with stars and locks                                    |       Yes       |
| `ui/dialogs.js`       | The guide and the confirm dialog                                         |       Yes       |
| `main.js`             | Connects the player's actions to the rules, the view, sound, and storage |       Yes       |

---

## 🧪 Testing

The project has **57 tests** written with Node's built-in test runner, so there is nothing to install:

```bash
npm test
```

| File                    | What it checks                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `tests/engine.test.js`  | Reflections, walls, edges, loops, splitters, several receivers, rotations, undo, firing, and stars               |
| `tests/levels.test.js`  | Every chamber starts unsolved and solves in exactly its target, unique best answers, map errors, the legend      |
| `tests/solver.test.js`  | Hints that lead to a win from any board, recovery after wrong moves, coordinates, distractions                   |
| `tests/storage.test.js` | Saving and loading, unlock order, best scores, total stars, edited and corrupt data, blocked storage             |
| `tests/site.test.js`    | Ids, ARIA references, every icon and file the page uses, the manifest, the sitemap, social preview, README links |

The browser side was checked in Chrome from 360px to 1440px, including keyboard play, reduced motion, and Lighthouse.

---

## 🧰 Tech Stack

- **HTML5 & CSS3:** custom properties, Grid, `:has()`, native `<dialog>`, SVG for the beam
- **Vanilla JavaScript (ES modules):** no framework, no bundler
- **Web Audio API:** synthesized sound effects, no audio files
- **Node.js 22 `node:test`:** unit and site tests, no dependencies
- **Sora & JetBrains Mono:** self-hosted fonts in `vendor/fonts/`
- **Lucide:** 13 icons in one SVG sprite (`assets/icons/icons.svg`)
- **GitHub Actions:** tests, HTML validation, Lighthouse CI, and GitHub Pages deployment

---

## 📁 Project Structure

```text
laser-lab/
├── index.html
├── manifest.webmanifest  # home screen name, colors, and icons (install as an app)
├── sitemap.xml           # page list for search engines, linked from the root robots.txt
├── package.json          # "npm test" script and Node version; no dependencies
├── assets/
│   ├── icons/            # favicon, home screen icons, icon sprite
│   ├── images/           # social preview image
│   └── logos/
├── styles/
│   ├── tokens.css        # colors, fonts, and shapes
│   ├── base.css          # reset, buttons, focus ring, reduced motion
│   ├── layout.css        # header, columns, chamber list, footer
│   ├── board.css         # the board, its pieces, the beam, the result card
│   ├── console.css       # briefing, stats, controls, hints
│   └── dialogs.css       # guide and confirm dialogs
├── scripts/
│   ├── main.js           # connects actions, rules, view, and storage
│   ├── data/
│   │   └── levels.js     # chapters and chambers as text maps
│   ├── game/
│   │   ├── engine.js     # rules and beam tracing (pure functions)
│   │   ├── level-map.js  # text map parser
│   │   └── solver.js     # best answers, hints, distractions
│   ├── services/
│   │   ├── storage.js    # saved progress
│   │   └── sound.js      # sound effects
│   └── ui/
│       ├── board.js      # board view and beam animation
│       ├── chambers.js   # chapter list
│       ├── dialogs.js    # guide and confirm dialogs
│       └── icons.js      # icons from the sprite
├── tests/                # node:test suites
├── vendor/               # self-hosted fonts and their licenses
├── docs/                 # README screenshots, demo GIF, signatures
└── .github/              # CI workflow, Dependabot, html-validate and Lighthouse settings
```

---

## 🚀 Getting Started

### Play locally

The game uses ES modules, which browsers do not load from `file://`. Start any static server in the project folder:

```bash
npx http-server -c-1
```

Then open the address it prints (usually `http://localhost:8080`).

### Run the tests

Requires Node.js 22 or newer:

```bash
npm test
```

### CI & deployment

Every push and pull request runs [`ci.yml`](.github/workflows/ci.yml): the test suite, `html-validate`, and Lighthouse CI, which fails the run if Accessibility, Best Practices, or SEO drop below 95. Pushes to `main` that pass are deployed to GitHub Pages, publishing only the files the browser needs (no tests or docs). Dependabot opens one grouped update a month for the workflow's actions.

---

## 📸 Screenshots

<table>
  <tr>
    <td width="64%" valign="top"><img src="./docs/screenshots/desktop.png" alt="The final chamber solved on desktop: one beam split into two lit receivers, with the lab complete card" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile.png" alt="A missed shot on a phone, with the mirror suggested by the third hint outlined" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile-result.png" alt="A solved splitter chamber on a phone with three stars" width="100%" /></td>
  </tr>
</table>

<details>
  <summary>Chamber start, field guide, and hints (desktop, mobile)</summary>
  <br />
  <img src="./docs/screenshots/desktop-start.jpg" alt="A new splitter chamber on desktop with the chamber list and briefing" width="49%" />
  <img src="./docs/screenshots/desktop-guide.jpg" alt="The field guide dialog with the rules and keyboard shortcuts" width="49%" />
  <img src="./docs/screenshots/mobile-start.png" alt="A new chamber on a phone, with the chambers as a scrolling strip" width="24%" />
  <img src="./docs/screenshots/mobile-hint.png" alt="The third hint on a phone naming the splitter to rotate" width="24%" />
</details>

---

## 🔭 Possible Improvements

- A chamber editor: since chambers are text maps, players could draw one, test it with the solver, and share it as a link.
- Colored lasers and filters, where a receiver only accepts light of its own color.
- A service worker so the installed app also works offline.

---

## 🙏 Credits & License

- **Fonts:** Sora and JetBrains Mono, both under the SIL Open Font License 1.1. License files are in `vendor/fonts/`.
- **Icons:** [Lucide](https://lucide.dev), under the ISC License.
- **Artwork and sound:** The logo is my own design, and the sound effects are synthesized in code.
- **License:** My own code is released under the [MIT License](LICENSE). Third-party assets above keep their own terms.

---

## 👤 About Me

<div align="center">

  <h3>NM Dev · Nitzan Mizrachi</h3>

  <p>
    <a href="https://nm-dev.com">
      <img src="https://img.shields.io/badge/Portfolio-Visit-FF5722?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Visit my portfolio" />
    </a>
    <a href="https://www.linkedin.com/in/nitzan-mizrachi/">
      <img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="Connect on LinkedIn" />
    </a>
    <a href="mailto:nitzanm23@gmail.com">
      <img src="https://img.shields.io/badge/Email-Contact-D14836?style=for-the-badge&logo=gmail&logoColor=white" alt="Contact by email" />
    </a>
    <a href="https://github.com/nitzanm23">
      <img src="https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github&logoColor=white" alt="View my GitHub profile" />
    </a>
  </p>

  <table align="center">
    <tr>
      <td align="center">
        <img src="./docs/branding/ascii-signature.png" alt="NM Dev ASCII signature" width="250" />
      </td>
      <td align="center">
        <img src="./docs/branding/handwritten-signature.png" alt="Nitzan Mizrachi handwritten signature" width="250" />
      </td>
    </tr>
  </table>

  <p><a href="#top">⬆ Back to top</a></p>

</div>
