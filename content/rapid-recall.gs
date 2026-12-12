/**
 * Rapid Recall: a 4 question starter quiz on last lesson, made in Google Forms with the answers and marks set.
 * From MadeByZack.co.uk/teach/rapid-recall/
 *
 * First time: press Run (above) with "setUp" chosen, and allow the permissions. setUp styles this sheet,
 * adds the topic lists, the Get 4 questions and Make quiz buttons, and a "How to use" tab.
 * Questions come from MadeByZack.co.uk. You can also type or paste your own (see the How to use tab).
 * Every quiz is saved in a "Rapid Recall quizzes" folder in your Google Drive.
 * Make a set: up to 12 Rapid Recall quizzes on one topic at once, no question repeated, in their own folder.
 */

var SITE_ = 'https://madebyzack.co.uk';
var MAIN_ = 'Rapid Recall', HELP_ = 'How to use', TOPICS_ = 'Topics', USED_ = 'Used', FOLDER_ = 'Rapid Recall quizzes';
// The website fills this in when you press Copy the code (null here = fetch it from the website)
var TOPIC_LIST_ = null;
var BUTTONS_ = null;   // the button pictures (the website fills these in too)
var TITLE_ROW_ = 7, HEAD_ROW_ = 8, FIRST_ = 9, LAST_ = 31, MAXSET_ = 12;   // the quiz table: title, headings, questions
var HEADS_ = ['Question', 'Right answer', 'Wrong answer', 'Wrong answer', 'Wrong answer', 'Why (pupils see this after)'];
var PURPLE_ = '#6d3bc7', SOFT_ = '#f1ecfb', GREEN_ = '#e3f4ea', RED_ = '#fbeaea', GOLD_ = '#fdf3d7';

// Makes Google show the permission box for anything not allowed yet (Google lets people untick some permissions).
var SCOPES_ = ['https://www.googleapis.com/auth/script.external_request', 'https://www.googleapis.com/auth/forms',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/script.container.ui'];
function askPermission_() {
  if (typeof ScriptApp !== 'undefined' && ScriptApp.requireScopes) ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, SCOPES_);
}

// ---------- Set up (run once from the code page) ----------
function setUp() {
  askPermission_();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(MAIN_) || ss.getSheetByName('Fast Four') || ss.getSheets()[0];   // sheets made before the rename are kept
  sh.setName(MAIN_);
  ss.setActiveSheet(sh);
  var keep = readQuiz_(sh);   // keep any questions already in the sheet
  sh.getImages().forEach(function (im) { im.remove(); });
  sh.getRange(1, 1, Math.max(sh.getMaxRows(), LAST_), Math.max(sh.getMaxColumns(), 9)).breakApart().clear().clearDataValidations();
  sh.setHiddenGridlines(true);
  sh.setColumnWidth(1, 380); [2, 3, 4, 5].forEach(function (c) { sh.setColumnWidth(c, 170); });
  sh.setColumnWidth(6, 320); sh.setColumnWidth(7, 30); sh.setColumnWidth(8, 110); sh.setColumnWidth(9, 300);
  sh.getRange('A:I').setFontFamily('Arial').setVerticalAlignment('middle').setWrap(true);

  // banner
  sh.getRange('A1:F1').merge().setValue('Rapid Recall').setBackground(PURPLE_).setFontColor('#ffffff')
    .setFontSize(24).setFontWeight('bold').setHorizontalAlignment('left');
  sh.setRowHeight(1, 56);
  sh.getRange('A2:F2').merge().setValue('A 4 question starter on last lesson.   1. Pick the topic.   2. Get 4 questions.   3. Make quiz, then share the pupil link.   Help: "How to use" tab at the bottom.')
    .setBackground(SOFT_).setFontColor('#4a3d66').setFontSize(11);
  sh.setRowHeight(2, 34); sh.setRowHeight(3, 10);

  // topic pickers
  sh.getRange('A4').setValue("Last lesson's topic").setFontWeight('bold').setHorizontalAlignment('right');
  sh.getRange('A5').setValue('Second topic (optional)').setFontColor('#666666').setHorizontalAlignment('right');
  sh.getRange('B4:C4').merge().setBackground(GOLD_).setFontWeight('bold');
  sh.getRange('B5:C5').merge().setBackground('#fafafa');
  sh.getRange('B4:C5').setBorder(true, true, true, true, true, true, '#d9c27a', SpreadsheetApp.BorderStyle.SOLID);
  sh.setRowHeight(4, 44); sh.setRowHeight(5, 44);
  if (loadTopics_(ss)) {
    var tp = ss.getSheetByName(TOPICS_);
    var rule = SpreadsheetApp.newDataValidation().requireValueInRange(tp.getRange('B1:B' + tp.getLastRow()), true).setAllowInvalid(false).build();
    sh.getRange('B4').setDataValidation(rule); sh.getRange('B5').setDataValidation(rule);
  } else {
    sh.getRange('B4').setValue('(topics did not load: Rapid Recall menu > Set up again)');
  }

  // buttons (pictures with a script attached)
  // buttons: pictures with a script attached. Built into this code, so they never depend on the website.
  [['ff-get', 4, 4, 'getQuestions'], ['ff-make', 6, 4, 'makeQuiz'], ['ff-set', 4, 6, 'makeSet']].forEach(function (b) {
    var srcs = [SITE_ + '/assets/images/', 'https://raw.githubusercontent.com/Zbrittain/madebyzack/main/assets/images/'];
    if (BUTTONS_ && BUTTONS_[b[0]]) srcs.unshift(Utilities.newBlob(Utilities.base64Decode(BUTTONS_[b[0]]), 'image/png', b[0] + '.png'));
    for (var i = 0; i < srcs.length; i++) {
      try {
        var src = typeof srcs[i] === 'string' ? srcs[i] + b[0] + '.png' : srcs[i];
        sh.insertImage(src, b[1], b[2], 6, 8).setWidth(230).setHeight(46).assignScript(b[3]);
        return;
      } catch (e) { console.log('Button not added (' + i + '): ' + e); }
    }
  });
  sh.getRange('D5:F5').merge().setValue('Buttons not working? Use the Rapid Recall menu at the top.').setFontSize(9).setFontColor('#888888').setHorizontalAlignment('center');

  // make a set: how many Rapid Recall quizzes (1 to 12) on the chosen topic, each with 4 different questions
  sh.getRange('A6').setValue('Or make a set: how many Rapid Recall quizzes?').setFontWeight('bold').setHorizontalAlignment('right');
  sh.getRange('B6:C6').merge().setValue('4').setBackground('#fff2df').setFontWeight('bold').setHorizontalAlignment('center')
    .setBorder(true, true, true, true, null, null, '#e3b26b', SpreadsheetApp.BorderStyle.SOLID)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], true).setAllowInvalid(false).build());
  sh.getRange('F6').setValue('Up to 12, all different questions, saved in their own folder.').setFontSize(9).setFontColor('#888888');
  sh.setRowHeight(6, 50);

  // quiz table
  sh.getRange(TITLE_ROW_, 1, LAST_ - TITLE_ROW_ + 1, 6).setNumberFormat('@');   // keep 00001101 as typed
  styleTable_(sh);

  // last quiz made
  sh.getRange('H4:I4').merge().setValue('Last quiz made').setBackground(PURPLE_).setFontColor('#ffffff').setFontWeight('bold');
  sh.getRange('H5:H9').setValues([['Title'], ['Pupil link'], ['Edit link'], ['Folder'], ['Made']]).setFontWeight('bold').setFontColor('#4a3d66');
  sh.getRange('H5:I9').setBackground(SOFT_).setBorder(true, true, true, true, true, true, '#d8cdf0', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange('H11:I11').merge().setValue('Last set made').setBackground('#c47814').setFontColor('#ffffff').setFontWeight('bold');
  sh.getRange('H12:I' + (13 + MAXSET_)).setBackground('#fff8ee').setBorder(true, true, true, true, true, true, '#efd3a8', SpreadsheetApp.BorderStyle.SOLID);

  if (keep.qs.length) writeQuiz_(sh, keep.title, keep.qs.map(function (x) { return [x.q, x.right].concat(x.wrong, [x.why]); }));
  else sh.getRange(TITLE_ROW_, 1).setValue('Pick a topic, then press Get 4 questions');

  helpSheet_(ss);
  ss.setActiveSheet(sh);
  say_('Rapid Recall is set up. Go back to the sheet tab: pick a topic, press Get 4 questions, then Make quiz.');
}

function styleTable_(sh) {
  sh.getRange(TITLE_ROW_, 1, 1, 6).setFontSize(14).setFontWeight('bold').setFontColor(PURPLE_);
  sh.setRowHeight(TITLE_ROW_, 40);
  sh.getRange(HEAD_ROW_, 1, 1, 6).setValues([HEADS_]).setBackground(PURPLE_).setFontColor('#ffffff').setFontWeight('bold');
  sh.setRowHeight(HEAD_ROW_, 32);
  var n = LAST_ - FIRST_ + 1;
  sh.getRange(FIRST_, 1, n, 6).setFontSize(11).setFontColor('#222222')
    .setBorder(true, true, true, true, true, true, '#e3dcef', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(FIRST_, 1, n, 1).setFontWeight('bold');
  sh.getRange(FIRST_, 2, n, 1).setBackground(GREEN_).setFontWeight('bold').setFontColor('#1e6b45');
  sh.getRange(FIRST_, 3, n, 3).setBackground(RED_);
  sh.getRange(FIRST_, 6, n, 1).setFontColor('#666666').setFontStyle('italic');
  sh.setRowHeights(FIRST_, n, 48);
}

// The topic list from the website, kept on a hidden Topics tab (code, name)
function loadTopics_(ss) {
  var t = TOPIC_LIST_;
  if (!t) try { t = JSON.parse(fetch_('/assets/fastfour-topics.json')); } catch (e) { console.log('Topics not loaded: ' + e); return false; }
  var sh = ss.getSheetByName(TOPICS_) || ss.insertSheet(TOPICS_);
  sh.clear();
  sh.getRange(1, 1, t.length, 2).setNumberFormat('@').setValues(t);
  sh.hideSheet();
  return true;
}

// Gets a file from MadeByZack.co.uk (tries the site's GitHub address if the main one is blocked)
function fetch_(path) {
  var urls = [SITE_ + path, 'https://zbrittain.github.io' + path], err = '';
  for (var i = 0; i < urls.length; i++) {
    try {
      var r = UrlFetchApp.fetch(urls[i], { muteHttpExceptions: true, followRedirects: true });
      if (r.getResponseCode() === 200) return r.getContentText();
      err = 'code ' + r.getResponseCode();
    } catch (e) { err = String(e.message || e); }
  }
  throw new Error(err);
}

// Questions: the website, or the question files kept on GitHub
function bank_() {
  try { return JSON.parse(fetch_('/assets/games/bank.json')); } catch (e) {}
  var bank = {}, raw = 'https://raw.githubusercontent.com/Zbrittain/madebyzack/main/content/games/', err = '';
  ['bank-1.json', 'bank-2.json', 'bank-ks3.json'].forEach(function (f) {
    try {
      var b = JSON.parse(UrlFetchApp.fetch(raw + f).getContentText());
      Object.keys(b).forEach(function (k) { if (k.charAt(0) !== '_') bank[k] = b[k]; });
    } catch (e) { err = String(e.message || e); }
  });
  if (!Object.keys(bank).length) throw new Error(err);
  return bank;
}

function helpSheet_(ss) {
  var h = ss.getSheetByName(HELP_) || ss.insertSheet(HELP_);
  h.clear(); h.setHiddenGridlines(true);
  h.setColumnWidth(1, 40); h.setColumnWidth(2, 820);
  var rows = [
    ['', 'How to use Rapid Recall'],
    ['', 'A 4 question multiple choice starter on what pupils learnt last lesson. It makes a Google Forms quiz that marks itself, with the right answers and 1 mark per question already set.'],
    ['', 'Every lesson (about 30 seconds)'],
    ['1', "On the Rapid Recall tab, pick last lesson's topic in the yellow box. Add a second topic if the lesson covered two."],
    ['2', "Press Get 4 questions. Don't like them? Press it again, or type over any question or answer."],
    ['3', 'Press Make quiz. A box shows the pupil link, with buttons to open the quiz or show it in your Drive folder.'],
    ['4', 'Share the pupil link (Google Classroom, a QR code, or on the board). Pupils see their score, the right answers and a short "why" when they submit.'],
    ['', 'Make a set (several Rapid Recall quizzes at once)'],
    ['1', 'Pick the topic, then choose how many Rapid Recall quizzes (1 to 12) in the orange box.'],
    ['2', 'Press Make a set. Each quiz has 4 different questions: no question appears twice in the set.'],
    ['3', 'They are saved in their own folder inside "Rapid Recall quizzes", named after the topic and date, with the quizzes numbered 01, 02, 03 in order. The links are listed on the right under "Last set made".'],
    ['', 'Good to know'],
    ['•', 'Green column = the right answer. Red columns = wrong answers. The order is shuffled in the quiz.'],
    ['•', 'Type your own questions in the table if you like: question, right answer, up to 3 wrong answers, and why. Use as many rows as you need.'],
    ['•', 'Every quiz is saved in a "Rapid Recall quizzes" folder in your Google Drive. The links to the last one are on the right of the Rapid Recall tab.'],
    ['•', 'Questions already used in a quiz are not picked again until most of that topic has been used.'],
    ['•', "Pupils' school email addresses are recorded, so you can see who answered (Responses tab in the form)."],
    ['•', 'Buttons not working (for example on a tablet)? Use the Rapid Recall menu at the top of the sheet instead.'],
    ['•', 'No questions from the website? Go to MadeByZack.co.uk/teach/rapid-recall/, press Copy for Google Sheets, click the purple title cell (A7) on the Rapid Recall tab and press Ctrl + V.'],
    ['', 'For other teachers'],
    ['•', 'Easiest: open this sheet, then File > Make a copy. The copy has everything, including the buttons. The first time you press a button, Google asks for permission (see below).'],
    ['•', 'Or start fresh: make a blank Google Sheet, Extensions > Apps Script, paste the code from MadeByZack.co.uk/teach/rapid-recall/ (Copy the code), Save, then Run.'],
    ['•', 'Permission: Google asks once. Choose your school account. If it says "Google hasn\'t verified this app", click Advanced, then Go to (the project), then Allow. This is normal for a teacher\'s own script.'],
    ['•', 'If Extensions has no Apps Script, your school has switched it off. Ask IT to allow Google Apps Script for staff.'],
    ['•', 'Layout broken? Rapid Recall menu > Set up again. Your questions are kept.']
  ];
  h.getRange(1, 1, rows.length, 2).setValues(rows).setFontFamily('Arial').setFontSize(11).setWrap(true).setVerticalAlignment('middle');
  h.getRange(1, 1, rows.length, 1).setHorizontalAlignment('center').setFontWeight('bold').setFontColor(PURPLE_);
  rows.forEach(function (r, i) {
    var cell = h.getRange(i + 1, 1, 1, 2);
    if (i === 0) { cell.setBackground(PURPLE_).setFontColor('#ffffff').setFontSize(20).setFontWeight('bold'); h.setRowHeight(1, 50); }
    else if (!r[0] && i > 1) { cell.setBackground(SOFT_).setFontColor(PURPLE_).setFontSize(13).setFontWeight('bold'); h.setRowHeight(i + 1, 34); }
    else h.setRowHeight(i + 1, 32);
  });
  h.getRange(2, 2).setFontColor('#444444');
}

// ---------- Menu ----------
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('Rapid Recall')
      .addItem('Get 4 questions', 'getQuestions')
      .addItem('Make quiz', 'makeQuiz')
      .addItem('Make a set (1 to 12 quizzes)', 'makeSet')
      .addSeparator()
      .addItem('Clear the questions', 'clearSheet')
      .addItem('Set up again', 'setUp')
      .addToUi();
  } catch (e) {}
}

function say_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}
function main_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(MAIN_) || ss.getSheetByName('Fast Four') || ss.getActiveSheet();
}

// ---------- Get 4 questions from MadeByZack ----------
// The chosen topics: {names, codes}, or null (after saying what is wrong)
function chosen_(ss, sh) {
  var tp = ss.getSheetByName(TOPICS_);
  if (!tp) { say_('Rapid Recall is not set up yet. Use Rapid Recall > Set up again.'); return null; }
  var names = [sh.getRange('B4').getDisplayValue(), sh.getRange('B5').getDisplayValue()].filter(String);
  if (!names.length) { say_("Pick last lesson's topic in the yellow box first."); return null; }
  var map = {};
  tp.getRange(1, 1, tp.getLastRow(), 2).getDisplayValues().forEach(function (r) { map[r[1]] = r[0]; });
  return { names: names, codes: names.map(function (n) { return map[n]; }).filter(Boolean) };
}

function getBank_() {
  try { return bank_(); }
  catch (e) {
    say_("Couldn't get questions from MadeByZack.co.uk (your school may block it).\n\nInstead: on MadeByZack.co.uk/teach/rapid-recall/ pick the topic, press Copy for Google Sheets, click the purple title cell (A7) here and press Ctrl + V. Then Make quiz.\n\nDetails: " + e.message);
    return null;
  }
}

function getQuestions() {
  askPermission_();
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = main_();
  var ch = chosen_(ss, sh); if (!ch) return;
  var names = ch.names, codes = ch.codes;
  var bank = getBank_(); if (!bank) return;
  var used = usedList_(ss), pools = codes.map(function (c) {
    var all = shuffle_((bank[c] || []).slice());
    var fresh = all.filter(function (q) { return used.indexOf(q[0]) < 0; });
    // when most of the topic has been used, allow repeats again
    return fresh.length >= 4 ? fresh : fresh.concat(all.filter(function (q) { return fresh.indexOf(q) < 0; }));
  });
  var out = [], i = 0;
  while (out.length < 4 && pools.some(function (p) { return p.length; })) {
    var p = pools[i++ % pools.length];
    if (p.length) { var q = p.shift(); if (out.indexOf(q) < 0) out.push(q); }
  }
  if (!out.length) { say_('No questions for that topic yet.'); return; }
  writeQuiz_(sh, 'Rapid Recall: ' + names.join(' and '), out);
  ss.toast('Your 4 questions are ready. Change anything you like, then press Make quiz.', 'Rapid Recall', 6);
}

function writeQuiz_(sh, title, qs) {
  sh.getRange(FIRST_, 1, LAST_ - FIRST_ + 1, 6).clearContent();
  sh.getRange(TITLE_ROW_, 1).setValue(title);
  sh.getRange(FIRST_, 1, qs.length, 6).setValues(qs.map(function (q) {
    var r = q.slice(0, 6); while (r.length < 6) r.push(''); return r.map(String);
  }));
}

function usedList_(ss) {
  var u = ss.getSheetByName(USED_);
  return u && u.getLastRow() ? u.getRange(1, 1, u.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
}

// ---------- Make quiz ----------
// The website puts ' in front of answers like 00001101 so Sheets keeps them as text. Take it off again.
function clean_(v) {
  v = String(v == null ? '' : v).trim();
  return v.charAt(0) === "'" ? v.slice(1).trim() : v;
}
function shuffle_(a) {
  for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

// Finds the quiz in the sheet: the "Question" heading row, the title just above it, questions below it.
// (First Rapid Recall sheets: title in A1, questions from row 2.)
function readQuiz_(sh) {
  var rows = sh.getDataRange().getDisplayValues(), h = -1, out = { title: '', qs: [], bad: 0 };
  for (var r = 0; r < rows.length; r++) if (clean_(rows[r][0]).toLowerCase() === 'question') { h = r; break; }
  out.title = h > 0 ? clean_(rows[h - 1][0]) : clean_(rows.length ? rows[0][0] : '');
  for (r = h >= 0 ? h + 1 : 1; r < rows.length; r++) {
    var row = rows[r].slice(0, 6).map(clean_);
    while (row.length < 6) row.push('');
    if (!row[0]) { if (out.qs.length) break; continue; }
    var seen = {}, opts = [];
    [row[1], row[2], row[3], row[4]].forEach(function (o) {
      if (o && !seen[o.toLowerCase()]) { seen[o.toLowerCase()] = 1; opts.push(o); }
    });
    if (!row[1] || opts.length < 2) { out.bad = r + 1; break; }
    out.qs.push({ q: row[0], right: row[1], wrong: opts.slice(1), opts: opts, why: row[5] });
  }
  return out;
}

function folder_() {
  var it = DriveApp.getFoldersByName(FOLDER_);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_);
}

// Makes one quiz form from questions [{q, right, opts, why}] and saves it in the folder (default: Rapid Recall quizzes)
function buildForm_(name, qs, folder) {
  var form = FormApp.create(name);
  form.setIsQuiz(true)
    .setDescription(qs.length + ' quick questions on last lesson. Do your best, then press Submit and View score.')
    .setProgressBar(false)
    .setConfirmationMessage('Done! Press View score to see how you did.');
  try { form.setShuffleQuestions(true); } catch (e) {}
  // Record who answered (school accounts). Older and newer Google versions use different settings.
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); }
  catch (e) { try { form.setCollectEmail(true); } catch (e2) {} }
  qs.forEach(function (x) {
    var item = form.addMultipleChoiceItem().setTitle(x.q).setRequired(true).setPoints(1);
    item.setChoices(shuffle_(x.opts.slice()).map(function (o) { return item.createChoice(o, o === x.right); }));
    item.setFeedbackForCorrect(FormApp.createFeedback().setText('Correct!' + (x.why ? ' ' + x.why : '')).build());
    item.setFeedbackForIncorrect(FormApp.createFeedback().setText('The answer is: ' + x.right + '.' + (x.why ? ' ' + x.why : '')).build());
  });
  // New forms start unpublished (Google change, 2026). Publish so pupils can answer it.
  try { form.setPublished(true); } catch (e) {}
  try { form.setAcceptingResponses(true); } catch (e) {}
  var live = form.getPublishedUrl();
  try { live = form.shortenFormUrl(live); } catch (e) {}
  var folderUrl = '';
  try { var f = folder || folder_(); DriveApp.getFileById(form.getId()).moveTo(f); folderUrl = f.getUrl(); }
  catch (e) { console.log('Not moved to folder: ' + e); }
  return { form: form, live: live, folderUrl: folderUrl };
}

// A bank question [question, right, wrong, wrong, wrong, why] as {q, right, opts, why}
function toQ_(a) {
  var seen = {}, opts = [];
  a.slice(1, 5).forEach(function (o) { o = String(o || ''); if (o && !seen[o.toLowerCase()]) { seen[o.toLowerCase()] = 1; opts.push(o); } });
  return { q: String(a[0]), right: String(a[1]), opts: opts, why: String(a[5] || '') };
}

function remember_(ss, sh, qs) {
  var u = ss.getSheetByName(USED_);
  if (!u) { u = ss.insertSheet(USED_); u.hideSheet(); ss.setActiveSheet(sh); }
  u.getRange(u.getLastRow() + 1, 1, qs.length, 1).setNumberFormat('@').setValues(qs.map(function (x) { return [x.q]; }));
}

// ---------- Make a set: 1 to 12 Rapid Recall quizzes on one topic, no question repeated, in their own folder ----------
function makeSet() {
  askPermission_();
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = main_();
  var ch = chosen_(ss, sh); if (!ch) return;
  var n = parseInt(sh.getRange('B6').getDisplayValue(), 10);
  if (!(n >= 1)) n = 1;
  if (n > MAXSET_) n = MAXSET_;
  var bank = getBank_(); if (!bank) return;
  var used = usedList_(ss), all = [];
  ch.codes.forEach(function (c) { all = all.concat(bank[c] || []); });
  var seen = {}; all = all.filter(function (q) { if (seen[q[0]]) return false; seen[q[0]] = 1; return true; });
  // new questions first, then ones used before; every question at most once in the set
  var pool = shuffle_(all.filter(function (q) { return used.indexOf(q[0]) < 0; }))
    .concat(shuffle_(all.filter(function (q) { return used.indexOf(q[0]) >= 0; })));
  var most = Math.floor(pool.length / 4), note = '';
  if (!most) { say_('No questions for that topic yet.'); return; }
  if (n > most) { note = 'That topic only has enough questions for ' + most + ' different Rapid Recall quizzes, so ' + most + ' were made.\n\n'; n = most; }

  var tz = Session.getScriptTimeZone(), topic = ch.names.join(' and ');
  var parent = folder_(), fname = topic + ' – ' + Utilities.formatDate(new Date(), tz, 'd MMM yyyy'), k = 2;
  while (parent.getFoldersByName(fname).hasNext()) fname = topic + ' – ' + Utilities.formatDate(new Date(), tz, 'd MMM yyyy') + ' (' + (k++) + ')';
  var sub = parent.createFolder(fname), links = [], every = [];
  for (var i = 0; i < n; i++) {
    ss.toast('Making Rapid Recall ' + (i + 1) + ' of ' + n + '...', 'Rapid Recall', 20);
    var qs = pool.slice(i * 4, i * 4 + 4).map(toQ_);
    var name = (i + 1 < 10 ? '0' : '') + (i + 1) + ' Rapid Recall: ' + topic;
    var made = buildForm_(name, qs, sub);
    links.push([name, made.live]);
    every = every.concat(qs);
  }
  remember_(ss, sh, every);

  // list the set in the sheet (Last set made)
  var box = sh.getRange('H12:I' + (13 + MAXSET_));
  box.clearContent();
  sh.getRange('H12:I13').setValues([['Folder', sub.getUrl()], ['Made', Utilities.formatDate(new Date(), tz, 'EEE d MMM, HH:mm')]]);
  sh.getRange(14, 8, links.length, 2).setValues(links.map(function (l) { return [l[0].slice(0, 2), l[1]]; }));

  var html = '<div style="font:15px/1.5 Arial,sans-serif"><p>' + esc_(note).replace(/\n/g, '<br>') + '<b>' + n + ' Rapid Recall quizzes</b> made on ' + esc_(topic) + ', each with 4 different questions.</p>' +
    '<p><a href="' + esc_(sub.getUrl()) + '" target="_blank" style="display:inline-block;padding:9px 14px;border-radius:20px;background:#c47814;color:#fff;text-decoration:none;font-weight:bold">Open the folder</a></p>' +
    '<ol style="padding-left:20px;margin:0">' + links.map(function (l) { return '<li><a href="' + esc_(l[1]) + '" target="_blank">' + esc_(l[0].slice(3)) + '</a></li>'; }).join('') + '</ol>' +
    '<p style="color:#666;font-size:13px">Folder: "' + esc_(fname) + '" inside "' + FOLDER_ + '". The pupil links are also on the right of the sheet.</p></div>';
  try {
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(480).setHeight(Math.min(560, 230 + n * 22)), 'Rapid Recall set made');
  } catch (e) { console.log(n + ' Rapid Recall quizzes made in ' + sub.getUrl()); }
}

function makeQuiz() {
  askPermission_();
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = main_();
  var quiz = readQuiz_(sh);
  if (quiz.bad) { say_('Row ' + quiz.bad + ' needs a right answer (green column) and at least one wrong answer (red columns).'); return; }
  if (!quiz.qs.length) { say_("No questions yet. Pick last lesson's topic, then press Get 4 questions."); return; }
  var title = quiz.title && !/^(pick a topic|(fast four|rapid recall): on madebyzack)/i.test(quiz.title) ? quiz.title : 'Rapid Recall';
  var qs = quiz.qs;
  ss.toast('Making your quiz...', 'Rapid Recall', 10);

  var tz = Session.getScriptTimeZone();
  var made = buildForm_(title + ' (' + Utilities.formatDate(new Date(), tz, 'd MMM') + ')', qs, null);
  var form = made.form, live = made.live, folderUrl = made.folderUrl;

  // remember the questions used, so Get 4 questions picks new ones next time
  remember_(ss, sh, qs);

  // links in the sheet (Last quiz made), so they are there even without the pop-up
  if (sh.getRange('H5').getDisplayValue() === 'Title') {
    sh.getRange('I5:I9').setValues([[form.getTitle()], [live], [form.getEditUrl()], [folderUrl], [Utilities.formatDate(new Date(), tz, 'EEE d MMM, HH:mm')]]);
  } else {
    sh.getRange('H1:I4').setValues([['Quiz made', form.getTitle()], ['Pupil link', live], ['Edit link', form.getEditUrl()], ['Folder', folderUrl]]);
  }

  var b = function (href, text, bg) {
    return '<a href="' + esc_(href) + '" target="_blank" style="display:inline-block;margin:4px 6px 4px 0;padding:9px 14px;border-radius:20px;background:' + bg + ';color:#fff;text-decoration:none;font-weight:bold">' + text + '</a>';
  };
  var html = '<div style="font:15px/1.5 Arial,sans-serif">' +
    '<p><b>' + esc_(form.getTitle()) + '</b> is ready: ' + qs.length + ' questions, answers and marks set.</p>' +
    '<p style="margin:0 0 4px">Link for pupils (click it, then Ctrl + C):</p>' +
    '<input value="' + esc_(live) + '" style="width:100%;box-sizing:border-box;font-size:15px;padding:7px" onclick="this.select()" readonly>' +
    '<p>' + b(live, 'Open the quiz', '#6d3bc7') + b(form.getEditUrl(), 'Edit / see answers', '#4a3d66') +
    (folderUrl ? b(folderUrl, 'Show in my folder', '#1e8c5a') : '') + '</p>' +
    '<p style="color:#666;font-size:13px">Saved in the "' + FOLDER_ + '" folder in your Google Drive. The links are also on the right of the sheet.</p></div>';
  try {
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(480).setHeight(300), 'Rapid Recall quiz made');
  } catch (e) { console.log('Quiz made. Pupil link: ' + live); }
}

function clearSheet() {
  var sh = main_();
  sh.getRange(FIRST_, 1, LAST_ - FIRST_ + 1, 6).clearContent();
  sh.getRange(TITLE_ROW_, 1).setValue('Pick a topic, then press Get 4 questions');
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
