# MadeByZack: how the site fits together

Written 12 December 2026 from the live code (repo `Zbrittain/madebyzack`, main branch). It describes what is built today, not plans. Plans and ideas are only mentioned under "Known gaps".

Site: madebyzack.co.uk. OCR GCSE J277 Computer Science (KS4) and KS3 Computing, for students revising and teachers teaching from a projector. About 517 pages.

---

## 1. The big picture

- **The website** is plain HTML pages made by one Python script (`build.py`) from content files (`content/`). Pages are static: nothing is worked out on a server when you open them.
- **Hosting**: the pages sit on Amazon (S3 storage + CloudFront). Every change merged into GitHub is rebuilt and published automatically by GitHub Actions.
- **The API** is one small Amazon Lambda program (`backend/api/`). It does everything that needs saving or sharing: sign-in, accounts, XP and Brittcoins, classes, homework, timetables, saved lessons, reports and all live games and live lessons.
- **Storage** is two Amazon DynamoDB tables: one for people (accounts), one for shared things (games, classes, reports).
- **In the browser**: some things are only kept on the device (localStorage), such as settings, guest names and draft lessons.

```mermaid
flowchart LR
  Content[content/ files] --> Build[build.py]
  Build --> Pages[Static pages on S3 + CloudFront]
  Pages -->|fetch| API[Lambda API]
  API --> Users[(Users table)]
  API --> Shared[(Games table: games, classes, reports)]
  Pages --> Device[(Browser storage: settings, drafts)]
```

---

## 2. Who uses it (login levels)

Sign-in is never needed just to read, revise or play. Everyone without an account is a **guest**.

| Kind | How they get in | What they get |
|---|---|---|
| Guest | Nothing to do | All study pages, exam papers, code lessons and editor, solo games. Can join a live game with a code (random or chosen name, guest avatar). Nothing saved to an account. |
| Student | Google sign-in at /account/ (anonymous: only a hidden ID is kept, no name or email). 13+ only. | Everything a guest has, plus XP, badges, Brittcoins from games, join a class with a code, see and tick homework. Nickname and character changes are switched off for now. |
| Teacher | Google sign-in at /account/?teacher. Email must be on the approved teacher list. New teachers sign up at /join/ and wait as "pending" until approved. | Teacher menu, lessons, hosting games and live lessons, classes, homework, own timetable and scheme of work, Present mode, PowerPoints, Report button. |
| Admin | A teacher whose email is on the admin list (Zack only). | Everything a teacher has, plus the Admin page /admin/: approve teacher sign-ups, Reports list, Brittcoin log, Rapid Recall. Also "My day" in the menu. |
| Parent | Exists in the API only. | No pages or features yet. |

How the role is used:
- The page shows or hides teacher/admin items in the browser (CSS classes on the page).
- The API checks the role again on every request that saves or reads private data, so hiding is not the only lock.
- Switches in `content/auth.json`: student sign-in on/off, profile changes on/off, open preview (lets everyone see teacher pages with sample data; currently off).

---

## 3. Top menu: who sees what

There is no drop-down anywhere. Each button opens one page. The logo always goes home.

```mermaid
flowchart TB
  subgraph Pupils_and_guests[Pupils and guests]
    L[Learn /study/]
    P[Practise /revise/]
    PL[Play /play/]
    C[Code /code/]
  end
  subgraph Teachers[Teachers, gold menu instead]
    MD[My day /my-day/ admin only in menu]
    LE[Lessons /teach/]
    GA[Games /play/host/]
    CL[Classes /classes/]
    LI[Library /study/]
  end
```

Also on every page: search box, settings gear (text size, colours, easy-read font and similar; this is not the Admin page), account button (person icon, green dot when signed in), and for teachers a Report button (bug or idea).

Footer: Home, Learn, Practise, Play, Code, Privacy.

---

## 4. Every page and URL

### For everyone

| URL | What it is | Links to |
|---|---|---|
| `/` | Home. Different for guest, pupil and teacher. Pupils see "Lesson is live" when their teacher starts one. | Learn, Practise, Play, Code (pupils); Lessons, Host, Classes, Exam papers (teachers) |
| `/study/` | Learn: choose KS3 or KS4 GCSE | /ks3/, /gcse/ |
| `/gcse/` | All 26 OCR J277 sub topics in spec order | each sub topic page |
| `/gcse/<topic>/<code>/` | One page per sub topic (e.g. /gcse/networks/1.3.1/): explanations, interactives, key words, "Before this" links, exam questions with mark schemes at the end | other sub topics (prerequisites), Practise |
| `/gcse/<topic>/<concept>/` | 161 old small-page addresses. Each now redirects to a section of its sub topic page. | |
| `/ks3/` | KS3 home: Learn and Make | below |
| `/ks3/learn/<topic>/` | 9 KS3 topics (algorithms, AI, cyber security, data and binary, hardware, networks, online safety, software, technology and society) | |
| `/ks3/make/<track>/<n>/` | Step-by-step skill cards: Blender, Inkscape, Scratch, Python, HTML, spreadsheets, email, keyboard, Windows (about 100 cards). Blender cards credit the Raspberry Pi Foundation and must stay free. | |
| `/revise/` | Practise: full papers, topic tests, "Make your own" exam builder; Print or do on screen. Teachers also get Present and PowerPoint. | sub topic pages |
| `/play/` | Join a live game with a code, or play solo games | /play/dotpath/, /play/bumper-ball/, /type/ |
| `/play/dotpath/` | Dotpath (was Code Bot): solo logic puzzle, 200 levels | |
| `/play/bumper-ball/` | Bumper Ball: solo kart football, answer for boost | |
| `/type/` | Type Trek: typing lessons, tests and races | |
| `/code/` | Code home: Python, HTML, CSS courses | lessons, editor |
| `/code/python/<lesson>/` etc. | About 140 code lessons (23 Python, 59 HTML, 58 CSS) | editor |
| `/code/editor/` | Python and HTML/CSS editor (saves to the account when signed in) | |
| `/code/help/`, `/code/toolbox/` | "How do I...?" cards and a toolbox | |
| `/search/` | Full search (All / KS3 / KS4) | anything |
| `/account/` | Sign in, your account, XP and badges | /character/ |
| `/character/` | Character page. Shows "coming soon" while profile changes are off. | |
| `/join/` | Sign-up: teacher or student tile. Students type a class code. | /homework/ |
| `/homework/` | A pupil's homework list with ticks | homework links |
| `/privacy/` | What is kept and how to delete it | |

### Teachers only

| URL | What it is |
|---|---|
| `/teach/` | Lessons home: full lessons, ready-made lesson per sub topic, my lessons, Build a lesson, Exams, Host a game |
| `/teach/build/` | Build a lesson: pick slides (animated questions, bank questions, explanations, worked examples, own text), order, save |
| `/teach/lesson/#d=...` | A built lesson. The whole lesson lives in the link. Present / PowerPoint / Share. |
| `/teach/lessons/` and `/teach/lessons/<sub>/<n>/` | Full 50 or 60 minute lessons (16 so far, data representation unit and a few others): plan strip, timers, tasks, hints, answers, Rapid Recall starter, three PowerPoints each (slides, worksheet, answers), Google Slides / Classroom buttons |
| `/lessons/exam-skills/` | Older ready-made exam-question lesson. `/lessons/` itself redirects to /teach/. |
| `/play/host/` | Host a live game or live lesson (pupils and guests may host a Class race only, at /play/host/?race) |
| `/classes/` | One home per class: Overview, Lessons, Pupils, Homework, Settings |
| `/my-day/` | Timetable (day, week, month), cover, meetings, holidays, scheme of work, lesson page per class and period, cover sheet |

### Admin only (Zack)

| URL | What it is |
|---|---|
| `/admin/` | Admin page: teacher sign-ups to approve, links below (old /settings/ redirects here) |
| `/admin/reports/` | All Report-button reports: tick boxes, bulk copy/complete/archive/delete, edit (old /reports/ redirects here) |
| `/coins/` | Brittcoin log: totals earned and spent |
| `/teach/rapid-recall/` | Rapid Recall: 4-question starter copied into a Google Sheet that makes Google Forms quizzes |

---

## 5. How the teacher side links together

This is the core teacher loop: timetable, scheme of work, lesson, class, homework.

```mermaid
flowchart TB
  TT[My day timetable: classes in periods] --> SOW[Scheme of work: units and lessons per year]
  SOW -->|one lesson each time the class is timetabled| LP[Lesson page for that class and period]
  LP --> MAT[Materials attached: full lesson, built lesson, topic page, game, exam, own link]
  MAT --> PRES[Present on board / PowerPoint / Google Slides]
  MAT --> LIVE[Host as live lesson or live game]
  LIVE --> PUP[Pupils join with 6-digit code]
  LIVE -->|Lesson is live banner| HOME[Pupil home page]
  CLS[Classes: join code, pupils] --- TT
  CLS --> HW[Homework set for next lesson]
  HW --> PHW[/homework/ pupil ticks it/]
  PHW --> CLS
```

How each part connects:

- **Timetable** (`/my-day/`): each teacher builds their own, on the page. Saved on their account (`/timetable` API). Holds bell times, classes, cover, meetings, holidays, half days, notes per lesson, and the scheme of work.
- **Scheme of work** (button on My day, or `/my-day/#sow`): units and lessons per year group. Ready-made schemes can be added: Years 10-11 follow the OCR spec (a lesson per sub topic with its page and ready-made lesson attached); Years 7-9 follow KS3 Learn. A class moves on one scheme lesson every time it is on the timetable. Holidays are skipped. "This lesson didn't happen" holds it back.
- **Lesson page** (tap a class in My day or Classes): shows the scheme lesson, last time's note, attached materials, Start lesson, Mark as taught.
- **"Set for a class"** buttons on lesson cards in /teach/ attach a lesson to a class's next lessons.
- **Classes** (`/classes/`): the timetable's classes plus any join-code class. A join-code class is matched to a timetable class **by name**. Tabs: Overview, Lessons (last 3 and next 10), Pupils (progress per pupil: coins, badges, pages, exams, games, Dotpath stars), Homework, Settings (colour, challenge level, pace, timer, join code). Classes can be shared with another teacher by invite link.
- **Homework**: set on the class (what, link or one of the next lesson's materials, due date = next lesson). Pupils see it at `/homework/` and tick it. Teachers see done or missed; a red ring shows pupils who missed the last two.
- **Lessons**: four kinds exist (see gaps): full lessons, ready-made lesson per sub topic, built lessons, and the older exam-skills lesson.
- **Exam builder** (`/revise/`): makes papers from the question bank. Teachers can Present or download PowerPoint. Papers can be attached to timetable lessons as an Activity.
- **Rapid Recall**: starter quiz from the game question banks into Google Sheets and Forms.

---

## 6. Live games and live lessons

All live sessions use the same pattern: the teacher hosts, gets a **6-digit code**, pupils go to MadeByZack.co.uk/play and type it. Everyone shares one lobby (pick a character, random names by default, rude-name check, teacher can remove a name). Browsers ask the server for the latest state about once a second (works on school networks). Games are deleted after 12 hours.

| Game (mode) | Type |
|---|---|
| Bug Hunt (bughunt / bounty for own pace) | Whole class vs one bug |
| Fort Fight (fort) | Snowball or water balloon battle, teams option |
| Pixel Pictures (draw) | Draw and guess key words |
| Server Tycoon (tycoon) | Build a server business with answers |
| Cloud Climb (climb) | Climbing platformer |
| Paint Rush (paint) | Two-team painting platformer |
| Data Fishing (fish) | Fish, sell data for gems |
| Pin Point (geo) | Street View "where in the world" (no questions) |
| Class race / Class test (race) | Type Trek typing |
| Bumper Ball (bumper) | Kart football |
| Live lesson (lesson) | A full lesson pushed to pupils' screens, teacher-led or pupil pace, teacher reveals answers, help switches per pupil, marks downloadable |

- Questions come from the game question banks (about 3,000 questions, every GCSE and KS3 topic) through one shared topic picker.
- When a teacher hosts, they can tell a class "Lesson is live"; it shows on those pupils' home pages.
- Dotpath and Type Trek also work solo. Bumper Ball is solo on /play/.

---

## 7. Rewards: XP, badges, gems, Brittcoins

```mermaid
flowchart LR
  ACT[Pages, exams, code, Dotpath] --> XP[XP + badges on the account]
  GAME[Live game or live lesson] --> GEMS[Gems: in-game shop money, reset each game]
  GAME -->|end of game, signed-in only| BC[Brittcoins kept on the account]
  BC --> LOG[/coins/ log for admin/]
```

- **XP and badges**: earned on the account by signed-in pupils (35 computing badges).
- **Gems**: in-game money only, used in game shops. Never leave the game.
- **Brittcoins**: real reward kept on the account. Paid at game end: 10 + up to 90 by your score compared with the best (100 for winning team, 10 for solo, +10 personal best), 300 a day cap. Guests see a note that signed-in players earn them.
- Every award source is listed in `docs/brittcoins.md`.

---

## 8. Reports and notes

- Teachers see a **Report** button on every page (bug or idea, optional screenshot). Reports are saved in the shared table. Only the admin sees the list at `/admin/reports/` and ticks them done. Claude reads them through its own private link (GET /reports/claude on the reads API).
- Teacher page notes (highlights) are saved to a separate private notes repo.

---

## 9. Data and APIs in brief

Everything goes through one API. Every saving request needs a sign-in token; the server checks the role.

| Area | API paths | Stored |
|---|---|---|
| Sign-in and account | /login, /me, /nickname, /look, /xp, /code, /typing, /pin, /gift, /gifts/open, /buy | Users table: hidden ID, nickname, role, XP, badges, Brittcoins and log, code saves, Dotpath stars, typing progress. Records expire a year after last sign-in. No names or emails for pupils. Teacher emails only for pending sign-ups. |
| Teacher sign-up | /teacher/details, /admin/signups | Users table (pending teachers) |
| Timetable and SOW | /timetable | Teacher's user record |
| Saved built lessons | /lessons | Teacher's user record (also kept in the browser) |
| Classes and homework | /classes, /classes/new, join, leave, rename, delete, remove, invite, cojoin, unshare, live, hw/add, hw/del, hw/done | Games table, one item per class |
| Live games and lessons | /game/create, join, state, answer, next, names, pick, leave, lesson/*, /game/guest | Games table, deleted after 12 hours |
| Reports | /reports/..., /reports/pic, /reports/sheet, /reports/sheetlink, /reports/claude, /reports/claudelink | Games table |
| Brittcoin totals | /coins/summary | read from Users table |

Browser-only data: settings gear choices, guest name, draft lessons, Rapid Recall "already used" list, pupil timetable link before saving.

Outside services: Google sign-in (students: ID only), optional Google Drive upload for Slides (teacher's own Drive, nothing sent to the site), Google Classroom share link, Google Street View (Pin Point), Cloudflare Web Analytics (cookie-free), Amazon SES email forwarding.

---

## 10. Known gaps and inconsistencies

Things found while reading the code. Not fixed here.

**Menus and naming**
1. **My day menu button shows only for the admin**, but the page works for every teacher. Other teachers can only reach it through /classes/ or a link.
2. **/homework/ is not in the pupil menu.** Pupils reach it only from /join/ "Your classes".
3. **Names do not match across the site**: the menu says Learn / Practise but URLs are /study/ and /revise/; teacher menu says "Lessons" (/teach/) and "Games" (/play/host/), but the Host page breadcrumb says "Teach"; teacher menu "Library" is the same page as pupil "Learn".
4. **Two things called settings**: the gear (text size, colours) and /admin/ (the Admin page; it was /settings/ until 2026-12-12).
5. **Breadcrumbs**: /my-day/ and /classes/ have none; Rapid Recall's breadcrumb says Admin but it is also offered to every teacher as a timetable Activity.

**Lessons**
6. **Four kinds of lesson** with different looks and addresses: full lessons (/teach/lessons/...), ready-made lesson per sub topic (built from the bank on /teach/), built lessons (/teach/lesson/#d=... where the whole lesson is in the link), and the older /lessons/exam-skills/. Only 16 full lessons exist so far.
7. **Built lessons live in their link**: if the link is lost and the teacher was not signed in, the lesson is lost.

**Classes and timetable**
8. **Classes link to the timetable by class name.** Renaming one side breaks the link; a co-teacher must use the same name.
9. **Shared classes do not share the scheme position or lesson notes** (each teacher has their own timetable).
10. **One-off date changes** (a half day on one date) are only partly covered by "periods off".
11. **Pupil progress page has "Coming later" boxes**; lesson progress and homework marks are not tracked yet.

**Accounts and rewards**
12. **Under 13s cannot sign in**, so they cannot join classes or see homework. Parent role has no pages.
13. **Pupil sign-in is for personal accounts only** for now (school not keen), which limits classes and homework in school.
14. **Brittcoins have nothing to spend on yet**: the character page and nickname changes are switched off, and the shop items need them.
15. **Three reward types** (XP, gems, Brittcoins) may confuse pupils; gems in live lessons are planned but the cash-out choice screen is not built.
16. **Microsoft sign-in for teachers** is coded but switched off until an app ID is registered.

**Other**
17. **KS3 question sets** in games have no matching KS3 page links in some places (the game topic list carries KS3 topics without page URLs).
18. **Live game state is polled every second** by every browser; fine for a class, may cost more if many classes play at once.

---

## 11. Where things live in the repo

| What | Where |
|---|---|
| Page builder, menus (NAV, TNAV) | `build.py` |
| GCSE structure and content | `content/gcse.json`, `content/subtopics/`, `content/concepts/`, `content/questions.json` |
| KS3 | `content/ks3.json`, `content/ks3/` |
| Code lessons | `content/code-courses.json`, `content/code-*.json` |
| Game question banks | `content/games/` |
| Full lessons | `content/lessons/full/`, `full_lessons.py` |
| Sign-in switches | `content/auth.json` |
| Browser code | `assets/*.js` (site.js shared, game.js games, myday.js timetable and classes, classes.js pupils and homework, lesson.js Present) |
| API | `backend/api/index.mjs` (main), `classes.mjs`, `games.mjs`, `lesson.mjs`, one file per game |
| Decision log | `docs/handoff.md`, `docs/brittcoins.md` |
