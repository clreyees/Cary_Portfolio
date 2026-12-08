/**
 * Website forms: saves every message from the contact form (on every page)
 * and every request from the free email audit form to one private Google
 * Sheet, one tab per form, and emails you a copy of each.
 *
 * Set-up (about five minutes, see "Forms" in README.md):
 * 1. Create a new Google Sheet, for example "Website enquiries".
 * 2. In the sheet: Extensions > Apps Script. Delete the sample code, paste
 *    this whole file in and save.
 * 3. Deploy > New deployment > Select type: Web app.
 *    Execute as: Me. Who has access: Anyone. Deploy, then allow access.
 * 4. Copy the web app URL (it ends in /exec) and paste it into js/main.js
 *    in place of YOUR_APPS_SCRIPT_URL (FORMS_ENDPOINT, near the top).
 * 5. To keep the 12-month promise on the forms:
 *    Triggers (clock icon) > Add trigger > purgeOldEntries,
 *    Time-driven, Month timer.
 *
 * "Anyone" only lets people send messages in. Nobody but you can open the
 * sheet or see what has been sent.
 */

const NOTIFY_EMAIL = 'cary@twelvex.co.uk'; // leave '' to turn the email copies off
const KEEP_MONTHS = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FORMS = {
  contact: { sheet: 'Contact messages', headers: ['Submitted', 'Full name', 'Email', 'Message', 'Page'] },
  audit: { sheet: 'Audit requests', headers: ['Submitted', 'Full name', 'Business', 'Email', 'Source'] },
};

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Bots fill in the hidden checkbox; pretend it worked and save nothing
  if (p.botcheck) return reply_({ ok: true });

  const form = p.form === 'contact' ? 'contact' : 'audit';
  const name = clean_(p.name, 120);
  const email = clean_(p.email, 254).toLowerCase();
  let row, subject, lines;

  if (form === 'contact') {
    const message = clean_(p.message, 5000, true);
    const page = clean_(p.page, 200) || '/';
    if (!name || !EMAIL_RE.test(email)) {
      return reply_({ ok: false, error: 'Please enter your full name and a valid email.' });
    }
    row = [name, email, message, page];
    subject = 'Website message from ' + name;
    lines = ['New message from your website', '', 'Full name: ' + name, 'Email: ' + email,
             'Page: ' + page, '', message || '(No message)'];
  } else {
    const business = clean_(p.business, 160);
    const source = clean_(p.source, 80) || 'Website';
    if (!name || !business || !EMAIL_RE.test(email)) {
      return reply_({ ok: false, error: 'Please fill in every field.' });
    }
    row = [name, business, email, source];
    subject = 'Free email audit request: ' + business;
    lines = ['New free email audit request', '', 'Full name: ' + name, 'Business: ' + business,
             'Email: ' + email];
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_(form).appendRow([new Date()].concat(row.map(safe_)));
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      replyTo: email,
      subject: subject,
      body: lines.concat(['', 'Saved to: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl()]).join('\n'),
    });
  }

  return reply_({ ok: true });
}

// Visiting the web app URL in a browser shows this, to check it's live
function doGet() {
  return reply_({ ok: true, service: 'website-forms' });
}

// Deletes entries older than KEEP_MONTHS from every tab. Run it monthly
// with a trigger.
function purgeOldEntries() {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - KEEP_MONTHS);
  Object.keys(FORMS).forEach((form) => {
    const sheet = sheet_(form);
    const rows = sheet.getDataRange().getValues();
    for (let i = rows.length - 1; i >= 1; i--) {
      const when = rows[i][0];
      if (when instanceof Date && when < cutoff) sheet.deleteRow(i + 1);
    }
  });
}

function sheet_(form) {
  const { sheet: title, headers } = FORMS[form];
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(title);
  if (!sheet) {
    sheet = book.insertSheet(title);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
  }
  return sheet;
}

// Trims, caps the length and strips control characters (line breaks are
// kept only where keepLines is true, for the message)
function clean_(value, max, keepLines) {
  let s = String(value || '').replace(/\r\n?/g, '\n');
  s = keepLines
    ? s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n')
    : s.replace(/[\u0000-\u001f\u007f]+/g, ' ');
  return s.trim().slice(0, max);
}

// Stops a value like =HYPERLINK(...) running as a formula in the sheet
function safe_(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
