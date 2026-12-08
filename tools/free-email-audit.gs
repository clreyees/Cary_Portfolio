/**
 * Free email audit: saves requests from free-email-audit.html to a Google
 * Sheet and emails you a copy of each one.
 *
 * Set-up (about five minutes, see "Free email audit form" in README.md):
 * 1. Create a new Google Sheet, for example "Free email audit requests".
 * 2. In the sheet: Extensions > Apps Script. Delete the sample code, paste
 *    this whole file in and save.
 * 3. Deploy > New deployment > Select type: Web app.
 *    Execute as: Me. Who has access: Anyone. Deploy, then allow access.
 * 4. Copy the web app URL (it ends in /exec) and paste it into
 *    free-email-audit.html in place of YOUR_APPS_SCRIPT_URL.
 * 5. Optional, to keep the 12-month promise in the privacy notice:
 *    Triggers (clock icon) > Add trigger > purgeOldRequests,
 *    Time-driven, Month timer.
 *
 * "Anyone" only lets people send requests in. Nobody but you can open the
 * sheet or see what has been sent.
 */

const SHEET_NAME = 'Audit requests';
const NOTIFY_EMAIL = 'cary@twelvex.co.uk'; // leave '' to turn the email copy off
const KEEP_MONTHS = 12;
const HEADERS = ['Submitted', 'Full name', 'Business', 'Email', 'Source'];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Bots fill in the hidden checkbox; pretend it worked and save nothing
  if (p.botcheck) return reply_({ ok: true });

  const name = clean_(p.name, 120);
  const business = clean_(p.business, 160);
  const email = clean_(p.email, 254).toLowerCase();
  const source = clean_(p.source, 80) || 'Website';
  if (!name || !business || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return reply_({ ok: false, error: 'Please fill in every field.' });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date(), safe_(name), safe_(business), safe_(email), safe_(source)]);
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      replyTo: email,
      subject: 'Free email audit request: ' + business,
      body: [
        'New free email audit request',
        '',
        'Full name: ' + name,
        'Business: ' + business,
        'Email: ' + email,
        '',
        'Saved to: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
      ].join('\n'),
    });
  }

  return reply_({ ok: true });
}

// Visiting the web app URL in a browser shows this, to check it's live
function doGet() {
  return reply_({ ok: true, service: 'free-email-audit' });
}

// Deletes requests older than KEEP_MONTHS. Run it monthly with a trigger.
function purgeOldRequests() {
  const sheet = sheet_();
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - KEEP_MONTHS);
  const rows = sheet.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    const when = rows[i][0];
    if (when instanceof Date && when < cutoff) sheet.deleteRow(i + 1);
  }
}

function sheet_() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
  }
  return sheet;
}

function clean_(value, max) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
}

// Stops a value like =HYPERLINK(...) running as a formula in the sheet
function safe_(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
