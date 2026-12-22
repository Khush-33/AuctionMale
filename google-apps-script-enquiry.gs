/**
 * CricForge Rental Enquiry — Free Google Apps Script Mailer (Gmail)
 * Setup (takes ~60 seconds, $0/month):
 * 1. Go to https://script.google.com/ and click "New project".
 * 2. Replace Code.gs with this entire file and click Save.
 * 3. Click "Deploy" -> "New deployment" -> Type: "Web app".
 * 4. Execute as: "Me (khushjain8419@gmail.com)" | Who has access: "Anyone".
 * 5. Authorize once, copy the Web App URL (https://script.google.com/macros/s/.../exec),
 *    and paste it into GOOGLE_SCRIPT_ENQUIRY_URL in index.html.
 */

var ENQUIRY_TO_EMAIL = 'khushjain8419@gmail.com';

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    var fullName = String(body.fullName || '').trim();
    var email = String(body.email || '').trim().toLowerCase();
    var mobile = String(body.mobile || '').replace(/\D/g, '');
    var tournamentName = String(body.tournamentName || '').trim();
    var teamsCount = parseInt(body.teamsCount, 10) || 0;
    var packageName = String(body.packageName || 'Championship Suite').trim();
    var requirements = String(body.requirements || '').trim();
    var refCode = String(body.refCode || ('CF-ENQ-' + Math.floor(100000 + Math.random() * 900000)));

    if (fullName.length < 2 || !email || mobile.length < 10 || tournamentName.length < 2) {
      return jsonOut({ ok: false, error: 'Missing required enquiry details.' });
    }

    var esc = function (s) {
      return String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    };

    var subject = '[CricForge Enquiry] ' + tournamentName + ' (' + packageName + ') - ' + refCode;
    var textBody = [
      'New CricForge Rental Enquiry (' + refCode + ')',
      'Tournament: ' + tournamentName,
      'Package: ' + packageName,
      'Full Name: ' + fullName,
      'Email: ' + email,
      'WhatsApp / Mobile: ' + mobile,
      'Expected Teams: ' + teamsCount,
      'Requirements: ' + (requirements || 'None provided')
    ].join('\n');

    var htmlBody =
      '<div style="font-family:Arial,sans-serif;background:#141312;color:#E6E2DF;padding:24px;border-radius:8px;max-width:600px">' +
        '<div style="font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#80D5CB;font-weight:700;margin-bottom:6px">New CricForge Rental Enquiry</div>' +
        '<h2 style="margin:0 0 16px;color:#FFFFFF">' + esc(tournamentName) + '</h2>' +
        '<table style="width:100%;border-collapse:collapse;background:#1C1B1A;border:1px solid #58423B">' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">Reference</td><td style="padding:10px 12px;color:#80D5CB;font-weight:700;border-bottom:1px solid #58423B">' + esc(refCode) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">Full Name</td><td style="padding:10px 12px;color:#FFFFFF;border-bottom:1px solid #58423B">' + esc(fullName) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">Email</td><td style="padding:10px 12px;color:#FFFFFF;border-bottom:1px solid #58423B">' + esc(email) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">WhatsApp / Mobile</td><td style="padding:10px 12px;color:#FFFFFF;border-bottom:1px solid #58423B">' + esc(mobile) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">Package</td><td style="padding:10px 12px;color:#FFB59F;font-weight:700;border-bottom:1px solid #58423B">' + esc(packageName) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;border-bottom:1px solid #58423B">Expected Teams</td><td style="padding:10px 12px;color:#FFFFFF;border-bottom:1px solid #58423B">' + esc(teamsCount) + '</td></tr>' +
          '<tr><td style="padding:10px 12px;color:#DFC0B7;vertical-align:top">Requirements</td><td style="padding:10px 12px;color:#E6E2DF">' + (requirements ? esc(requirements).replace(/\n/g, '<br>') : '<em>None provided</em>') + '</td></tr>' +
        '</table>' +
      '</div>';

    MailApp.sendEmail({
      to: ENQUIRY_TO_EMAIL,
      replyTo: email,
      subject: subject,
      body: textBody,
      htmlBody: htmlBody
    });

    return jsonOut({ ok: true, refCode: refCode });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

