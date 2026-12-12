# MadeByZack design rules

Agreed with Zack on 2026-12-12 (thread "Make the site look more professional", look C "Colour band").
Check every new page, change and game against this list. The sizes live as CSS variables at the top of
`assets/site.css`. Use the variables; never type a new number.

## The sizes (tokens)

| What | Variables | Values |
|---|---|---|
| Corners | `--r-xs` tiny bits, `--r-s` buttons, inputs, chips, small tiles, `--r` cards, panels, pop-ups | 4px, 8px, 14px (plus 50% for round avatars and dots) |
| Shadows | `--sh-1` things that lift on hover, `--sh-2` things that float (pop-ups, menus) | one small, one large. Nothing else gets a shadow |
| Text | `--fs-xs` `--fs-s` `--fs-m` `--fs-l` `--fs-xl` `--fs-2xl` `--fs-3xl` | .8, .9, 1, 1.15, 1.4, 2, 2.4rem (rem, so the text-size setting still works) |
| Spacing | `--sp-1` to `--sp-7` | 4, 8, 12, 16, 24, 32, 48px |
| Buttons | `--btn-h`, `--btn-h-s` | 44px normal, 36px small |
| Lines | `1px solid var(--line)` | no coloured 2px outlines for grouping |

## The rules

1. **One small set of sizes.** Only the tokens above: corners, shadows, text sizes, spacing, button heights.
2. **Fewer boxes.** Group with space and headings. A box (card) is only for something you can pick or press (a game, a lesson, a topic). Text, headings, lists and path bars are not boxed.
3. **One button system.** Main (filled purple), normal (outlined) and quiet (text only), in two sizes. At most one main button per screen. The same word for the same action everywhere (Present, Open, Back, Next, Close).
4. **Same place, same job.** Back top left, page actions top right, Next bottom right, Close top right of a pop-up.
5. **Every page answers three questions:** where am I (the page title matches the menu word), what can I do, what's next.
6. **Nothing jumps on click.** Buttons and panels keep their size; reserve the space before content loads.
7. **Never colour alone.** Every colour meaning also has an icon or a word.
8. **No dead ends.** Empty, loading and error states always say the next step, with a button. Guests always get a way forward.
9. **One look per kind of card.** A game card looks the same everywhere it appears; so does a lesson card and a topic card.
10. **Test before it goes live:** largest text size, phone width, dark mode, reduced motion.
11. **Calm motion.** Game pictures and tiles animate on hover only (Zack, 2026-12-12), and never when reduced motion is on.
12. **No text tables (Zack, 2026-12-12).** Never show features, options or comparisons as a table or a bulleted list of text. Use a row of icons with short words, cards for things you can pick, simple bars, or numbered steps instead.
13. **Data tables only for real data** (marks, results, scores). A few columns, no heavy borders (1px grey lines between rows only), and they must fit the screen with no sideways scroll. On a phone, drop or stack the least useful columns.
14. **No dead white space.** Every page fills its width sensibly; a half-empty area gets a useful item, a picture or a tighter layout, never a big blank.

Rules 15 to 32 and the word list were added on 2026-12-12 from the consistency research and the full site test (report: project files research/Keeping a teaching site consistent.md).

15. **Keyboard first.** Everything works with Tab, Enter, Space and Escape. The focus ring always shows and is never hidden under the purple bar or the phone bottom bar (WCAG 2.2, 2.4.11). "Skip to content" sits above the bar.
16. **Big enough to tap.** Every control is at least 24 x 24 px, main actions 44 px. Nothing important sits under a fixed bar.
17. **Contrast in every theme.** Text 4.5 to 1, icons, lines and focus rings 3 to 1, in light, dark and high contrast. Check dark mode whenever you add a colour.
18. **Say what you show.** A button's spoken name starts with its visible words. Icon-only buttons have an `aria-label` and a hover label (`.has-tip`).
19. **Phone to projector.** No sideways scroll at 320 px. On a projector (1920 px) nothing sits tiny in a corner: Present, live lessons, results and summaries grow to fill the screen.
20. **Motion obeys both switches.** The site's Reduce motion setting and the device's own setting (`prefers-reduced-motion`). Nothing moves for more than 5 seconds without a way to pause it.
21. **Calm classroom.** The projected screen never shows pupil names unless the teacher picks one to show. No ranking in lessons or homework. Podiums and leaderboards only in games, only for pupils who scored, and never the bottom of the table.
22. **Right and wrong.** Always an icon, a word and a colour. Feedback gives the answer, why it is right and what to do next. It never comments on the pupil.
23. **Drag is never the only way.** Anything you can drag can also be done by tapping or with buttons (WCAG 2.5.7).
24. **Plain instructions.** Instruction sentences are 25 words or fewer, with no idioms. Use the words in the word list below, the same word for the same thing everywhere.
25. **Timers off by default** in lessons and homework. The teacher can pause, extend or turn them off. Games may use timers.
26. **Easy-read font** is its name. Never "dyslexia font" (research shows no reading gain; it is a comfort choice).
27. **Help in the same place.** "Report a problem" sits in the same place on every page, for pupils and teachers (WCAG 3.2.6).
28. **Private by default.** No calls to other websites except the approved fonts. Collect only fields on the approved list. Names stay off the board unless the teacher turns them on.
29. **Ask before adding a part or a menu item.** Does something already do this? Will it be used in two or more places? Does it use only tokens? Is it written up in this file in the same PR? If any answer is no, reuse what exists.
30. **Checks that fail the build** (to build): a count of colours, text sizes, corners and shadows in site.css that may never go up; a no-sideways-scroll test at 320 and 390 px; an axe scan of one page per template; a dark-mode contrast check. Until then, run the full test rig (thread "Make the site look more professional", 2026-12-12) before big changes.
31. **Every page is one of six templates.** Hub (a few big choices), List (cards to pick, with filters in one row), Reader (topic, lesson notes, code lesson: one column, "On this page" beside it), Tool or wizard (one step per screen, Back and Next), Dashboard (today's things first, no empty boxes), Full screen (Present and games). A new page picks one; it does not invent a seventh.
32. **Print.** Every paper, worksheet and reading page has a clean A4 print: black on white, no menus, no buttons, page numbers.

## Word list (same word, same thing)

Use these words on every page, button and help line. Pupils: Learn, Practise, Play, Code, Homework, Join. Teachers: My day, Lessons, Classes, Games, Library. Actions: Present (show on the board), Host (start a live game or lesson with a join code), Set (give as homework), Open, Start, Next, Back, Close, Check, Show answer, Print, Save. Things: lesson, paper (full exam paper), topic test, homework, class, join code, Gems (in-game points), Brittcoins (saved coins). Never mix: "Fast Four" is now "Rapid Recall"; "Teach" is now "Lessons"; "Revise" is now "Practise".

## Zack's standing rules (still apply)

- Never the arrow character (use the line arrow icon). One line-icon style (`icons.py`).
- No scroll bars inside pop-ups or panels; no awkward empty space; no button or chip rows wrapping onto two lines.
- No yellow or gold teacher boxes; use a plain toolbar.
- EAL and SEN first: plain words, big targets, calm pages.

## The menu (look C, "Colour band")

- Deep purple bar (`#3b2370`) with white logo and tabs; the current tab is a white block with purple text.
- Tabs: icon beside word, all the same width. Pupils: Learn, Practise, Play, Code.
- Signed-in teachers get a Pupil / Teacher switch in the bar; Teacher shows My day (admins), Lessons, Classes, Games, Library.
- Search, text size (Aa) and the account picture sit on the right.
- Phones: slim purple bar on top, the tabs along the bottom of the screen.
- The path under the bar is slim text (no boxes); Back sits at its left.
- When the row doesn't fit, the search box becomes a button first, then the tabs move to a bar along the bottom (site.js adds `.tiny`, then `.compact`). Fixed bottom things use `var(--navb)` so they sit above that bar.
- The header id is `mbzbar` (`sitebar` is the admin banner in sitecfg.js).

## Full-screen exception

Present and the games run full screen with no site bar. Their top bar holds the label, timer and the shared corner icons (Full screen, Settings, Exit, icon only with hover labels); Back sits bottom left and Next bottom right.

## Colours for lesson parts

Lesson Builder adds `--kind-starter`, `--kind-learn`, `--kind-activity`, `--kind-task`, `--kind-check` to the token block (always with a word and an icon).
