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
- **Mix the batch:** cover every concept listed for the sub topic and use a spread of marks. Most real OCR parts are worth 1 to 4 marks. Use 6 marks for Paper 2 Section B algorithms and programs, and 8 marks only for the one Paper 1 "discuss" question (see below). Use auto-markable types (mcq, one_word, calc, the table types, logic_diagram) for about a third of the batch where they fit. OCR rarely uses matching or ordering, so use `match` and `order` at most twice in a batch.
- **Difficulty:** roughly 40% difficulty 1, 40% difficulty 2, 20% difficulty 3.

## How real OCR J277 papers are built

Match this structure so practice feels like the real exam.

- **Scenarios with parts.** Most OCR questions start with a short scenario (a shop, a school, a game, a weather station) and then ask several parts about it: (a), (b)(i), (b)(ii). Use `context` and `group` for this, and aim for **at least half** the batch in groups of 2 to 4 parts. Later parts should get harder.
- **Apply to the scenario.** In a scenario question, the marks need answers about that scenario, not general facts. Say so in the question ("...for the shop's network") and in the mark scheme (see `reject` below).
- **Short parts.** Most parts are 1 to 4 marks. Paper 1 has a single 8 mark extended answer. Paper 2 Section B has algorithm and program writing worth up to 6 marks a part.
- **OCR phrasing.** "Tick (✓) <b>one</b> box." "Give <b>two</b> reasons why..." "Identify the register that..." "State the value of..." Bold the number of answers wanted. Never "Name" or "Work out": use "State", "Identify" or "Calculate".
- **Tables are common:** tick tables, complete-the-table, truth tables and trace tables. Plain one-line recall questions are less common than in most textbooks.

## OCR command words, and what each is worth

| Command word | Typical marks | What the answer must do |
|---|---|---|
| state, identify, give, name | 1 per item | A word, phrase or fact. No explanation needed. |
| define | 1 to 2 | A precise meaning. |
| describe | 2 to 4 | Say what something is or does, in points. No reasons needed. |
| outline | 2 to 3 | Set out the main points briefly. |
| explain | 2 to 6 | Give a point, then **why** or **how** ("because", "so that"). Usually 1 mark for the point, 1 for the reason. |
| justify | 2 to 4 | A choice and the reasons for it, linked to the scenario. |
| compare | 2 to 4 | Similarities or differences that mention **both** things. |
| calculate, convert | 1 to 3 | A worked number. Working can earn marks. |
| complete | 1 per gap | Fill a table, trace table, truth table or code. |
| draw | 2 to 4 | A logic diagram or a diagram. |
| write, refine | 3 to 8 | An algorithm or program, or an improvement to one. |
| tick | 1 per tick | Tick (✓) one box, or the number of boxes asked for. |
| discuss, evaluate | 8 | Only for the one Paper 1 extended answer, marked in **mark bands**. Mainly 1.6 impacts topics, sometimes 1.4 security or 1.3 networks. |

Keep the command word and the marks consistent: never "state" for 4 marks, never "explain" for 1 mark.

## OCR mark scheme style

Real OCR mark schemes follow these rules. Copy the style, not the wording.

**Points and alternatives**
- **One creditable point per line** in `ms`, each worth 1 mark. Give **more lines than marks** whenever there are several valid answers, and put the cap in `ms_note`, written the OCR way: `"1 mark per bullet, max 3"`.
- **/** separates alternative words for the same mark: `"Faster / quicker to access"`.
- **//** separates two different ways of saying the whole point: `"Data is copied into cache // cache holds frequently used data"`.
- **(brackets)** show words that are not needed for the mark: `"Von Neumann (architecture)"`.
- **...** at the end of one line and the start of the next means the second mark **depends on** the first: `"No..."`, `"...because instructions and data share one memory"`. Use this for "Is it X? Explain" and for point + expansion pairs.
- For **explain**, pair each point with its expansion: `"Cache is closer to / inside the CPU..."`, `"...so data is fetched faster than from RAM"`.
- For **compare**, each mark needs **both** things: `"SSD has no moving parts whereas HDD does"`. Say "Each mark needs both" in `ms_note`.
- For **give two / identify two**, only the first two answers count. Say so in `ms_note` when students might list more.

**What doesn't get the mark** (`reject`)
- Add the vague answers OCR calls **NE (not enough)**: "faster", "cheaper", "more efficient", "more secure", "easier" with nothing said about what or why.
- Add common wrong ideas (e.g. "RAM stores files when the computer is off").
- In scenario questions, reject general answers that don't apply to the scenario.

**What else gets the mark** (`allow`)
- Spelling and capital letters don't matter unless the question is about exact syntax.
- Abbreviations and full names (MAR / memory address register).
- For logic: symbols instead of words (∧ for AND, ∨ for OR, ¬ for NOT); inputs drawn either way round.
- For code: any correct answer in ERL, Python or clear pseudocode; any logically equivalent solution.

**Calculations**
- A **method mark** for the working and a mark for the answer: `"1 mark for 8 x 1000 (method)"`, `"1 mark for 8000 (answer)"`. Correct answer with no working gets full marks: say so in `ms_note`.
- Units must be given when the question asks for them. Accept **1000 or 1024** for unit conversions and give both answers.
- **Follow through (FT):** if an earlier part is wrong but used correctly later, the later mark can still be given. Say this in `ms_note`.

**Tables, trace tables and code**
- Truth tables: `"1 mark for each pair of correct rows"` (8 rows = 4 marks) or 1 mark per row for short tables. Say which outputs earn each mark: `"Rows 1 and 2: output 0, 0"`.
- Trace tables: 1 mark per correct row or column, ignore repeated values that aren't wrong.
- Logic diagrams: 1 mark for each correct gate with the correct inputs. Gate **shapes** must be right (no boxes with names inside).
- Writing algorithms and programs (Section B): list **marking points for each feature**, not one model line, e.g. `"Asks for / inputs a number"`, `"Uses a loop that repeats 10 times"`, `"Adds each number to a total"`, `"Outputs the total after the loop"`. Say `"Accept any logically equivalent answer. Ignore minor syntax errors."` in `ms_note`.
- Find-and-fix errors: 1 mark for the line number, 1 for the correction.

**The 8 mark extended answer (mark bands)**
- Only use `extended` for the 8 mark Paper 1 discuss / evaluate question. It needs a scenario with two sides (e.g. a company and its customers) and asks about named areas (e.g. ethical, legal, cultural, environmental, privacy).
- Use OCR's three mark bands, highest first, with `marks` written exactly as `"6-8"`, `"3-5"`, `"1-2"`, then `"0"`:
  - High (6-8): thorough knowledge and understanding; applied to the scenario throughout; both sides weighed up in a well-developed line of reasoning; a supported conclusion.
  - Mid (3-5): reasonable knowledge and understanding; some application to the scenario; a line of reasoning with some structure, but may be one-sided or miss an area.
  - Low (1-2): basic knowledge; little or no application; points listed or asserted, not explained.
  - 0: nothing worthy of credit.
- Write `indicative` content grouped under the areas the question names (start each line with the area, e.g. `"Ethical: ..."`). It is **not** a checklist.
- Any other long answer (6 mark explain or describe) is marked **1 mark per point** with `type: "short"`, not in levels.

**Other fields**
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
| `levels` | `extended` only | OCR mark bands: `{"level": 3, "marks": "6-8", "descriptor": "..."}`, then level 2 `"3-5"`, level 1 `"1-2"`, level 0 `"0"`. |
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
| `short` | 1 to 6 mark written answers, marked 1 mark per point | none |
| `extended` | The 8 mark discuss / evaluate answer only | none (use `levels` and `indicative`) |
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
    "question": "The photographer increases the colour depth of a photo.<br>Explain how this affects the file size of the photo.",
    "ms": [
      "File size increases...",
      "...because more bits are used to store each pixel // each pixel needs more bits"
    ],
    "ms_note": "The second mark depends on the first.",
    "reject": ["More pixels (that is resolution, not colour depth)", "\"It gets bigger\" with no reason, for the second mark (not enough)"],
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
    "ms": ["Rows 1 and 2: output 0, 0", "Rows 3 and 4: output 1, 0"],
    "ms_note": "1 mark for each pair of correct rows",
    "model_answer": "P is 1 only when A = 1 and B = 0.",
    "guide": "Work out NOT B first in your head, then AND it with A.",
    "hint": "Work out NOT B for each row first, then think about when AND gives 1.",
    "source": "ai-generated",
    "status": "draft"
  },
  {
    "id": "1.6.1-b1-030",
    "spec": "1.6.1",
    "concepts": ["discussing-impacts", "ethical-issues", "environmental-issues", "privacy-issues"],
    "paper": 1,
    "type": "extended",
    "command": "discuss",
    "marks": 8,
    "difficulty": 3,
    "context": "A gym plans to replace its reception staff with fingerprint scanners and an app.",
    "question": "A gym plans to replace its reception staff with fingerprint scanners and an app.<br>Discuss the impact of this plan on the gym and its members.<br>In your answer you should consider: ethical issues, privacy issues and environmental issues.",
    "ms": ["See levels and indicative content."],
    "levels": [
      {"level": 3, "marks": "6-8", "descriptor": "Thorough knowledge and understanding. Applied to the gym and its members throughout. Both sides weighed up in a well-developed line of reasoning, with a supported conclusion."},
      {"level": 2, "marks": "3-5", "descriptor": "Reasonable knowledge and understanding. Some application to the gym or its members. A line of reasoning with some structure, but may be one-sided or miss an area."},
      {"level": 1, "marks": "1-2", "descriptor": "Basic knowledge. Little or no application to the scenario. Points are listed or asserted, not explained."},
      {"level": 0, "marks": "0", "descriptor": "Nothing worthy of credit."}
    ],
    "indicative": [
      "Ethical: reception staff may lose their jobs; members who struggle with apps may be left out",
      "Ethical: open longer hours and cheaper memberships for members",
      "Privacy: fingerprints are biometric data and must be stored securely under data protection law; a leak can't be fixed by changing a password",
      "Environmental: scanners and phones use electricity and become e-waste; no plastic membership cards or paper forms"
    ],
    "model_answer": "Ethically, reception staff could lose their jobs, which is unfair to them, but members get a gym that is open longer and may cost less. Some older members may find the app hard to use and feel left out. Fingerprints are personal biometric data, so the gym must keep them secure under data protection law; if they leaked, members could not change them like a password. For the environment, the gym saves plastic cards and paper forms, but the scanners use power all day and will become e-waste. Overall the plan helps the gym, but it should keep a staffed help point and protect the fingerprint data carefully.",
    "guide": "Give both sides for each area and finish with a conclusion that says what the gym should do.",
    "hint": "Think about three groups: the staff, the members, and the planet. What gets better and what gets worse for each?",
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
- [ ] Only 8 mark discuss / evaluate questions are `extended`, with `levels` 6-8, 3-5, 1-2, 0 and grouped `indicative` content. Every other answer is 1 mark per point.
- [ ] At least half the batch is scenario questions with parts (`context` + `group`), and scenario mark schemes only credit answers about the scenario.
- [ ] Mark schemes use OCR conventions: / and // for alternatives, ... for dependent marks, "1 mark per bullet, max N", method marks for calculations, and `reject` lists vague ("not enough") answers.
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

