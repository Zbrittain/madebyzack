# Writing a full lesson (for Gemini)

Zack asks: "Write the full lesson for 1.4.1 lesson 1" (or similar). You answer with ONE new file:

```
===== FILE: content/lessons/full/1.4.1-1.json =====
{ ...the lesson... }
===== END FILE =====
```

The site turns it into a lesson page (/teach/lessons/1.4.1/1/), teaching slides (PowerPoint, opens in Google Slides, teacher notes in the speaker notes), a student worksheet and a worksheet with answers. You only write the JSON. A complete example is `content/lessons/full/1.3.1-1.json` (in bundle 09): copy its shape exactly.

## The lesson shape (Zack's)

A 50 minute lesson: Rapid Recall starter (4 quick questions on LAST lesson), what we are learning, 3 key words (one is the focus word), then explain + Try it + task, 3 to 6 times. Every task has three levels: Bronze (get going), Silver (build up), Gold (stretch, exam style). Every question has a model answer and a hint. Then an exit ticket and links to MadeByZack activities.

## Fields

- `sub` OCR sub topic code, e.g. "1.4.1". `n` lesson number in that sub topic (1, 2, 3...). File name is `<sub>-<n>.json`.
- `title` short, plain. `minutes` 50. `icon` one icon name from icons.py (e.g. "network", "shield", "cpu").
- `aim` one sentence: "To know ...". `success` three strings starting "Bronze: I can ...", "Silver: I can ...", "Gold: I can ...".
- `teacher` notes for the start of the lesson (go into the PowerPoint speaker notes and a teacher-only box).
- `fastfour`: `{"from": "<last lesson's sub topic>", "questions": [4 x {"q", "a", "wrong": [3 believable wrong answers, about as long as a], "why"}]}`.
- `keywords`: exactly 3 x `{"word", "def", "icon"}`. Exactly one has `"focus": true` plus `"example"` and `"not"` (a common mix-up).
- `parts`: 1 to 6 (3 to 6 to fill 50 minutes), each:
  - `title`, `icon`
  - `explain`: a list of blocks, keep the text SHORT and visual (aim for 1 big block + 1 small one):
    - `{"type": "compare", "cols": [{"title", "icon", "points": [...]}, ...]}` 2 or 3 columns. Start a point with "Good: " or "Bad: " to show a green tick or red cross.
    - `{"type": "cards", "items": [{"icon", "title", "text"}, ...]}` 3 to 5 cards, one short sentence each.
    - `{"type": "steps", "items": ["...", "..."]}` 3 or 4 numbered steps.
    - `{"type": "text", "text": "..."}` one or two sentences, e.g. an exam tip. May use `<b>` only.
  - `try` (optional but wanted): a live activity from the sub topic page: `{"embed": "<section id>", "part": "t1", "label": "..."}`. The section id is the section's heading in lower case with spaces as dashes (e.g. heading "LANs and WANs" is "lans-and-wans"); "t1" is that section's first Try it, "t2" the second. Only use sections that exist in `content/subtopics/<sub>.html` (bundle 07) and have a Try it.
  - `teacher`: what to say, what to ask, common mistakes.
  - `task`: `{"title", "levels": [3 x {"q": [1 to 3 x {"q", "lines", "answer", "hint"}]}]}`. `lines` = answer lines (1 to 5). Gold should be an exam-style question (e.g. "Justify your choice", "Explain two ...") with the marks in the answer, e.g. "(1 mark)".
- `exit`: 3 x `{"q", "a"}` quick questions.
- `play`: 2 or 3 x `{"label", "href", "icon", "text"}`. `href` "sub" = the sub topic's revision page; other useful links: "/play/host/" (host a quiz game), "/revise/" (exam builder), "/code/" (code editor).

## Rules

- Accurate to OCR J277, real exam depth, UK English, short sentences (SEN friendly). Never use the arrow character.
- Plain text only in strings (no HTML), except `<b>` in text blocks.
- Do not copy real OCR exam questions.
- Check your JSON is valid (commas, quotes). The build stops and names the file if anything is missing.
