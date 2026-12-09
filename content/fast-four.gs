/**
 * Fast Four: turns the questions in this sheet into a self-marking Google Forms quiz.
 * From MadeByZack.co.uk/teach/fast-four/
 *
 * How the sheet is laid out (the website's Copy button fills it for you):
 *   Cell A1: the quiz title
 *   Row 2 onwards, one question per row:
 *   A question | B right answer | C wrong | D wrong | E wrong | F why (pupils see it after they submit)
 * You can also type your own questions in the same layout.
 */

var HINT_ = 'Fast Four: on MadeByZack.co.uk/teach/fast-four/ press Copy for Google Sheets, then click this cell and press Ctrl + V';

// Adds the Fast Four menu when the sheet opens. If the sheet is empty, A1 says what to do.
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('Fast Four')
      .addItem('Make quiz', 'makeQuiz')
      .addItem('Clear the sheet', 'clearSheet')
      .addToUi();
  } catch (e) {}
  var sh = SpreadsheetApp.getActiveSheet();
  if (sh.getLastRow() === 0) sh.getRange('A1').setValue(HINT_);
}

// Shows a message as a pop-up in the sheet, or in the log when run from the code page.
function say_(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
}

function makeQuiz() {
  var rows = SpreadsheetApp.getActiveSheet().getDataRange().getDisplayValues();
  var title = clean_(rows.length ? rows[0][0] : '');
  if (!title || title === HINT_) title = 'Fast Four';
  var qs = [];
  for (var r = 1; r < rows.length; r++) {
    var row = rows[r].map(clean_);
    while (row.length < 6) row.push('');
    if (!row[0]) { if (qs.length) break; continue; }   // stop at the first empty row after the questions
    var seen = {}, opts = [];
    [row[1], row[2], row[3], row[4]].forEach(function (o) {
      if (o && !seen[o.toLowerCase()]) { seen[o.toLowerCase()] = 1; opts.push(o); }
    });
    if (!row[1] || opts.length < 2) {
      say_('Row ' + (r + 1) + ' needs a right answer in column B and at least one wrong answer in columns C to E.');
      return;
    }
    qs.push({ q: row[0], right: row[1], opts: opts, why: row[5] });
  }
  if (!qs.length) {
    say_('No questions yet.\n\nOn MadeByZack.co.uk/teach/fast-four/ pick last lesson\'s topic, press Copy, then click cell A1 here and paste.');
    return;
  }

  var day = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'd MMM');
  var form = FormApp.create(title + ' (' + day + ')');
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
  var html = '<div style="font:16px/1.5 Arial,sans-serif">' +
    '<p><b>' + esc_(form.getTitle()) + '</b> is ready, with ' + qs.length + ' questions, answers and marks set.</p>' +
    '<p>Link for pupils:<br><input value="' + esc_(live) + '" style="width:100%;font-size:15px;padding:6px" onclick="this.select()" readonly></p>' +
    '<p><a href="' + esc_(live) + '" target="_blank">Open the quiz</a> &nbsp;|&nbsp; ' +
    '<a href="' + esc_(form.getEditUrl()) + '" target="_blank">Edit it or see answers</a></p>' +
    '<p style="color:#666;font-size:14px">It is also saved in your Google Drive.</p></div>';
  // Links also go in the sheet (column H), so they are there even without the pop-up
  var sh = SpreadsheetApp.getActiveSheet();
  sh.getRange('H1:I3').setValues([['Quiz made', form.getTitle()], ['Pupil link', live], ['Edit link', form.getEditUrl()]]);
  try {
    SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(html).setWidth(460).setHeight(270), 'Fast Four quiz made');
  } catch (e) { console.log('Quiz made. Pupil link: ' + live + '  (also in cell I2 of the sheet)'); }
}


// The website puts ' in front of answers like 00001101 so Sheets keeps them as text. Take it off again.
function clean_(v) {
  v = String(v == null ? '' : v).trim();
  return v.charAt(0) === "'" ? v.slice(1).trim() : v;
}

function shuffle_(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function clearSheet() {
  var sh = SpreadsheetApp.getActiveSheet();
  sh.clearContents();
  sh.getRange('A1').setValue(HINT_);
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
