/**
 * CUBS site survey: receives submissions from the site picker and stores them in a Google Sheet.
 *
 * The site picker sends one POST per submission, body = JSON text:
 *   { "sent": "<ISO time>", "rows": [ [name, role_or_organisation, email, town, choice, site, reason,
 *                                       type, comment, why, priorities, submission_id, submitted_at_sgt], ... ] }
 * (18 rows: 6 towns x 3 choices; empty choices have an empty site.)
 * Rows are written in the order sent, so the Sheet's columns match the CSV copy the reviewer saves,
 * followed by received_at (the time Google received it).
 * A reviewer who submits again adds 18 new rows with a new submission_id: keep the latest per email.
 *
 * To replace the script that already receives the survey (keeps the same URL):
 *   1. Open your responses Sheet > Extensions > Apps Script. Select all of the old code, paste this file
 *      over it, Save. (If the script is not attached to the Sheet, set SPREADSHEET_ID below.)
 *   2. Deploy > Manage deployments > select the active Web app > Edit (pencil) > Version: New version >
 *      Deploy. Allow the permissions it asks for. Do NOT use "New deployment": that makes a new URL.
 *   3. Open the /exec URL in a private browser window: it should say "CUBS survey endpoint is live".
 *
 * New setup from scratch: create a Sheet > Extensions > Apps Script > paste > Save >
 * Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone. Put the /exec URL in the
 * "submit" value inside CUBS_Site_Selection_2026-12-16/CUBS_Site_Picker_2026-12-16.html.
 * Access must be "Anyone": anything else and submissions fail without an error on the page.
 */

var SHEET_NAME = '';               // tab to write to; '' = the first tab (where responses already are)
var SPREADSHEET_ID = '';           // only for a script not attached to the Sheet: the ID from the Sheet's URL
var NOTIFY_EMAIL = '';             // e.g. 'team@example.org' for an email with a CSV of each submission
var HEADER = ['name', 'role_or_organisation', 'email', 'town', 'choice', 'site', 'reason', 'type',
              'comment', 'why', 'priorities', 'submission_id', 'submitted_at_sgt', 'received_at'];
var COLS = 13, MAX_ROWS = 60, MAX_CELL = 5000;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var rows = data.rows;
    if (!Array.isArray(rows) || !rows.length || rows.length > MAX_ROWS) return reply({ ok: false, error: 'bad rows' });
    var now = new Date(), fallbackId = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    var out = rows.map(function (r) {
      if (!Array.isArray(r)) r = [];
      var cells = [];
      for (var i = 0; i < COLS; i++) cells.push(clean(r[i]));
      if (!cells[11]) cells[11] = fallbackId;   // older page versions sent no ID
      return cells.concat([now]);
    });
    var id = out[0][11];
    lock.waitLock(20000);
    var sh = sheet();
    sh.getRange(sh.getLastRow() + 1, 1, out.length, HEADER.length).setValues(out);
    lock.releaseLock();
    if (NOTIFY_EMAIL) notify(id, out);
    return reply({ ok: true, id: id });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

// Open the /exec URL in a browser to check that the deployment is live and public.
function doGet() {
  return ContentService.createTextOutput('CUBS survey endpoint is live');
}

function book() {
  return SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function sheet() {
  var ss = book();
  var sh = SHEET_NAME ? (ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME)) : ss.getSheets()[0];
  if (sh.getMaxColumns() < HEADER.length) sh.insertColumnsAfter(sh.getMaxColumns(), HEADER.length - sh.getMaxColumns());
  if (sh.getLastRow() === 0) { sh.appendRow(HEADER); sh.setFrozenRows(1); return sh; }
  // an existing sheet with the old 11 headers: fill in the missing header cells, leave the rest alone
  var top = sh.getRange(1, 1, 1, HEADER.length).getValues()[0];
  if (String(top[0]).trim() === 'name') {
    for (var i = 0; i < HEADER.length; i++) if (top[i] === '') sh.getRange(1, i + 1).setValue(HEADER[i]);
  }
  return sh;
}

// Text only: a leading = + - @ would make Sheets run the cell as a formula.
function clean(v) {
  var s = v == null ? '' : String(v).slice(0, MAX_CELL);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function notify(id, out) {
  var csv = [HEADER].concat(out).map(function (r) {
    return r.map(function (x) {
      x = x instanceof Date ? x.toISOString() : String(x);
      return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x;
    }).join(',');
  }).join('\n');
  var who = out[0][0] || 'someone';
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'CUBS site survey: new submission from ' + who,
    body: 'New submission ' + id + ' from ' + who + ' (' + (out[0][2] || 'no email') + ').\n' +
          'All responses: ' + book().getUrl(),
    attachments: [Utilities.newBlob('\ufeff' + csv, 'text/csv', 'CUBS_submission_' + id + '.csv')]
  });
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
