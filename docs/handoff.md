# MadeByZack: project handoff notes

Everything Claude has learnt so far while building madebyzack.co.uk, combined from the project memory on 3 December 2026. Dates are when each note was written; some details may have moved on since, so check the code before relying on file names or PR numbers. Technical detail: README.md, backend/README.md, exam-bank/README.md.

Note: paths under `/mnt/project-files/` belonged to an older Claude project and are not available in new sessions; use the repo copies (e.g. `exam-bank/`).

## Summary (main index)

- STANDING RULE (2026-11-30): Zack said "changes should be pushed unless i explicitly say". Threads merge PRs and put changes live themselves, without asking, unless he says not to.
- THREADS (2026-12-01): to save credits, start small focused threads per area (e.g. topic pages content, site navigation/layout, exam questions review, characters, quiz games) rather than one big thread.
- 2026-12-07: "Snowball Fight" idea built as **Fort Fight** (mode "fort", backend/api/fort.mjs, assets/fort.js). See Live quiz games.
- Zack is non-technical; explain plainly. Has GitHub (free) and pays for AWS.
- Site: madebyzack.co.uk, built from this repo, deployed via GitHub Actions to GitHub Pages. On game screens, write it as "MadeByZack.co.uk".
- Requirements: must fit what he teaches but stay adjustable (curriculum, scheme of work or school may change). Teach from it on a projector; students revise from it. Gimkit-style games.
- Structure (2026-11-29): KS4 J277 only for now (KS3 parked for pages). ONE list in OCR spec order with plain-English names + icons. ONE page per sub topic (small pages folded in as sections), with "On this page" nav, prerequisites as clickable buttons, exam questions with mark schemes. Teaching playlists planned for later.
- Content depth: must go to exam depth, not just top-level spec (e.g. virus vs worm vs trojan).
- Style: visual and interactive, not text in boxes ("kids will drop off"). One consistent line-icon style. Hates the → arrow character. SEN friendly, calm, not slide/PowerPoint-like. Settings gear: 5 text sizes, light/dark, tints, easy-read font etc. Top nav: Home, Study, Revise, Play, Code Bot. Revise = exam builder ("Build it for me" / "Choose the questions"; Save not built yet). No nickname top right (Brittcoins + avatar there instead).
- Logins: anonymous Google sign-in ONLY, live. Teachers = emails in TEACHER_EMAILS GitHub variable; students anonymous.
- RULE (2026-12-01): sign-in not required by default. Guests choose a username and get a guest avatar. Exception: some games need login (e.g. Cloud Climb); the host game picker shows which.
- Characters (2026-11-30, PR 61): pixel art, big heads, limited matched colours; XP, 35 comp-sci badges, teacher gifts.
- Question bank: Zack generates extra questions in ChatGPT/Claude using exam-bank/question-writer-instructions.md plus existing-<subtopic>.json files; uploads batch JSON, which gets checked and added. Done: 1.1.1 batch1 (28), 2.4.1 batch1 (28). Real OCR papers: link, don't copy (copyright).
- Analytics (2026-12-03): Cloudflare Web Analytics, cookie-free, no banner.
- Live quiz games: Bug Hunt (own-pace "bounty" has Freeze attack), Pixel Pictures (kids' favourite), Server Tycoon, Cloud Climb, Data Fishing; teacher-led or own-pace; each mode has its own look.
- 2026-12-06: character picks broke live (stuck locked characters, "not in this game" right after joining) because DynamoDB getPlayer was an eventually consistent read: just after a write it could return the old copy. getPlayer is now ConsistentRead (also stops lost coin updates in the shop games), and /game/pick lets go of old characters using the claims, not p.crew. test-games.mjs fakes stale reads to check this. Local tests use memoryGames, which is never stale, so live-only bugs like this need a stale fake.
- 2026-12-06: hosts NOT signed in (ANYONE_HOSTS) got no topic picker, no auto start and no keyboard keys: the host code started with an early `return`, so every `var x = ...` and handler below it never ran. Startup is now boot(), called on the last line of the host code. Keep new host setup ABOVE boot(); test hosting both signed in and not.
- Pin Point (2026-12-06): no-questions Street View "where in the world?" game, mode "geo". Needs GitHub variable GOOGLE_MAPS_KEY. See the Pin Point section.
- Games should feel like one family (2026-12-02: consistent look, "not like miniclip"). Host topic picker has no dropdowns.
- Standing order (2026-11-29): after each batch, review pages for mistakes; focus on exam questions, hints, mark schemes. See Standing work orders.
- Navigation (PR #58): one NAV list in build.py drives header, phone Menu, footer and home cards.
- Teacher Report button (PR #122): gold Report pop-up on every page, list at /reports/ with done ticks. Teacher Present mode for exam questions live.

## Analytics

2026-12-03: Cloudflare Web Analytics (free, no cookies, students under 18). Live since PR #131: public site token is the default in build.py (CF_TOKEN). GitHub variable CF_ANALYTICS_TOKEN can override it. Zack views stats in his Cloudflare dashboard. No time on page.

## SEO (search engines)

- 2026-12-06: site not yet showing in web search. build.py now writes robots.txt + sitemap.xml (write_seo_files; SITEMAP filled by write()), canonical + Open Graph tags on every page (page(): full_title for the search title, index=False for noindex). Topic titles "code name · OCR GCSE Computer Science". Noindex: search, account, character, reports, 404, old redirect pages. Logo shrunk: icon-64.png (favicon + header, was the 500 KB icon.png), icon-180 (apple), icon-512 (link previews). Zack still to add the site to Google Search Console and submit the sitemap.

## Anti-copy mist

- 2026-11-30: calm blur "mist" (card "The questions are resting", Carry on button) in assets/site.js + site.css. Elements with `data-mist`: every page's Exam practice section and the Bug Hunt student screen (not the host screen). Triggers: right-click/copy inside, page losing focus/tab hidden. Can't stop phone photos.
- PR 83: right-click anywhere mists all of #main (typing boxes outside quiz zones keep normal menu).
- PR 88: mouse leaving the top of the page mists #main (clears on return); window blur / tab hidden mists #main until tap. Websites can't block browser menus.
- PR 91: teachers (localStorage mbz-user role teacher) never get the mist.
- 2026-12-06: mist switched OFF site-wide (Zack): MIST_ON = false in assets/site.js. It was blurring the Pin Point host screen when going full screen. Set true to bring it back.
- 2026-12-07: mist back ON for pupils playing Pin Point only (on() in site.js: /play/ student screen with data-g="geo"). Host screen and all other pages stay off.
- 2026-12-07: Pin Point pupils' mist is stricter (geo() in site.js): Street View and the map are fully hidden (html.pp-hidden), not just blurred; it also hides when the mouse leaves #game (comes back when the mouse returns, checked by position because misted elements ignore the mouse), on keydown of Ctrl, Alt, Windows/Cmd or Print Screen (the start of every screenshot shortcut), and on print. In full screen the card goes inside the game so Carry on still shows. A browser can't stop the screenshot itself or a phone photo.

## Character creator

- Pixel art, chunky big heads, one face shape, curated options that always match (lesson: fewer matched options beat lots of free mixing). Steps: face, hair, clothes, extras, pets. Inclusive free options (hearing aid, glasses, hijab, many skin tones).
- Built PR #61: /character/ (assets/character.js+css), drawing in assets/avatar.js (also top-bar face + XP). XP hooks: page read 85% scroll + 20s, mark scheme open, mbz:game event, secret 404 + 5 clicks on footer text. API rules backend/api/rewards.mjs, catalog backend/api/catalog.json.
- Badges: 33 in groups (XP goals named after data units Bit..Gigabyte, streaks as loops, learning, topics, games, from your teacher, secret). Some unlock badge-only items. Teacher gifts appear as "Open it" box. Students pin one badge next to their lobby name.
- PR #66: XP +5 per new-day visit, pages 10, games, 3-day streak 15, teacher gifts 25; mark schemes 0 XP. Teachers topped up to 999,999. No XP leaderboard (if added, exclude teachers). Original meme-style pets (never copies of real meme characters).
- PR #70: more pets; teacher-only items (badge "staff"); Ready-made outfits; character page "On this page" menu. John Pork pet 10,000 XP.
- XP shown as "Brittcoins" (pixel gold B coin, MBZA.coin()). Code still says xp/coins. Character page: steps + Save until first save, then tabs + auto-save.
- 2026-12-01: clothes/accessories have FIXED colours; only skin and hair colour pickers.
- 2026-12-07: game lobby characters (backend/api/crew.mjs, one shared pick screen in game.js for every game) now 72: 60 people + 12 creatures (pig in a suit for Zack's "John Pork" ask, robot, alien, cat, dog, bear, panda, frog, fox, bunny, tiger, monkey). Creatures use look.head, drawn by SPEC in assets/avatar.js. Add new characters at the END of crew.mjs (numbers are stored). Later 2026-12-07: pig now holds a phone (John Pork), plus 8 'brain rot' takes (cup ballerina, wooden log with stick, shark in trainers, croc pilot, big-nosed tree, cactus elephant, banana monkey, ninja coffee cup), 80 in all (81 with the blue goo guy holding goo, Zack 2026-12-07). Own pixel art, no meme pictures copied.

## Cloud Climb

- 2026-12-01: 2D climbing platformer, pupils play as their own avatar head (MBZA.CROP.head + drawn feet). Mode "climb", no login since 2026-12-03 (to force sign-in again add "climb" to NEEDS_LOGIN in games.mjs + game.js). Server backend/api/climb.mjs, tests test-climb.mjs; client assets/climb.js.
- v2 (PR #103): world 2400 units wide, winding route, themed zones every 100 m (Motherboard, Server room, Network cables, Open sky, The Cloud, Space), move/lift/crumble/spring platforms, checkpoints, bits, mini map, DOUBLE JUMP. Safety floors option every 50 m.
- PR #104: teacher "Watch the class / Play along"; springs auto-bounce; 4 ledge styles per zone, signposts, glow on next route ledge.
- PR #111: teacher "Start on my own" solo start.
- PR #112: ENERGY replaces jumps (walk 1 per 20 units, jump 5, bits +3, start 60; teacher sets 5-300). Server constants START_ENERGY, JUMP_COST, BIT_ENERGY in climb.mjs (same in climb.js). Red banner at 0.
- 2026-12-06: Zack's fixes. Down/Page keys no longer scroll the page. Full screen button (fullscreens the .game root, question panel included). Difficulty ramps by area (POOLS in World(): Motherboard only runs/stairs/springs; new things arrive one area at a time) and sizes use E(easy, hard) by height with small wobble. Movers only where the gap beats a double jump (~21 m), lifts rise ~18-20 m (double jump max ~13.6 m), never a mover straight after a safety floor. Checkpoints every 100 m (CHECK). One ledge style per area; crumble = cracked orange, move/lift = dark pad with yellow stripe, spring = grey base and red top, in every area. Cloud ledges have a dark outline. Test: backend/api/test-climb-world.mjs (runs in deploy.yml) checks this against the jump physics.
- 2026-12-07: Zack said the teacher board "doesn't track players". Tracking itself worked (guests can join, positions save), but the map showed 0-60 m at least so early climbs barely moved, everyone stood stacked on one spot, and names only showed if the leaderboard was on. Now: map zooms to the highest climber (min 30 m) with 10 m lines, name tags, stacked faces spread out, and an "Every player" list for the teacher (height now, best, right answers, energy left; server sends energy to the host only).

## Code Bot

- Solo coding puzzle game (Compute-It genre, original), /play/code-bot/, robot "Byte". Must not resemble Rapid Router.
- Own interpreter assets/codebot-engine.js; UI assets/codebot.js + codebot.css; build_codebot() in build.py. Reached only from its top menu button.
- Levels content/games/codebot-levels.json; model answers codebot-solutions.json (not shipped); backend/api/test-codebot.mjs checks every level (deploy runs it).
- Stars: 3 if lines <= par, 2 if <= par+2. Progress localStorage "mbz-codebot". Signed in: 3 Brittcoins per new star, 60/day cap.
- 2026-12-07 revamp (Zack: hard to understand, ugly, no OCR): OCR view removed from the page (engine still reads OCR, tests still check it). Two modes: Blocks (default) and Type Python; "Show Python" switch puts line numbers and the real Python line on every block. Board is now clear square tiles with icons and a key (firewall bricks, malware bug, bits, CPU). Chapters reordered: Steps, Loops, Choices, Keep going (while), Python challenges (def/variables, typed only); levels numbered 1-29 across the game; m2, r2, c4 dropped. Old ids kept so saved stars still count.
- Redesign PR #119 (older): Arrows view default (pad + keyboard arrows build blocks: Repeat, If/Else, Repeat while), Python/OCR views of same program. Packet on circuit board to CPU, firewalls, malware, shared .game frame. 32 levels: moves/if/for/while/extra. Avoid class .top (site.css clash).
- 2026-12-08: Code Bot left the top menu (Zack: the code editor replaces it there for now). It is now a tile on the teacher Host game menu (assets/game.js GAMES, opens /play/code-bot/).

## Code editor (/code/)
- 2026-12-08: top menu "Code" opens /code/: Python (Skulpt 1.2.0 vendored in assets/vendor/skulpt, MIT, loaded only when Python opens; input() shows an answer box; turtle works) and HTML/CSS with live preview, tag/bracket checker, plain-English Python errors with the line marked red, symbol buttons for hard keys, Examples, Download, Open a file, Start again (press twice). Files: assets/code.js, code.css, build_code() in build.py. Saves in localStorage (mbz-code-py/html/css); signed in it also saves to the account via GET/POST /code (item.code, 30,000 chars per file). Links /code/#python and /code/#html open one editor.

## Content depth

2026-11-29: content must go to exam depth (what OCR questions actually ask), while staying visual, chunked, SEN friendly. 1.4 Network security was the depth sample (PR #15).
2026-12-06: "Real example" boxes (`<div class="real">`, style in site.css) added to 1.4.1: WannaCry (malware), Kane Gamble / Crackas With Attitude (social engineering), Lizard Squad (DDoS). Reuse this box for other real-world cases.

## Data Fishing

- PR #113 (live 2026-12-02): mode "fish", backend/api/fish.mjs (server rolls catches), assets/fish.js, test-fish.mjs. Right answers give energy; deeper casts cost more. Fish worth KB up to a rare PB orca; overlapping size ranges per species; zones reef/open sea/deep trench; bag, dock, Fish book, unlocks. 1 GB = 1000 MB. No login needed.

## Design looks

- One calm column, soft tint, Lexend, big text. No projector view for whole pages (but teacher Present mode for exam questions exists, PR #120).
- Content in rounded chunks; reading progress bar; "On this page" (sticky side list wide, chips on phones), colour coded by kind (learn green, exam amber, quiz blue, flash cards purple).
- Back button + breadcrumb (.locbar); search /search/; settings gear saved in localStorage mbz-settings.
- One icon set in icons.py (24px grid, 2px round strokes, `.ib` tile). Content uses `<icon name="x">`. Keep new visuals in this style.
- Never the → character (build.py swaps it for the line-icon arrow).
- 2026-12-06: theme changed from green to plum "circuit board" (Zack picked option 2 of 3). Light: bg #f5f2f9, accent #6a3fb0; dark: bg #17131f, accent #b892f0; teal pop #0f8a7e / #4fd1c0. Learn = accent purple, flash cards now teal (was purple). Circuit line under the home hero (.hero::after, --circuit-svg). Games default theme now plum with teal highlight. Logo icon.png recoloured purple.
- 2026-12-06: "Higher contrast" setting (site.css, [data-contrast="high"]) recoloured from old green to plum/teal: light accent #4a2386, flash #08534d; dark black bg, accent #d4bbff, flash #7ff0e0. All text pairs 7:1+.
- Wants genuinely visual, interactive content with minimal text.

## Exam question help buttons

- 2026-12-06: each question has Exam technique (command word + marks tip), Hint (own `hint`), Sentence starter (optional `starter` field, else made by build.py sentence_starter from the command word) and Mark scheme. Present mode has the same four buttons (keys T, H, S, M).
- 2026-12-06: buttons must never move when clicked (Zack). Help buttons are now real buttons in a fixed row (.eq-btns, .eq-b, data-p) with their boxes underneath (not <details>); site.js eqHelp toggles them and fires mbz:eqopen (avatar.js uses it for mark scheme coins). Rule for all buttons: pressed/open state changes colour only, never size, boldness, text or position. 2026-12-06: games' End buttons use window.mbzSure(btn) (game.js): first click turns the button amber with a floating "Click again to end" note (.g-surenote); it used to change text, grow, wrap to a new line, and the second click missed (Zack thought the game froze).

- 2026-12-07: exam tables to fill in (Zack: OCR papers give the truth table). build.py _tt_prep: any table in a question with blank or "?" cells gets class tt-ex (full OCR-style grid, blank boxes, also in Revise print and Present). "Complete the truth table for X = ..." questions get data-tt answers (worked out from the expression, or a `tt` field) so students tap 0/1 and Check on the page, and the completed table is added to the mark scheme if missing. New truth table questions: put the expression in the text or set `tt`.
- 2026-12-06: practice sets with teacher breakdowns (Zack: lots of graded examples to build confidence, for tutoring and lessons). questions.json entries can have `set` (own heading under Exam practice, after the mixed questions), `lvl` 1/2/3 (Starter/Core/Challenge label) and `bd` (list of {h, b} steps). 48 added: selection, for loops, while loops (2.2.1) and functions/procedures (2.2.3), all appended at the end so old Revise links keep their questions. Breakdown button shows only for html.is-teacher (now set by its own small block in site.js, since the mist code that used to set it is switched off). Present mode: Breakdown (key B), then Next/Back reveal one step at a time. "Download slides" (whole page) and "Download" (one question in Present) print A4 landscape slides: question, one slide per step, mark scheme; Save as PDF from the print window.

## Exam builder (Revise)

- PR #127/#128: tick topics, pick mark total, auto-pick or "Choose the questions"; Swap, Pick again; print paper and mark scheme separately; Copy link (paper in URL hash). Save to accounts NOT built.
- build_revise() writes /assets/revise-bank.json; UI assets/revise.js; CSS .rv-* at end of site.css.
- 2026-12-06: printed paper starts with a branded front page (cover() in revise.js, .rv-cover CSS): MBZ logo, title, time/marks/question tiles, Name/Class/Date boxes, instructions, topics (codes only if more than 6), "For teacher use" totals (Section A/B + Total only; Zack said a per-question grid is pointless). Each printed question has its own mark box (.rv-mbox, print only). Questions start on page 2.
- 2026-12-06: "Like a real paper" mode (m=r&p=1|2): 80 marks/90 min. Paper 1 ends with one 6-8 mark long answer. Paper 2 = Section A (rest) + Section B (30 marks of 2.1-2.3 questions starting Write/Rewrite/Refine/Improve/Complete/Design/Create, isB()); Section B starts a new printed page. Options: answer lines Full/Fewer/None (l=), QR code to the mark scheme on the last page (assets/qr.js, own encoder, tested with OpenCV; x=0 turns off), Print both. QR/student links use a short key k= (3 chars per question: sub topic index + question index, base64).
- 2026-12-06: "Do it on screen" (v=e): textareas, calm timer (pause/hide), then self-mark with 0..m buttons, score and topics weakest first with links. Answers in localStorage mbz-revise-ans:<key> only (Zack: no accounts for now). "Copy link for students" opens straight into it.
- 2026-12-06: shorter links. Picked questions now go in c= (sorted set: Elias gamma sub topic steps + Rice coded question gaps, about 1 char per question instead of 3) and ticked topics in u= (bit mask). Old k=, s= and q= links still open.
- 2026-12-07: OCR style pass. 8 mark discuss answers use OCR mark bands (High 6-8, Mid 3-5, Low 1-2, 0) in a `bands` field, shown as a table in the mark scheme (mark_bands() in build.py, x.b in revise.js). All other long answers are 1 mark per point (no levels). Real Paper 1 ends with an 8 marker when one exists. question-writer-instructions.md now describes OCR paper structure (scenario + parts) and mark scheme conventions (/, //, ... dependent marks, NE rejects, method marks, 1000 or 1024); check_batch.py flags wrong levels, extended below 8 marks and command word/marks mismatches. No real OCR papers were in the repo or project files; style taken from OCR's public J277 mark schemes (read, not copied).
- 2026-12-07: tidier print-outs (Zack: front page messy). Cover: topics grouped by main topic (1.1 Systems architecture...), Instructions/Information side by side, "For teacher use" marks grid (one box per question + total). Printed questions: number then question, OCR style [n] at the end of the answer space, whole question kept on one page, page numbers in the footer (@page rvsheet). Printed mark scheme is an OCR style table (Q | Answer | Marks | Guidance), accept/reject in Guidance; on screen the scheme stays as cards. Check with headless Chrome page.pdf(preferCSSPageSize) after overriding window.print.
- 2026-12-07 late: Zack chose "ready-made papers first". /revise/ opens on tiles: Paper 1, Paper 2 (80 marks) and a 20 mark test per main topic (one tap, fresh random pick each time, z=1 in the link); "Make your own" (topics + length, or pick every question) is a step-by-step flow with Back and step dots. Exam screen: Print / Present (teachers only, window.mbzPresenter from site.js, Download slides, Present link v=p) / On screen / Share. Present has its own Light/Dark button (mbz-present-theme). Prints: one Total box, QR to the paper on the cover, no sub topic codes, code wraps. Zack wants builder ideas run by him first.
- 2026-12-07: 28 exam-style programming questions (Section B style: write the program, varied Starter/Core/Challenge) added to content/questions.json with set "Exam style: write the program", src examstyle-<sub>-NN, in 2.1.2, 2.1.3, 2.2.1, 2.2.2, 2.2.3, 2.3.1. Zack's three examples (guessing game, mark grades, delivery) were already in the 2.2.1/2.2.3 practice sets.
- 2026-12-08: Zack found the Exam page "very very confusing" and picked layout A, "three big doors": /revise/ opens on Full paper / Topic test / Make your own (st.door in revise.js; each door shows only its own choices, "All exams" goes back), My papers listed under the doors. The "exam is ready" screen has 3 big buttons (Print it opens paper / mark scheme / both / A and B; Do it on screen; Present, gold, teachers only), a small row (Share link, New questions, Save to My papers, Start again), and everything else (title, student link, Version B, Present link, PowerPoint, answer lines, QR) under More options. Mockups in project files screenshots/exam-simpler/.
- Batches: `python3 exam-bank/check_batch.py <batch> <existing-file>` (requires a hint per question), then `python3 exam-bank/add_batch.py <batch> --skip <repeat ids>`, then re-run export_existing.py.
- 2026-12-07: Answer breakdowns: 96 harder/algorithm questions have `bd` steps in content/questions.json (Present: Breakdown button, one step per Next, teachers only). Download PowerPoint (assets/slides.js + vendored PptxGenJS in assets/vendor/) has a dropdown: With animations (click fades, <p:timing> injected; Google Slides may drop these) or Build-up slides (one slide per step, works in Google Slides). Menu button renamed to "Exam" (address still /revise/).
- 2026-12-08: extras from the old exam-builder-revamp branch rebuilt on the step-by-step page (that branch/PR 189 closed): My papers (last 20 on this device, localStorage mbz-revise-papers, saved on print/present/share/start on screen or Save button; shown at top of start page), new papers avoid questions from the last 5 (toggle in My papers), 'What kind of questions?' mix (Balanced/Mostly short/More long) in Make your own, Version B (same topics + marks, different questions; hash c2/w; Print A and B), and 'Make a 20 mark paper on my weakest topics' after marking on screen. Not brought over: side-by-side live preview and marks slider (clashed with the step layout).

## Game topic picker

PR #111: every game setup uses game.js topicsCard() + mountTopics(). GCSE and KS3 tabs, topic cards with icons, no dropdowns, picked list with Clear. New games must use it.

## GCSE topic map

Course > OCR topic (1.1..2.5) > sub topic page at /gcse/<topic>/<code>/. Prerequisites shown with "from 1.x.x" flags. Python assumed for coding.

## KS3 section

- 2026-12-08 (Zack picked layout C "Learn + Make"): /ks3/ (Study tab, GCSE/KS3 switch at the top of /gcse/ and /ks3/, home course card). Make (skill cards) comes first: Zack mainly wants short SEN-friendly tutorials that cut down basic questions in lessons, usable as extensions. Everything is in content/ks3.json (order, years, Learn topics with goals, key words and a sort activity per year) and content/ks3/<set>.json (cards: steps with do/t/keys/mouse/blocks/code/editor/look, a Stuck? list per step, common questions per set; "ext": true = Extension; a card with no steps shows Coming soon). assets/ks3.js: year filter, one step at a time, done ticks (localStorage), live HTML editor with download. No micro:bit (Zack). Blender = short skill cards, not a full project. AI topic added at Zack's request. Mockups: project files screenshots/ks3-layout/.
- 2026-12-08 later (Zack): Learn comes FIRST, Make below. Every step of a card shows at once (no one-at-a-time), each with a big number, Read to me (device voice), Stuck? list. No editor inside cards (a separate Python and HTML/CSS editor page is another thread). Reusable UK keyboard picture: step field "kb": [key ids] lights keys up (ids in KB_ROWS in build.py), "kbcap" caption. New Keyboard and shortcuts card set. HTML cards are Notepad + browser with very plain tag-typing steps. Pupils are weak readers: keep one short instruction per step.

## Live quiz games

- Students play on classroom desktops (keys 1-4 answer). Own modes, names and art only (no copies of Blooket/Kahoot/Gimkit).
- Backend: /game/* routes in the sign-in Lambda (backend/api/games.mjs), polling once a second, table madebyzack-games (12h TTL). Banks content/games/bank-1.json, bank-2.json, bank-ks3.json (33 sets x 30). Game CSS uses g- prefix (site.css clashes).
- Teacher-led vs own pace (default own pace). Leaderboard on by default.
- Pixel Pictures (mode "draw"), Server Tycoon (tycoon.mjs/tycoon.js), Bug Hunt own pace = mode "bounty" (power-ups Double zap, Shield, Freeze).
- Guest play permanent (GUEST_PLAY true).
- 2026-12-06 (Zack, Blooket style): after the code, pupils go straight to a character grid (60 pixel characters, backend/api/crew.mjs, drawn by avatar.js; add new ones at the END only). One of each per game: claimed as "c#<n>" items in the games table (claim/release/claims), taken ones locked, can swap until the start. Names are random word pairs from the server (names.mjs randomName); no name building or typed names any more (okname route removed). Pick timer: teacher setting pickSecs (0 = off, default 60), starts at the first pupil join, "Add 30 seconds" in the lobby; at zero the host's screen calls /game/next, and the server gives anyone unpicked a free character (late joiners get one at join). Teacher playing along keeps own name and look. Students see a "You are <name>" bar (.g-you) at the top of every game, and their own name is marked "You" in every list (nameHTML, ME). CSS class .g-pick is the host game picker: the character grid is .g-crewgrid.
- Host page: leaving dialog once running; board address button copies /play/?code=XXXXXX.
- 2026-12-07 (Zack): host PIN REMOVED, replaced by Teacher login. ANYONE_HOSTS = false in games.mjs (server returns teacher_only for guests/students), /game/hostpin route and pinScreen gone, test-hostpin.mjs removed (test-games checks guests can't host). The HostPin CloudFormation parameter and HOST_PIN secret are now unused (left in place, harmless). /play/ has no "Teacher? Host a game" button: pupils only type the code. For a signed-in teacher the Play tab (nav and footer) becomes Host, linking to /play/host/ (site.js is-teacher block).
- 2026-12-06 (Zack): /play/host/ asks for an 8 digit host PIN first (pinScreen at the end of game.js), checked on BOTH ends. The PIN is only a GitHub Actions secret HOST_PIN (CloudFormation NoEcho HostPin, Lambda env HOST_PIN), never in the code. POST /game/hostpin {pin} gives a signed 12 hour host pass (1.5 s wait on a wrong PIN); /game/create needs body.hostPass. The page keeps the pass per tab (sessionStorage mbz-host-pass). No HOST_PIN set = no server check. Tests: test-hostpin.mjs. To change the PIN: change the secret and re-run the API deploy.
- 2026-12-06: while a game is open (host or pupil), html gets class g-focus: site header, crumbs, footer and teacher note hide and the game fills the window (100dvh), so the page never scrolls (scrolling over the Pin Point map zoomed it). Every /game/state now says amHost; a host page drops a saved game where amHost is false (Zack was stuck in a game made with an older pass). Host buttons that fail now show the error in the status pill instead of doing nothing.
- 2026-12-06: a purple "Back to the game menu" (host, note "This ends the game for everyone") / "Leave this game" (pupil) button (.g-escape, end of game.js) sits above every open game, outside the redrawn area; click twice. Clears mbz-hosting / mbz-game and reloads. Added after Zack got stuck in a Pin Point game.
- 2026-12-06 (Zack picked idea 1): /play/ is one centred card: gamepad icon, "Type your game code", six big digit boxes (.g-cbox, drawn from one hidden input), Join game, then "Teacher? Host a game" button. Practice is a fold-out below. Teachers are no longer sent from Play to Host. Anyone can host without signing in (ANYONE_HOSTS in games.mjs). The host page uses its own guest token (mbz-host-guest), pupils mbz-guest, so a pupil tab in the same browser is a separate player. A signed-in teacher is still the same person in both tabs (play along).
- 2026-12-07 (Zack): Fort Fight (mode "fort", PvP "battle" kind). Teacher picks the look: snow (snowballs, snow wall/ice wall/igloo, Blizzard/Thaw) or summer (water balloons, sand wall/sandcastle/beach fort, Splash time/Big wave). Right = +10 points +10 energy; wrong loses nothing; 3 in a row = free giant ball; 15 s safe after being thrown at; teams option (shared team fort); teacher buttons double rolls, halve forts, stop throwing; end awards Best aim / Strongest fort / Most right. Ideas not built yet: snowman decoy, calm mode (throw at snowmen), more seasonal looks (paint splat, leaf piles).
- 2026-12-08 (Zack): Fort Fight animations ("make kids really want to play"). In fort.js (fx- classes, CSS in game.css after f-ouch): balls fly in an arc and splat or knock bricks off; giant balls are bigger and shake the field; being hit splats on the screen over the right column (never the question), dizzy stars; right answers zip energy bolts into the bar and float "+10"; 3 streak lights by the points; shield bubble while safe; idle bob on characters; Thaw squishes forts, Big wave washes across. Teacher board animates every throw between pupil cards (feed now carries fid/tid pids). All off with prefers-reduced-motion. game.js draw() keeps the .fx-layer across redraws. Same day: the field is no longer a grid; scatter() in fort.js places players in staggered rows with a small wobble from their id (stable between polls), wider spread for fewer players, relaid on window resize. Cards have no box, just a ground shadow and a name pill (team colour ring on the pill). Ideas offered, waiting on Zack: ball types (ice, scatter, golden, slush) and non-attack items (snowman decoy, shield, gift ball, builder ball, hot chocolate, mystery present, fort decorations, calm mode).
- KS3: same 11 topics in Y7/Y8/Y9 (codes Yy.1-Yy.11).
- 2026-12-07 (Zack picked "same-size tiles"): host game picker cards (.g-tile, game.js pickScreen GAMES) are all one size: art in a fixed coloured box, kind, name, ONE short line (about 6 words), tags (self / both / led / teams / noq; "Login needed" added from NEEDS_LOGIN). New games: add one GAMES line in this format. Mockups in project files screenshots/game-select/.
- 2026-12-08 (Zack, "do em all"): animations for every game except Fort Fight/Pin Point's own. Shared file assets/fx.js (window.MBZFX, loaded before game.js and on Code Bot). On its own it watches the page: new questions are dealt in (.ans gets fx-deal), right answers get a drawn tick + sparkle, wrong ones a soft shake, and pupils get a streak flame in the You bar (3/5/10 in a row; add class fx-nostreak to a .g-fb that isn't an answer). game.js calls MBZFX.countdown() (3,2,1,GO when lobby ends), finale() (host: podium for top 3 from the first non-<details> ol.g-top/g-lb + confetti; pupils: scores count up, confetti if top 3), lobby() (names drop in) and picks() (your character hops, taken ones lock). Per game: Bug Hunt bug squash + coins fly to the counter, freeze = frost edges that crack on thaw, shield ring; Tycoon server room (.t-room racks, lights/fans speed with levels, new rack slides in), 1s/0s stream into bytes, Ka-ching!, affordable upgrades glow; Climb double-jump spin, crumble rubble, flag shoots up and waves + Saved!, area-name banner, bits fly to the energy bar; Paint splash on fresh squares, drips, lead-change wave in the score bar, earthquake cracks (pupils and host); Fishing cast arc, bobber dip, fish leap + splash, RARE stamp + ripple, new Fish book pages flip; Pixel Pictures drawer splash with own face + pencil, got-it names rise in, letters spin in, reveal word in flipping tiles; Code Bot steps, trail lights, Bonk! spark, malware glitch, edge wobble, win wave from the CPU, stars drop. Right answers in Climb/Paint/Fishing zap bolts into the energy bar. All off with reduced motion.
- 2026-12-08 (Zack picked B): the main game look (code screen, menus, lobbies, Bug Hunt; .game without data-g or data-g="circuit") uses the site colours (follows light/dark, tints, contrast) with a soft purple + teal corner glow, no circuit pattern. Other games keep their own looks. Games fit the screen: fit() in game.js zooms a screen that is taller than the box (PR 205).
- 2026-12-08 (Zack): every game's setup has "Pupils' names": Random names (default) or Pupils type their own (meta.typed). Typed names are checked on the server (names.mjs cleanName/isRude: Latin letters, spaces, - and ' only, 2-16 chars; look-alike letters, spacing, repeats, sound-alike swaps and backwards all checked; ROOTS anywhere, WORDS whole word, SAFE list for innocent names; tests test-names.mjs). Kick (central in games.mjs): removed name (nameKey) blocked; with typed names the pupil can rejoin with a new name, removed twice = out (MAX_KICKS). Removed players get 410 removed/removed_rename on every call. Host lobby join panel is now 3 numbered steps (address, code in 6 big boxes 3+3, name/character) plus Read it out; pupil join auto-joins at 6 digits.

## Login

- 2026-12-07 (Zack): top bar button next to the gear is "Teacher login" (/account/?teacher) while student sign-in is off; a signed-in teacher still gets their face there. Colours (Auto/Light/Dark) removed from Settings: colours now always follow the device (old saved theme ignored).
- 2026-12-07 (Zack): top bar no longer shows the character face or Brittcoins (avatar.js paint), just the person icon with the green signed-in dot, linking to /account/.
- /account/ + assets/account.js: Google OIDC, scope "openid" only for students. Lambda backend/api/index.mjs (London eu-west-2), DynamoDB madebyzack-users stores HMAC uid, nick, optional role, TTL. Secret in SSM /madebyzack/secret: never change it.
- Teachers: /account/?teacher asks for email, checked against TEACHER_EMAILS variable (never stored). After editing the variable, re-run "Deploy sign-in API".
- Deploy: backend/aws-setup.yaml (one-time), repo variable AWS_ROLE_ARN, .github/workflows/deploy-api.yml.
- 2026-12-06: the API went down (502 on everything) because deploy-api.yml zipped a hand-written file list that missed crew.mjs. It now zips every non-test .mjs, and a "Check the API starts" step fails the deploy if /game/guest does not answer 200.
- 2026-12-04 (Zack, GDPR): student sign-in switched OFF with one switch, content/auth.json "student_sign_in": false (STUDENT_SIGNIN in build.py, window.MBZ_SIGNIN in JS). No Sign in button; students signed out on their device; games guest-only. Teachers still sign in at /account/?teacher (host games, Report, Present). Set true to bring it back.
- 2026-12-08 (Zack): student Google sign-in back ON (student_sign_in true). New switch content/auth.json "profile_changes": false (PROFILE_CHANGES in build.py, window.MBZ_PROFILE in JS) hides Change nickname on /account/ and turns /character/ into a "coming soon" page; badge toasts no longer link there. XP and badges are still earned. In games signed-in pupils still get a random name and pick a character, like guests. No game needs login (NEEDS_LOGIN empty). Set profile_changes true to bring the character page and nickname changes back.
- 2026-12-08 (Zack): sign-in is for private/personal Google accounts only, NOT for school students for now (school not keen). Sign-in page says "your own Google account", no school wording. Don't point pupils at sign-in.
- Cloud sessions' proxy may block madebyzack.co.uk and the API, so live checks need Zack's browser.

## Paint Rush
- 2026-12-07 20:1x: Zack said other players "float about" and update slowly. Polling was the default 1.2 s. Now Paint Rush polls every 0.5 s, sends at once on start/stop/turn/jump/land (else every 0.6 s), and sends speed, facing and on-ground so other screens predict movement and draw running feet. Costs a bit more AWS per game.
- 2026-12-07: two-team painting platformer (mode "paint"). Zack chose: side-on, squares colour as you run over them, WASD/arrows + double jump, ONE big symmetrical map (160x60 squares, 5 floors), bigger platforms, walls, camera follows each pupil. No per-pupil unlockable levels (he dropped that). Energy like Cloud Climb (start 60, walk 1 per 20 units, jump 5). Server backend/api/paint.mjs (stores each player's painted squares + time in pos.paint; last painter wins, calm mode first painter wins; teams shared out at start, late joiners to the smaller team), tests test-paint.mjs. Client assets/paint.js (map made in MAP, team colour pairs in PAIRS, each colour has a pattern). Uses the shared lobby character pick. Down/S drops through a ledge.

- 2026-12-07 20:2x: teacher powers (Zack): Earthquake button (/game/quake, meta.quake counter, 4 s apart; pupils shake 3 s, get jolted sideways and dropped through the ledge they stand on) and click a player on the board to bounce them (/game/bounce, meta.bounces[pid]; random sideways push + high jump, free). Host board page is now built once and updated in place.

## Pin Point

- 2026-12-06: Zack's own GeoGuessr-style game (own name and look, no quiz questions). Server backend/api/geo.mjs (tests test-geo.mjs), client assets/pinpoint.js, CSS pp-* at the end of game.css, theme "geo". Kind "party" in the host picker.
- Teacher picks a map (The world, Europe, UK and Ireland, USA, Big cities), rounds (1 to 20), seconds per round (10 to 600, or 0 = no limit), Allow moving, Show top scores. Round ends when time is up or everyone has pinned; the teacher presses Next after each reveal. "Different place" swaps a bad spot (3 spares).
- Random places: the TEACHER's browser finds them when the game is made (StreetViewService, official Google imagery only, boxes per map in pinpoint.js MAPS) and names them with the Geocoder; the server only sends pupils the Street View id until the reveal. Points: 5000 x e^(-km / map km), km per map in geo.mjs MAPS.
- Google key: browser key in GitHub variable GOOGLE_MAPS_KEY (build.py puts it in MBZ_GAME.mapsKey). Needs Maps JavaScript API + Geocoding API, restricted to madebyzack.co.uk. Without it the game card shows "Not switched on yet".
- Cost: Google bills per Street View viewer made, not per place, so each browser makes ONE viewer and ONE map and reuses them (keep it that way). About 30 loads a class game; free allowance is 5,000 Street View + 10,000 map loads a month. AWS: same polling as other games, pennies.
- Can't be fully checked from cloud sessions (Google blocked); tested with a pretend Google Maps in Playwright.
- 2026-12-06: teacher "4. You": Watch the class (board shows Street View next to a live map; pins appear as pupils drop them, names on hover; "Hide the live map" for projectors, remembered in localStorage mbz-pp-live) or Play along (teacher joins as a player, guesses like a pupil, gets no live pins). Server sends `live` only to a host who hasn't joined.
- Fixed in game.js: joinScreen resets lastKey, so a pupil joining a second game with the same name no longer sticks on "Joining...".
- 2026-12-06: teacher "Give a hint" button (/game/hint) shows everyone a popup for that round: the country, or county + nation on the UK map, or state on the USA map (worked out by the Geocoder when places are found; places without one say "No hint"). Pupils now have a Full screen button. The stage sizes itself to the space left below the bars (size() in pinpoint.js), because the "You are..." bar pushed it off screen. Pins aren't clickable (no hand cursor).

## Pixel Pictures

- 128 colours, right guesses hidden ("Keep it secret"), words suit the year (Year 7 concrete, mostly one word).
- PR #123: hold-to-see word, teacher reveals letters, splash, scores during reveal, teacher drawing order, speed points, spelling tolerance. Hints and pictures per word parked.
- 2026-12-06: drawer gets a clear yellow "Don't know it? Get a different word" button next to "Hold to see my word"; holding also shows what the word means and the drawing idea.
- 2026-12-06: teacher "Show a hint to everyone" button (/game/hint). Hint = the word's meaning with the word blanked out (build.py draw_hint), or a hand-written 5th entry in draw-terms.json. Letters the teacher shows glow on pupils' screens for 4 s. Drawer now scores up to 100 by the share of the class who got it (was 15 per person, which let drawers top the board).
- 2026-12-07 (Zack): two teacher switches, in setup and on the host screen during the game (/game/opts). "Drawer sound" (settings.boing, off by default): the drawer's own computer plays a repeated 8-bit power-up (square-wave rising arpeggio, 5 times over 3 s; the boing was "awful", Zack) when their turn starts (draw.js boing(), audio unlocked on any click). "15 second start timer" (settings.startTimer, on by default): no first mark (not counting Clear) in 15 s, a big 5 to 1 shows over every board, then the server skips the turn (meta.idle, short 5 s reveal). A different word restarts the 15 s.

## Site navigation

- One NAV list in build.py. Items: Home, Study, Revise, Play, Code Bot. NO drop-downs. Nickname not in top bar.
- 2026-12-07: search improved (assets/site.js SYN): synonyms now work both ways ("=" first word = one way only), more student words (audio, music, photo, antivirus, latency, subprogram, int/str...), filler words (vs, difference, compare) ignored, and words not on the site are left out with a note instead of breaking the search. Test harness idea: run find() from site.js in node against _site/assets/search.json with a list of queries.
- Header search shows best 6 matches in place. site.js adds .compact / .tiny when the header overflows.

## Standing work orders

- Keep reviewing pages: content accuracy, exam questions (hints, fuller mark schemes with accept/reject notes), typos. Small PRs per topic.
- Question fields: `hint`, `accept`, `reject`, `guide`. Review DONE for every topic (PRs #22-#56); every page has at least one interactive. Left: 1-mark recall questions, more 6-mark programming questions.
- After squash merges, reset work branch to origin/main before new work.

## Step meter and code colours

PR #84: `.stepcount` ("Step X of Y") gets dots via window.mbzStepMeter; code in `pre.code-ex` / `.trcode` coloured IDLE-style via window.mbzColourCode. Reuse both.

## Teacher notes tool and reports

- Older: ?teachernotes=on highlight tool opens issues in private repo Zbrittain/madebyzack-notes (PR #52).
- PR #122: gold Report button (teachers only, assets/reports.js), /reports/ list, API backend/api/reports.mjs (stored in madebyzack-games pk "reports"). Claude can't read them directly: Zack presses "Copy this list for Claude" on /reports/ and pastes it.

## Interactives (assets/site.js)

`data-stepper`, `data-explore`, `data-sort`, `.reveal`, `data-speed`, `data-topo`, `data-cpu`, `data-units`, `data-fsize`, `data-pixels`, `data-sound`, `data-lossy`, `data-crack`, `data-sqli`, `data-caesar`, `data-trace` (via tracer.py), `data-logic`, `data-ttfill`, `data-algo`, `data-race`, `data-flow`, `data-bug`, `data-ops`, `data-cond`, `data-cast`, `data-str`, `data-arr`, `data-sql`, `data-dice`, `data-order`, `data-xlate`, `data-justify`, `data-storlab`, `data-vmem`, `data-badd`, `data-chars`, `data-numq="bin|hex"` (2026-12-07, endless binary/hex conversion practice with Show me how and streak, on 1.2.4), `data-access`, `data-hear` (2026-12-06: play music at different bit depths/sample rates; plays a 40 s clip of Monkeys Spinning Monkeys (Kevin MacLeod, CC BY 4.0, credited) from assets/audio via data-src, "Play your own song" stays on the device; Crab Rave not hosted, copyright). Example page: content/subtopics/1.3.1.html.
- 2026-12-07: 1.2.4 got `data-d2b` (denary to binary one column at a time), `data-hexsteps` (denary/hex/binary conversions step by step, nibble cards) and `data-bquiz` (quick-fire rounds of 10 random self-marking questions: shifts, overflow, or a mix of everything; binary answers on a tap-the-bits board). Checked: every "complete the truth table" exam question already gives a table.

2026-12-06: "On this page" shows sections with an activity with the Try it icon (ACTIVITY regex in build.py). Plan: add an activity to each section that has none, topic by topic in spec order (~25 sections).

2026-12-06 (Zack picked "design 1 + layout 3"): topic pages' "On this page" is now numbered and plain (.toc-n, toc() in build.py). The section you are on is a solid purple block that opens to list its parts (How it works, Try it, Key points, Key words; found by site.js), with the part you are on lit up. Sections already read keep their number in a filled circle (remembered per page in localStorage mbz-seen). Exam practice is its own amber button at the bottom. "Numbers: binary" style prefixes are dropped in the menu. Phones: numbered chips, no parts list. Colour key removed.

GOTCHA: Settings > Pages > Source must stay "GitHub Actions".

## To do (Zack's reports, 2026-12-03)

Planned order: quick fixes thread, then Cloud Climb thread, then results-by-topic thread.

- DONE 2026-12-04 (PR after #134): embedded house red wrong picks (data-no on .hs), Report button bottom left, Surprise me confirm, compact "On this page" (auto .tight), results by topic (game.js resultsCard), host picker kinds+filters (KINDS/GAMES in game.js pickScreen), Revise renamed Exam builder (URL still /revise/). Still to do: coins "float up" on /character/ (clarify with Zack).
- DONE 2026-12-06 (see Cloud Climb section): Cloud Climb: down key scrolls page; full screen button; levels get harder going up (not random); moving platforms only where needed (double jump makes many pointless); clouds hard to see near the top; more consistent platform styles; checkpoints every 100 m; crumbling platforms good, Zack brainstorming more ideas before changes.

