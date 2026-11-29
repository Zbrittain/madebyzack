# madebyzack

Computer Science for OCR GCSE (J277), live at madebyzack.co.uk.

- `content/gcse.json`: the course structure. Topics and sub topics follow the OCR J277 specification numbering, and each sub topic holds small concept pages with their prerequisites ("needs") and planned activities.
- `content/pages/<topic>/<concept>.html`: written content for a concept page. Pages without a file show "This page is being written".
- `build.py`: turns the above into the website in `_site/` (run `python3 build.py`).
- Every push to `main` builds and publishes the site through GitHub Actions.
