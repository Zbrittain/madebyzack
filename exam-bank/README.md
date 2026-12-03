# Exam question bank (drafts)

Questions for the future exam builder. **Nothing here is shown on the website** (build.py doesn't read this folder).

- `question-writer-instructions.md`: the brief and file format used to write new questions in a separate chat.
- `batches/<sub topic>-batch<N>.json`: batches as they come back, all `"status": "draft"` until Zack approves them.
- `batches/<sub topic>-batch<N>-review.md`: what was checked, repeats of existing questions, and suggested fixes.
- `check_batch.py`: checks a batch's format and lists questions worded like existing ones:
  `python3 exam-bank/check_batch.py exam-bank/batches/1.1.1-batch1.json existing-1.1.1.json`
- `export_existing.py`: writes `existing-<sub topic>.json` files listing the questions already on the site. Run it again after questions change:
  `python3 exam-bank/export_existing.py /mnt/project-files/exam-bank/existing/`

## Adding a checked batch to the site

`python3 exam-bank/add_batch.py exam-bank/batches/<batch>.json --skip <ids of repeats>` adds the questions (with their hints) to content/questions.json, so they show on the topic page and in Revise. Then run `export_existing.py` so the next batch avoids them.
