# madebyzack

Computer Science for OCR GCSE (J277), live at madebyzack.co.uk.

- `content/gcse.json`: the course structure. Topics and sub topics follow the OCR J277 specification numbering, and each sub topic holds small concepts with their prerequisites ("needs").
- Each sub topic is one page at `/gcse/<topic>/<code>/`. Its sections come from `content/subtopics/<code>.html`. Under each section, the concepts that belong to it (picked by their `overview` field) are folded in as key points and key words, shown openly. All exam questions for a page sit together in Exam practice at the end.
- `content/concepts/<topic>.json`: key points, key words and exam questions for each concept. `content/pages/<topic>/<concept>.html` replaces the key points with hand-written content.
- Old small-page addresses (`/gcse/<topic>/<concept>/`) redirect to the right section of the sub topic page.
- `build.py`: turns the above into the website in `_site/` (run `python3 build.py`).
- Every push to `main` builds and publishes the site through GitHub Actions.
