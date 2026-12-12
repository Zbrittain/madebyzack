# Brittcoins: every place they are given out or spent

Keep this list up to date whenever a new way to earn or spend Brittcoins is added (Zack, 2026-12-09: "keep a log of where
brittcoins are awarded so that purchases/rewards can be kept balanced").

Amounts live in `backend/api/catalog.json` ("xp"); the rules are in `backend/api/rewards.mjs`. Only signed-in accounts earn
(guests never do). Teachers have near-unlimited Brittcoins and are left out of the log.

## Ways to earn

| Source (log name) | Amount | Limits | Where it happens |
|---|---|---|---|
| Game prize (`prize:<mode>`) | Since 2026-12-11: 10 + 90 x (your main score / the best score in that game), rounded to 5, so the best player gets 100 and every game pays the same however big its numbers are. +10 personal best bonus when you beat your own best in that game (`gbest` on the record). Winning team in Paint Rush / Fort Fight Teams, and the whole class when Bug Hunt (teacher-led) beats the bug: 100 each. A game with only 1 player: 10. (Before: by place, 100 for 1st down to 10 for last.) | Once per game; 300 a day in total from game prizes | `games.mjs` `prize()` pays when a signed-in player first sees the game-over screen; `rewards.mjs` `prizeFor` / `gamePrize`. Shown in a gold banner (`game.js` `prizeNote`). Guests see "Signed-in players earn Brittcoins for playing games." |
| Live lesson (`prize:lesson`) | Same as a game prize, ranked by the Gems earned in the lesson (10 Gems per activity that marks itself + 2 per right answer first time; leaving the page costs 5 Gems). Gems never leave the lesson. | Once per lesson; shares the 300 a day game cap | `lesson.mjs`, paid by `games.mjs` `prize()` |
| Visiting on a new day (`daily`) | 5 | Once a day (UK time) | `rewards.mjs` `touchDay` |
| 3 days in a row (`streak`) | 15 | Every 3rd day of a streak | `rewards.mjs` `touchDay` |
| Reading a topic page (`page`) | 10 | Once per page | `avatar.js` (scroll 85% + 20 s) |
| Opening mark schemes (`exam`) | 0 | Counts for badges only | `avatar.js` |
| Code Bot stars (`code`) | 3 per new star | 60 a day | `codebot.js` |
| Teacher gift badge (`gift`) | 25 | Max 20 waiting gifts | `/gift` then `/gifts/open` |
| Games, old rule (`game`) | Was 5 + 2 per right answer (max 25, 75 a day) | Replaced by game prizes on 2026-12-09; now 0, badges only | `mbz:game` event |

## Ways to spend

Shop items in `catalog.json` "items" (price is the 3rd value). Hats, pets, gadgets etc. Logged as `buy:<type>`.

Since 2026-12-12 (stage 4) the shop lives inside the character maker on /character/: the Top tab has a Shop part (patterned and special tops; stripy, zip jacket and rugby tops now cost 80 to 120, free clothes stay plain) and Extras > Shop has hats, glasses and gadgets. Every tile shows its price, "Yours" or the badge that unlocks it; tap to try on, then Buy. Pets are hidden (parked). Rules: looks only, no real money, no luck boxes, nothing expires, no trading.

## The log

- Each student record keeps `earned` (total by source), `spentOn` (total by item type) and `log` (last 40 lines:
  `[unix seconds, source, amount, ref]`, negative = spent).
- Teachers see it all added up at **/coins/** (link on /reports/ and the teacher's /account/ page), from
  `POST /coins/summary` (`rewards.mjs` `coinSummary`). Brittcoins earned before 2026-12-09 show as "before the log started".
