# MadeByZack: notes for Claude

Site: madebyzack.co.uk (OCR GCSE J277 computer science revision + classroom quiz games), built by `build.py`, deployed by GitHub Actions to GitHub Pages. Backend: AWS Lambda in `backend/`.

- **Read `docs/handoff.md`** for the decisions made so far (only the sections relevant to your task).
- **Read `docs/design-rules.md`** before any visual change: one set of sizes (CSS variables in site.css), fewer boxes, one button system, the C menu bar.
- **Read `docs/game-rules.md`** before building or changing any game: what every game has and where, the shared parts to reuse, and the new-game checklist.
- Zack is a non-technical teacher: explain plainly and briefly.
- **Save credits:** short replies, read only the files you need, no subagents unless asked, small focused threads per area.
- **Standing rule:** merge PRs and put changes live without asking, unless Zack says not to. Before each push or merge, say in one line in chat what is being pushed or merged, then do it straight away (no waiting for a reply).
- Never use the → character. Keep pages calm, visual and SEN friendly. Games should look like one family.
- This repo is public: never commit secrets, account IDs or personal data.
- When you learn something new and lasting, add a dated line to the matching section of `docs/handoff.md`.
- **"apply gemini inbox"** (Zack's Gemini workflow, see `docs/gemini/`): `python3 tools/gemini.py apply /mnt/project-files/gemini/inbox --check`, then without `--check`; review the diff quickly (secrets, → arrows, obvious breakage), run `python3 build.py` (and the backend `node backend/api/test-*.mjs` if backend changed), PR + merge. Then refresh the pack: `python3 tools/gemini.py bundle /mnt/project-files/gemini/pack` and re-zip it to `/mnt/project-files/gemini/gemini-pack.zip`. If a FIND fails, give Zack the exact message to paste back to Gemini.
