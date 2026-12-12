# MadeByZack game rules

One page of rules for every game, so all games feel like one family and new games reuse what exists.
Read this before building or changing any game. Site-wide sizes, buttons and page rules are in
[design-rules.md](design-rules.md); this page only adds what is special to games. The history behind each
rule is in [handoff.md](handoff.md) ("Live quiz games" and each game's own section).

Agreed with Zack over the game UI review rounds 1 to 4 (December 2026). When Zack agrees a new game rule,
add it here in the same change.

## 1. The big rules

1. **Reuse, don't fork.** Every hosted game runs inside the shared shell (`assets/game.js` + `game.css`). A new
   game adds its own play area and nothing else. If a shared part doesn't fit, improve the shared part.
2. **Same thing, same place, same words** in every game (see section 2).
3. **EAL and SEN first.** Plain short words, icons beside words, big targets, calm motion, never colour alone.
4. **Fits the screen.** No scroll bars anywhere, no dead empty space, nothing cut off. Works at half a
   laptop screen and in full screen.
5. **Never split a row of buttons over two lines.** Shorten the words (numbers only where the label names
   the unit) or let the buttons shrink.
6. **One message at a time.** A pop-up, toast or step hint never overlaps another.
7. **Original only.** Our own names, art and ideas. Never the look or characters of another game.
8. **Never the arrow character.** Use the line arrow icon.
9. **No text tables.** Results and scores may use a slim data table (few columns, 1px row lines, no sideways scroll). Rules, options and features never go in a table or a list of text: use icons with short words or numbered steps.

## 2. What every game has, in the same place

**Game picker tile:** same-size tile, animated scene (hover only), kind, name, one short line, tags.

**Teacher setup screen**, in this order:
- Game banner, then the game's own first step (quiz games: the shared topic picker).
- "Game": game length, then "Each right answer gives" gems or energy (quick buttons or any number to 99999), then the game's own switches.
- "Joining and the end": time to pick a character, pupils' names (Random / typed), pupils' end screen (Podium / Look at the board tiles).
- "Stop looking up answers": Full screen only, Blur when the mouse leaves, Show only under the mouse, No copying.
- "Penalties for leaving the game": wait before answering again, 0 points next answer, take them out of the game.
- "Time limit": time to answer each question (quiz games).
- Every section and option has an icon and a short one-line name. Long explanations go in the "i" pop-up.

**Lobby:** 3 numbered join steps, the code in big boxes, Read it out, How to play card, one big Start.

**How to play slides** before every hosted game: fill the whole game area, 3 or 4 picture steps. Only the
teacher can skip ("Skip for everyone"). The last 3 seconds are the big 3, 2, 1 (no separate countdown).

**Pupil play screen:**
- Top row, left to right: "You are NAME", energy (if the game has it), the game's own score, gems, then time left, Full screen, How to play, Exit.
- Gems sit right after the player's name area, in the same spot in every game.
- Thin time bar along the very top (green, amber in the last minute, red in the last 30 seconds).
- Question card on the right in energy games, with Read aloud and keys 1 to 4.
- When energy or gems go down, a red "-4" drops off that pill.
- Shops and upgrade panels: Up/Down buttons and arrow keys, never a scroll bar.

**Teacher board:**
- Top row: game name, big join pill (address + code), time (click it for +1 minute), player count, Full screen, Exit.
- All teacher buttons (powers, Back to my game, End game) sit in one "Teacher controls" bar along the bottom, as tiles with icons, explanations behind one "i".

**Exit** always asks first. **The end** is always the shared podium, then results.

## 3. Words and money

- **Gems** = shop money inside a game (resets every game). Flat teal gem icon. Never "coins", "bytes", "bits" or "points" for shop money.
- **Energy** = what you spend to move or act. Lightning bolt icon.
- **Score** = whatever wins that game (points, data sold, % painted, height). It is not gems.
- **Brittcoins** = real rewards kept on the account, paid at the end by place. Every source is listed in [brittcoins.md](brittcoins.md).
- Wrong answers never take anything away. No "XP" wording anywhere.
- Computer players are always called **Bob**.
- On screens the address is written **MadeByZack.co.uk/play**.

## 4. Fair play and safety (same in every game)

- Guests can join without signing in; teachers sign in to host.
- Names: random word pairs by default; typed names go through the server rude-word check.
- The teacher removes a pupil by clicking their name twice. Removed twice = out.
- Full screen gate, blur, hover-only and no-copy switches come from the shared setup, never per game.
- Free text from pupils (guesses, names) is always checked on the server before anyone else sees it.

## 5. Shared parts to reuse

| You need | Use this | Where |
|---|---|---|
| A new hosted game | A mode file with the same routes as the others, added to the router | `backend/api/<mode>.mjs`, `games.mjs` |
| Pupil / board screens | `MBZ_<GAME>.student(s, H)` / `.host(s, H)` with the shell's helpers `H` | `assets/<game>.js` |
| A solo game | `window.MBZ_SHELL` (role "solo") | `game.js` |
| Topic picker | `topicsCard()` + `mountTopics()` | `game.js` |
| Setup switches, chips, info pop-ups | `tog()`, `seg()`, `info()`, `pickOpt()` | `game.js` |
| Gems or energy per right answer | `perCard(key, kind, default, chips, note)` | `game.js` |
| Setup icons | add to the icon map in `tidySetup()` | `game.js` |
| Corner buttons (Full screen, How to play, Exit) | automatic: `placeCtrl()`; never add your own | `game.js` |
| How to play steps and slides | add the game to `HOW` and `SLIDES`; scene in `gamecards.js` | `game.js`, `assets/gamecards.js` |
| Teacher power buttons | add the button to the `PT` table; `tidyBoard()` moves it to the control bar | `game.js` |
| Time: start delay, skip, +1 minute | automatic if the mode uses `startAt` / `endsAt` | `games.mjs` |
| Question card, answers, Read aloud | `H.answersHTML()`, shared question guard and clock | `game.js` |
| Characters and faces | `H.face()`, `H.nameHTML()`, crew grid | `assets/avatar.js`, `crew.mjs` |
| Effects (float text, sparkle, fly, bump) | `window.MBZFX` | `assets/fx.js` |
| "It went down" signal | `MBZFX.track(key, value, element)` wherever energy or gems are shown | `fx.js` |
| End podium and Brittcoin prizes | automatic: add the mode's score to the `SCORE` map | `podium.mjs`, `games.mjs` |
| Join code, lobby, names, kick | automatic from the shell | `game.js`, `names.mjs` |
| Game CSS | classes start with `g-` (shared) or the game's own prefix; site class names clash | `game.css` |

## 6. Checklist for a new or changed game

- [ ] Uses the shell and every shared part in section 5 (no copies of them).
- [ ] Setup screen has the standard sections in the standard order, icons on everything, no wrapped rows.
- [ ] How to play steps written (3 or 4, one short sentence each) with a scene.
- [ ] Top row matches section 2; gems, energy and time in the standard places.
- [ ] Teacher buttons are in the control bar with icons.
- [ ] Ends with the podium; score added to the podium and to `docs/brittcoins.md` if it pays anything new.
- [ ] Works for guests, with Bobs or small classes, and with 30 pupils.
- [ ] Checked at 1024, 1366 and 1920 wide, in full screen, at the largest text size, in dark mode and with reduced motion.
- [ ] No scroll bars, no overlap, no empty gaps, nothing off screen.
- [ ] Backend tests pass (`for t in backend/api/test*.mjs; do node $t; done`).
- [ ] A dated line added to `docs/handoff.md`, and this page updated if a rule changed.
