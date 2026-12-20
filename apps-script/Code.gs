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
 * Setup (once):
 *   1. Create a Google Sheet. Extensions > Apps Script. Paste this file. Save.
 *   2. Optional: set NOTIFY_EMAIL below to get an email with a CSV of each submission.
 *   3. Deploy > New deployment > type "Web app".
 *        Execute as: Me.   Who has access: Anyone.   (Anything else and submissions fail silently.)
 *   4. Copy the Web app URL (ends in /exec). It must match the "submit" URL inside
 *      CUBS_Site_Selection_2026-12-16/CUBS_Site_Picker_2026-12-16.html.
 *   5. Open the /exec URL in a private browser window: it should say "CUBS survey endpoint is live".
 *
 * When you change this code: Deploy > Manage deployments > Edit (pencil) > Version: New version.
 * That keeps the same URL. "New deployment" makes a NEW URL, and the page would need updating.
 */

var SHEET_NAME = 'Responses';
var NOTIFY_EMAIL = '';            // e.g. 'team@example.org'; leave '' for no email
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

function sheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) { sh.appendRow(HEADER); sh.setFrozenRows(1); }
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
          'All responses: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
    attachments: [Utilities.newBlob('\ufeff' + csv, 'text/csv', 'CUBS_submission_' + id + '.csv')]
  });
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
