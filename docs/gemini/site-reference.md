# MadeByZack site reference (for Gemini)

Read this before changing anything. Project history and Zack's decisions (newest notes per area) are in `docs/handoff.md` inside `01-guide.txt`. When the two disagree, the code in the bundles wins, then the newest dated note.

## 1. What the site is

- madebyzack.co.uk: free OCR GCSE J277 (KS4) computer science revision plus KS3 (Years 7 to 9), coding lessons, typing, and live classroom quiz games.
- Used on a classroom projector by Zack, by pupils at school desks (keyboard keys 1 to 4 answer in games) and on phones at home.
- Many pupils have SEN. Everything must be calm, visual, chunked and readable.
- Top menu (one `NAV` list in `build.py`): Study, Exam, Play, Code, plus a gold Teach button for signed-in teachers. No drop-downs. The logo goes home.

## 2. Tech stack (keep it this simple)

- **Static site** built by `build.py` (Python 3, standard library only, no pip packages). Run `python3 build.py`; output goes to `_site/` (never edit `_site/`).
- **No frameworks**, no npm, no bundler. Front end is plain HTML, CSS and vanilla JavaScript in `assets/` (ES5-style `var` + functions, wrapped in IIFEs, works in Edge/Chrome on school PCs).
- Pushing to `main` builds and publishes with GitHub Actions (`.github/workflows/deploy.yml`) to GitHub Pages.
- **Backend**: one AWS Lambda (Node 22, ES modules `.mjs`, no dependencies) in `backend/api/`, DynamoDB tables `madebyzack-users` and `madebyzack-games`. Deployed by `.github/workflows/deploy-api.yml`, which first runs all `backend/api/test-*.mjs` tests: if you change backend logic, update or add a test.
- Sign-in: anonymous Google sign-in only (no names/emails stored). Teachers are recognised by a GitHub variable list, never by code.
- Analytics: Cloudflare Web Analytics (cookie-free).

## 3. Where things live

| Area | Files |
|---|---|
| Page building, menus, page shell | `build.py` (`page()` makes every page; `NAV`; `SOLO_GAMES`; one `build_xxx()` per section, called at the bottom) |
| Icons | `icons.py` (line icons, 24 px grid, 2 px round strokes). In content use `<icon name="x">`; in build.py `svg("x")` |
| Site look | `assets/site.css` (very big; colours are CSS variables keyed off `html[data-mode]`; settings add `data-*` on `<html>`) |
| Site behaviour + interactives | `assets/site.js` (search, settings gear, step meter, code colours, all `data-...` interactives) |
| GCSE course list | `content/gcse.json` (topics 1.1 to 2.5, sub topics, concepts with `needs` prerequisites) |
| GCSE pages | `content/subtopics/<code>.html` (one page per sub topic, e.g. 1.3.1) + `content/concepts/<topic>.json` key points/key words + `content/questions.json` exam questions |
| KS3 | `content/ks3.json`, `content/ks3/*.json` (skill cards), `ks3_art.py`, `ks3_screens.py`, `assets/ks3.js` |
| Code lessons + editor | `content/learn.json`, `assets/learn.js`, `assets/code.js`, `assets/code.css` |
| Teacher lessons | `content/lessons/*.html`, `assets/lesson.js`, `assets/slides.js` |
| Full lessons (ready to teach, with PowerPoints) | `content/lessons/full/<sub>-<n>.json` (one file per lesson, format in `lesson-format.md`), built by `full_lessons.py`, page script `assets/fullesson.js` |
| Exam builder | `assets/revise.js` (+ `build_revise()` in build.py), `exam-bank/` |
| Games, front end | `assets/game.js` (lobby, host, shared screens, `GAMES` list), `assets/game.css`, `assets/fx.js` (shared animations), `assets/gamecards.js` (animated picker tiles), one file per game (`fort.js`, `paint.js`, `climb.js`, `fish.js`, `tycoon.js`, `draw.js`, `pinpoint.js`, `bounty.js`, `race.js`), characters `assets/avatar.js` |
| Games, server | `backend/api/games.mjs` (routes `/game/*`, modes), one `.mjs` per game, `crew.mjs` characters, `names.mjs` names + rude-word check, `podium.mjs` |
| Game questions | `content/games/bank-1.json`, `bank-2.json` (GCSE papers 1 and 2), `bank-ks3.json`: keyed by sub topic code, each question `[question, RIGHT answer, wrong, wrong, wrong, short reason]` (right answer first; the game shuffles). Wrong answers must be believable and about the same length as the right one |
| Typing (Type Trek) | `assets/type*.js`, `assets/type.css`, `content/typing/` |

## 4. Content formats

**Exam question** (`content/questions.json`, keyed by sub topic code, a list):
```json
{"marks": 2, "q": "Question HTML", "ms": ["mark point 1", "mark point 2"], "guide": "How to award marks", "hint": "A nudge, not the answer", "accept": "optional", "reject": "optional"}
```
OCR command words matter (state, describe, explain, compare, discuss...). Mark schemes are one point per mark.

**Concept** (`content/concepts/<topic>.json`, key `"topic/slug"`): `p` key points (HTML list), `k` key words `[[term, definition]]`, `q` questions, optional `x` extra HTML, `vp` visual key points.

**Sub topic page** (`content/subtopics/<code>.html`): a `.spec` box ("You need to know" / "You don't need to know"), then `<section class="ov" data-icon="iconname"><h2>Title</h2> ...</section>` chunks. Use existing interactives instead of text: `data-stepper`, `data-explore`, `data-sort`, `.reveal` cards, `data-flow`, `data-trace` (runnable Python stepper from `<pre class="code-ex">`), `data-logic`, `data-algo`, `data-bug` and others in `assets/site.js` (search the bundle for `data-`). "Try it" block: `<p class="tryit">Try it</p><p class="lead">...</p><div data-...>`. Copy the markup pattern from an existing page such as `1.3.1.html`.

## 5. Games: the family rules

- Every game reuses the shared pieces in `game.js`: code join, lobby with character grid (80 characters, add new ones at the END only), "Pupils' names" switch, setup sections from `pickOpt()`, Full screen + Exit buttons (`placeCtrl()`), 3-2-1-GO countdown, question timer, podium at the end (`fx.js`), `fit()` so it never scrolls.
- Game CSS classes start with `g-` (or the game's own prefix) so they don't clash with `site.css`.
- New game checklist: a `GAMES` line in `game.js` (same format as the others), a scene + 3 "How it plays" steps in `gamecards.js`, a front-end file, a server `.mjs` with its mode added in `games.mjs`, a score key in `podium.mjs`, a `test-<game>.mjs`, and an entry in `deploy-api.yml` tests. Big job: plan it in steps with Zack first.
- Look: each game may have its own theme, but buttons, fonts, lobby and end screens stay shared. Not "Miniclip", no copying Kahoot/Blooket/Gimkit names, art or characters.
- Animations: lively but off when reduced motion is on (`prefers-reduced-motion` and the site's reduce-motion setting).

## 6. Design rules (from Zack, all still in force)

- SEN friendly: calm colours, big clear buttons, short sentences, one idea per chunk, rounded outline cards.
- Visual and interactive, never walls of text ("kids will drop off").
- No → or other arrow characters (build.py swaps them, but don't rely on it). No emoji as icons.
- No scroll bars in pop-ups, panels or games. Fit the space.
- Light/dark, 5 text sizes, tints, easy-read font, higher contrast and reduce motion must all keep working. Use the CSS variables, not fixed colours.
- Teacher-only things are gold and hidden unless `html.is-teacher`.
- OPEN PREVIEW (currently OFF since 2026-12-11 evening; was on briefly): content/auth.json `"teach_open_preview": true` makes every visitor a pretend teacher and admin (`html.is-teacher is-owner is-preview`, `window.mbzPreview`), so the Teach page, lessons, exam Present, /my-day/, /reports/, /coins/, Rapid Recall, the Admin box on /account/ and hosting games can all be seen and tested without signing in. Those pages show sample data and save nothing; a gold Preview note says so. Real data still needs a teacher sign-in (the server checks). Set it to false to lock teacher pages again.
- "MadeByZack.co.uk" written like that on game screens.
- Sign-in is never required, except login-only games (marked "Login needed"). Guests get a guest avatar.
- Student profile changes are off for now. Don't push pupils to sign in.
- Zack wants ideas for big features (e.g. exam builder) shown to him before building.
- UK English, plain words, sentence case headings.
- Public repo: no secrets, keys, emails, account IDs or personal data in any file.

## 7. Before you answer, check

- Did you copy every FIND block exactly from the bundle?
- Will `python3 build.py` still run (no Python syntax errors, every new file referenced in build.py exists)?
- Did you avoid new dependencies, frameworks and CDNs?
- Does it work at phone width and on a projector, in light and dark?
- Did you keep the change small and explain it plainly at the top?
