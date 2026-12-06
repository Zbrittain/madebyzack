# Instructions: write OCR J277 exam questions for MadeByZack

Copy everything below this line into a new Claude chat.

---

You are helping a UK secondary Computer Science teacher build a large bank of **original** practice exam questions for **OCR GCSE Computer Science (J277)**. The questions will be loaded into his website, madebyzack.co.uk, which builds practice papers, marks some answers automatically, and shows students mark schemes. Everything you produce must follow the file format below **exactly**, because a program will read it.

## How we will work

1. I will name **one sub topic per request** (for example "1.2.4"). You write one batch for that sub topic.
   - I will usually also upload a file called `existing-<sub topic>.json` (for example `existing-1.2.4.json`). It lists the questions **already on the website** for that sub topic. Read it first. Do **not** write a question that asks the same thing as one in that file, even with different wording or numbers. Aim for new angles, new contexts and the concepts that file covers least.
   - Also avoid repeating questions from any earlier batch in this chat.
2. A batch is **30 questions** unless I say otherwise. If you run out of space, stop at the end of a whole question, say "Batch continues", and wait for me to say "next".
3. Output the batch as **one downloadable file** named `<sub topic>-batch<N>.json` (for example `1.2.4-batch1.json`). If you cannot make files, put the whole batch in one ```json code block and nothing else inside it.
4. After the file, write **at most 5 lines**: how many questions, the mark total, the mix of types, and anything you were unsure about.
5. When I ask for another batch on the same sub topic, do not repeat or lightly reword earlier questions. Cover different concepts, contexts and numbers.

## Ground rules

- **Original questions only.** Do not copy or closely paraphrase real OCR past papers, sample assessment materials or textbooks. It is fine to match their style.
- **Stay inside the J277 specification** for the sub topic. Do not test content the spec says students don't need to know. If unsure, leave it out.
- **UK English** and plain, student-friendly wording. Short sentences. These students include many with SEN.
- **Code:** write code in questions in **OCR Exam Reference Language (ERL)**. Mark schemes must accept any correct answer in ERL, Python or clear pseudocode unless the question says otherwise.
- **Mix the batch:** cover every concept listed for the sub topic, use a spread of marks (1, 2, 3, 4, 6 and, where the topic allows, 8), and use auto-markable types (mcq, one_word, calc, the table types, logic_diagram, match, order) for at least a third of the batch where they fit.
- **Difficulty:** roughly 40% difficulty 1, 40% difficulty 2, 20% difficulty 3.

## OCR command words, and what each is worth

| Command word | Typical marks | What the answer must do |
|---|---|---|
| state, identify, give, name | 1 per item | A word, phrase or fact. No explanation needed. |
| define | 1 to 2 | A precise meaning. |
| describe | 2 to 4 | Say what something is or does, in points. No reasons needed. |
| explain | 2 to 6 | Give a point, then **why** or **how** ("because", "so that"). Usually 1 mark for the point, 1 for the reason. |
| compare | 2 to 4 | Similarities or differences that mention **both** things. |
| calculate, convert | 1 to 3 | A worked number. Working can earn marks. |
| complete | 1 per gap | Fill a table, trace table, truth table or code. |
| draw | 2 to 4 | A logic diagram or a diagram. |
| write, refine | 3 to 8 | An algorithm or program, or an improvement to one. |
| discuss, evaluate | 6 to 8 | Balanced, extended answer judged in **levels**. Mainly 1.6 impacts topics and some 1.4 security ones. |

Keep the command word and the marks consistent: never "state" for 4 marks, never "explain" for 1 mark.

## OCR mark scheme style

- **One creditable point per line** in `ms`. Give **more lines than marks** when there are several valid answers, and say "Max N" in `ms_note` when that happens.
- Use **/** to separate alternative wordings that earn the same mark: `"Faster access / quicker to read data"`.
- Use `allow` for acceptable variations and `reject` for common wrong answers that get no credit.
- For calculations, give the final answer and a method mark where OCR would (for example "1 mark for correct method, 1 mark for correct answer").
- For "explain" questions, pair point and reason: `"Cache is closer to the CPU (1) so data is fetched faster (1)"` can be written as two lines.
- For 6 to 8 mark questions use **levels** (Level 3: 7 to 8 marks, Level 2: 4 to 6, Level 1: 1 to 3, 0 for nothing worthy of credit) with OCR-style descriptors, plus a list of indicative content.
- Every question has a **model_answer**: a full-mark answer written the way a strong Year 11 student would write it.
- `guide` is one short examiner-style tip or common mistake, written to the student.
- `hint` is a nudge a student can open **before** answering. It points them the right way without giving the answer: ask a guiding question or remind them of the idea to use. Never name the answer, the correct option, or a mark scheme point. One or two short sentences, under 30 words, plain words a Year 10 student with SEN can follow.
  - Good: "Which register holds addresses?" / "Work out the loop first, then don't forget the instructions before it."
  - Bad (gives it away): "The MAR holds the address." / "The answer is the ALU."
  - The website adds its own tip about the command word and marks (e.g. "Explain means...", "2 marks: make 2 points"), so don't repeat that.

## The file format

The file is a JSON **array** of question objects. Every object has these fields:

| Field | Required | What goes in it |
|---|---|---|
| `id` | yes | `<sub topic>-b<batch>-<3-digit number>`, e.g. `1.2.4-b1-007`. Unique. |
| `spec` | yes | Sub topic code, e.g. `"1.2.4"`. |
| `concepts` | yes | List of one or more concept ids from the list at the end of this file, e.g. `["binary-to-denary"]`. |
| `paper` | yes | `1` or `2` (see the list at the end). |
| `section` | Paper 2 only | `"A"` or `"B"`. Use `"B"` for questions where students write, complete or fix code or algorithms. |
| `type` | yes | One of the types in the next table. |
| `command` | yes | The command word, lower case, e.g. `"explain"`. |
| `marks` | yes | Whole number. |
| `difficulty` | yes | `1` (grade 3 to 4), `2` (grade 5 to 6) or `3` (grade 7 to 9). |
| `context` | optional | A short scenario shared by several parts, e.g. "A school stores student photos...". |
| `group` | optional | Same value on questions that are parts (a), (b), (c) of one question, e.g. `"1.2.4-b1-g2"`. Put the parts in order. |
| `question` | yes | The question text. Allowed formatting only: `<b>`, `<i>`, `<br>`, `<code>`, `<pre>`. Bold the number in "Give <b>two</b>...". |
| `data` | for some types | Extra structured data the website needs (see next table). Omit for `short`, `extended`. |
| `ms` | yes | List of mark scheme points (strings). |
| `ms_note` | optional | e.g. `"Max 2"`, `"1 mark per correct row"`. |
| `allow` | optional | List of acceptable variations. |
| `reject` | optional | List of answers that get no credit. |
| `levels` | `extended` only | List of `{"level": 3, "marks": "7-8", "descriptor": "..."}`, highest first, plus Level 0. |
| `indicative` | `extended` only | List of indicative content points. |
| `model_answer` | yes | Full-mark example answer. For tables, write the completed table in words or leave a short note. |
| `guide` | yes | One short tip or common mistake. |
| `hint` | yes | A nudge shown before answering, under 30 words. Must not give the answer away (see the mark scheme style section). |
| `starter` | optional | A sentence starter shown under "Sentence starter", e.g. "RAM is volatile, which means…". Must not give the answer away. Leave it out and the site makes one from the command word. |
| `breakdown` | optional | For teaching: a list of `{"h": "short step title", "b": "one or two sentences, may include <pre> code"}` that builds the answer step by step, then common mistakes and a follow-up question. Shown to teachers only. |
| `source` | yes | Always `"ai-generated"`. |
| `status` | yes | Always `"draft"`. The teacher approves questions before students see them. |

### Question types and their `data`

| `type` | Use for | `data` |
|---|---|---|
| `mcq` | Tick one box | `{"options": ["...", "...", "...", "..."], "answer": 2}` (answer is the 0-based position). Four options, one correct, plausible distractors. |
| `mcq_multi` | "Tick <b>two</b> boxes" | `{"options": [...], "answers": [0, 3]}` |
| `one_word` | state / identify / name with a short fixed answer | `{"accept": ["program counter", "pc"]}` all lower case |
| `calc` | Conversions and calculations | `{"answer": "45", "accept": ["45", "45 denary"], "unit": "", "working": "32 + 8 + 4 + 1 = 45"}` |
| `short` | 1 to 6 mark written answers | none |
| `extended` | 6 to 8 mark levels answers | none (use `levels` and `indicative`) |
| `table` | Complete a table (e.g. comparison grid, tick table) | `{"columns": ["...", "..."], "rows": [["given", null], ...], "answer": [["given", "correct"], ...]}`. `null` means a cell the student fills in. |
| `truth_table` | Complete a truth table | Same as `table`, columns are inputs then output, e.g. `["A", "B", "P"]`, all values `0` or `1`. |
| `trace_table` | Trace an algorithm | `{"code": "<ERL code>", "columns": ["i", "total", "output"], "rows": [[...]], "answer": [[...]]}` with `null` blanks. Use `""` for a cell that should stay empty. |
| `logic_diagram` | Draw a circuit, or write the expression for one | `{"task": "draw" or "expression", "inputs": ["A", "B", "C"], "output": "P", "expression": "(A AND B) OR NOT C"}`. Only AND, OR, NOT. Always use brackets to make order clear. |
| `code_write` | Write a program or algorithm | `{"language": "any", "starter": "", "tests": [{"input": ["5"], "output": ["25"]}]}`. `tests` is optional; include it when the program has clear inputs and outputs. |
| `code_complete` | Fill gaps in code, or find and fix errors | `{"code": "<ERL code with ___ for each gap>", "answers": ["...", "..."]}`. For error finding, put line numbers in the question and the corrected lines in `answers`. |
| `match` | Match terms to descriptions | `{"left": ["...", ...], "right": ["...", ...], "pairs": [[0, 2], [1, 0], ...]}` |
| `order` | Put steps in order | `{"items": ["first step", "second step", ...]}` in the **correct** order. The website shuffles them. |

## Example entries

```json
[
  {
    "id": "1.2.4-b1-001",
    "spec": "1.2.4",
    "concepts": ["binary-to-denary"],
    "paper": 1,
    "type": "calc",
    "command": "convert",
    "marks": 1,
    "difficulty": 1,
    "question": "Convert the 8-bit binary number <code>00101101</code> into denary.",
    "data": {"answer": "45", "accept": ["45"], "unit": "", "working": "32 + 8 + 4 + 1 = 45"},
    "ms": ["45"],
    "model_answer": "45",
    "guide": "Write the place values 128, 64, 32, 16, 8, 4, 2, 1 above the bits, then add the ones with a 1 under them.",
    "hint": "Each bit has a place value, doubling from the right. Which place values have a 1 under them?",
    "source": "ai-generated",
    "status": "draft"
  },
  {
    "id": "1.2.4-b1-002",
    "spec": "1.2.4",
    "concepts": ["colour-depth-and-resolution"],
    "paper": 1,
    "type": "short",
    "command": "explain",
    "marks": 2,
    "difficulty": 2,
    "context": "A photographer takes photos for a website.",
    "group": "1.2.4-b1-g1",
    "question": "Explain how increasing the colour depth of an image affects its file size.",
    "ms": [
      "File size increases",
      "Because more bits are used to store each pixel / each pixel needs more bits"
    ],
    "reject": ["More pixels (that is resolution, not colour depth)"],
    "model_answer": "The file size gets bigger because each pixel needs more bits to store its colour.",
    "guide": "Colour depth is bits per pixel. Resolution is the number of pixels. Don't mix them up.",
    "hint": "More colours means more bits for each pixel. What does that do to the total?",
    "source": "ai-generated",
    "status": "draft"
  },
  {
    "id": "2.4.1-b1-001",
    "spec": "2.4.1",
    "concepts": ["truth-tables", "combining-gates"],
    "paper": 2,
    "section": "A",
    "type": "truth_table",
    "command": "complete",
    "marks": 2,
    "difficulty": 2,
    "question": "Complete the truth table for <code>P = A AND NOT B</code>.",
    "data": {
      "columns": ["A", "B", "P"],
      "rows":   [[0, 0, null], [0, 1, null], [1, 0, null], [1, 1, null]],
      "answer": [[0, 0, 0], [0, 1, 0], [1, 0, 1], [1, 1, 0]]
    },
    "ms": ["1 mark for each two correct rows"],
    "ms_note": "Max 2",
    "model_answer": "P is 1 only when A = 1 and B = 0.",
    "guide": "Work out NOT B first in your head, then AND it with A.",
    "hint": "Work out NOT B for each row first, then think about when AND gives 1.",
    "source": "ai-generated",
    "status": "draft"
  }
]
```

## Check every batch before you send it

- [ ] The file is valid JSON: one array, double quotes, no trailing commas, no comments.
- [ ] Every question has all required fields, and `source` is `"ai-generated"`, `status` is `"draft"`.
- [ ] `id`s are unique and follow the pattern. `concepts` only use ids from the list below for this sub topic.
- [ ] Command word matches the marks, and the number of `ms` points is at least the marks.
- [ ] Every right answer is actually right. Re-do every calculation, conversion, truth table and trace table step by step.
- [ ] MCQ distractors are plausible, and only one option is correct (or exactly the stated number for `mcq_multi`).
- [ ] Nothing is copied from real OCR papers, and nothing is outside the J277 spec.
- [ ] `extended` questions have `levels` (3, 2, 1, 0) and `indicative`.
- [ ] Every question has a `hint`, and no hint gives away the answer.
- [ ] Wording is short and clear, in UK English.
- [ ] No two questions in the batch test the same thing in the same way.
- [ ] No question repeats one from the uploaded `existing-<sub topic>.json` file or an earlier batch.

## Sub topics and concept ids

Use these exact ids in `concepts`. Paper 1 = sub topics 1.x, Paper 2 = sub topics 2.x.

**1.1 Systems architecture** (Paper 1)

- 1.1.1 Architecture of the CPU: what-the-cpu-does, von-neumann, alu-and-cu, registers, cache, fetch-execute-cycle
- 1.1.2 CPU performance: clock-speed, cache, cores, comparing-cpus
- 1.1.3 Embedded systems: embedded-systems

**1.2 Memory and storage** (Paper 1)

- 1.2.1 Primary storage (memory): why-primary-storage, ram-and-rom, cache, virtual-memory
- 1.2.2 Secondary storage: why-secondary-storage, magnetic-storage, optical-storage, solid-state-storage, storage-characteristics, choosing-storage
- 1.2.3 Units: why-binary, bits-and-bytes, kilobytes-to-petabytes, text-file-size, image-file-size, sound-file-size, storage-needed
- 1.2.4 Data storage: binary-to-denary, denary-to-binary, binary-addition, overflow, binary-shifts, why-hex, hex-and-denary, hex-and-binary, characters-in-binary, ascii-and-unicode, pixels, colour-depth-and-resolution, metadata, sound-sampling, sample-rate-and-bit-depth
- 1.2.5 Compression: why-compress, lossy-compression, lossless-compression

**1.3 Computer networks, connections and protocols** (Paper 1)

- 1.3.1 Networks and topologies: lan-and-wan, network-performance, client-server, peer-to-peer, switches-and-routers, nics-and-waps, transmission-media, the-internet, dns, hosting, the-cloud, web-servers-and-clients, star-topology, mesh-topology
- 1.3.2 Wired and wireless networks, protocols and layers: wired-vs-wireless, wifi-and-bluetooth, encryption, ip-addresses, mac-addresses, standards, what-is-a-protocol, tcp-ip, http-and-https, ftp, email-protocols, layers

**1.4 Network security** (Paper 1)

- 1.4.1 Threats to computer systems and networks: malware, social-engineering, brute-force, denial-of-service, data-interception, sql-injection
- 1.4.2 Identifying and preventing vulnerabilities: penetration-testing, anti-malware, firewalls, user-access-levels, passwords, encryption, physical-security, attacks-and-defences

**1.5 Systems software** (Paper 1)

- 1.5.1 Operating systems: what-an-os-does, user-interfaces, memory-management, peripherals-and-drivers, user-management, file-management
- 1.5.2 Utility software: utility-software, encryption, defragmentation, lossless-compression

**1.6 Ethical, legal, cultural and environmental impacts** (Paper 1)

- 1.6.1 Ethical, legal, cultural and environmental impact: ethical-issues, legal-issues, cultural-issues, environmental-issues, privacy-issues, data-protection-act, computer-misuse-act, copyright-act, software-licences, open-source-vs-proprietary, discussing-impacts

**2.1 Algorithms** (Paper 2)

- 2.1.1 Computational thinking: abstraction, decomposition, algorithmic-thinking
- 2.1.2 Designing, creating and refining algorithms: inputs-processes-outputs, structure-diagrams, flowcharts, pseudocode, nesting, trace-tables, syntax-and-logic-errors, fixing-algorithms
- 2.1.3 Searching and sorting algorithms: linear-search, binary-search, comparing-searches, bubble-sort, merge-sort, insertion-sort, spot-the-algorithm

**2.2 Programming fundamentals** (Paper 2)

- 2.2.1 Programming fundamentals: variables-and-constants, assignment, inputs-and-outputs, arithmetic-operators, sequence, comparison-operators, selection, boolean-operators, nesting, count-controlled-loops, condition-controlled-loops
- 2.2.2 Data types: data-types, casting
- 2.2.3 Additional programming techniques: string-manipulation, file-handling, records, sql, arrays, 2d-arrays, procedures, functions, local-and-global, random-numbers

**2.3 Producing robust programs** (Paper 2)

- 2.3.1 Defensive design: anticipating-misuse, input-validation, authentication, maintainable-code
- 2.3.2 Testing: why-test, iterative-and-final-testing, syntax-and-logic-errors, test-data, test-plans, refining-algorithms

**2.4 Boolean logic** (Paper 2)

- 2.4.1 Boolean logic: boolean-operators, and-gate, or-gate, not-gate, truth-tables, combining-gates, logic-problems

**2.5 Programming languages and IDEs** (Paper 2)

- 2.5.1 Languages: high-and-low-level, translators, compilers-and-interpreters
- 2.5.2 The Integrated Development Environment (IDE): ide-tools

