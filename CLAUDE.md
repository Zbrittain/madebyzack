# MadeByZack: notes for Claude

Site: madebyzack.co.uk (OCR GCSE J277 computer science revision + classroom quiz games), built by `build.py`, deployed by GitHub Actions to GitHub Pages. Backend: AWS Lambda in `backend/`.

- **Read `docs/handoff.md`** for the decisions made so far (only the sections relevant to your task).
- Zack is a non-technical teacher: explain plainly and briefly.
- **Save credits:** short replies, read only the files you need, no subagents unless asked, small focused threads per area.
- **Standing rule:** merge PRs and put changes live without asking, unless Zack says not to. Before each push or merge, say in one line in chat what is being pushed or merged, then do it straight away (no waiting for a reply).
- Never use the → character. Keep pages calm, visual and SEN friendly. Games should look like one family.
- This repo is public: never commit secrets, account IDs or personal data.
- When you learn something new and lasting, add a dated line to the matching section of `docs/handoff.md`.
- Gemini workflow (docs/gemini/, tools/gemini.py, tools/push-gemini.*) was dropped by Zack on 2026-12-11: unused, don't suggest it.
