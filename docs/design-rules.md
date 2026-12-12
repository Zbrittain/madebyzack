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
