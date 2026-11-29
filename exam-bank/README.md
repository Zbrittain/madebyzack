# Exam question bank (drafts)

Questions for the future exam builder. **Nothing here is shown on the website** (build.py doesn't read this folder).

- `question-writer-instructions.md`: the brief and file format used to write new questions in a separate chat.
- `batches/<sub topic>-batch<N>.json`: batches as they come back, all `"status": "draft"` until Zack approves them.
- `batches/<sub topic>-batch<N>-review.md`: what was checked, repeats of existing questions, and suggested fixes.
- `check_batch.py`: checks a batch's format and lists questions worded like existing ones:
  `python3 exam-bank/check_batch.py exam-bank/batches/1.1.1-batch1.json existing-1.1.1.json`
