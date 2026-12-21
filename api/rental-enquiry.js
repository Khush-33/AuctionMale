// Serverless Vercel endpoint for CricForge SaaS Rental Enquiries
// Sends validated enquiries via Resend using server-only environment variables.

const ALLOWED_PACKAGES = new Set([
  'Single Season Pass',
  'Championship Suite',
  'Academy & Network',
]);

// Best-effort in-memory deduplication cache across warm serverless invocations
const recentSubmissions = new Map();
const DEDUP_WINDOW_MS = 5 * 60 * 1000;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeMobile(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function cleanupDedup(now) {
  for (const [key, ts] of recentSubmissions.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) recentSubmissions.delete(key);
  }
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');

  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 32 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Allow', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message || 'Invalid request body.' });
  }

  const fullName = String(body.fullName || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const mobile = normalizeMobile(body.mobile || '');
  const tournamentName = String(body.tournamentName || '').trim();
  const teamsCount = Number.parseInt(String(body.teamsCount ?? ''), 10);
  const packageName = String(body.packageName || '').trim();
  const requirements = String(body.requirements || '').trim();

  if (fullName.length < 2 || fullName.length > 80) {
    return res.status(400).json({ ok: false, field: 'fullName', error: 'Please enter your full name (2–80 characters).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 140) {
    return res.status(400).json({ ok: false, field: 'email', error: 'Please enter a valid email address.' });
  }
  if (!/^\d{10,15}$/.test(mobile)) {
    return res.status(400).json({ ok: false, field: 'mobile', error: 'Please enter a valid 10-digit WhatsApp or mobile number.' });
  }
  if (tournamentName.length < 2 || tournamentName.length > 100) {
    return res.status(400).json({ ok: false, field: 'tournamentName', error: 'Please enter your tournament name.' });
  }
  if (!Number.isInteger(teamsCount) || teamsCount < 2 || teamsCount > 128) {
    return res.status(400).json({ ok: false, field: 'teamsCount', error: 'Expected number of teams must be between 2 and 128.' });
  }
  if (!ALLOWED_PACKAGES.has(packageName)) {
    return res.status(400).json({ ok: false, field: 'packageName', error: 'Please choose a valid tournament package.' });
  }
  if (requirements.length > 1000) {
    return res.status(400).json({ ok: false, field: 'requirements', error: 'Additional requirements must be under 1000 characters.' });
  }

  const now = Date.now();
  cleanupDedup(now);
  const dedupKey = `${email}|${mobile}|${tournamentName.toLowerCase()}|${packageName}`;
  if (recentSubmissions.has(dedupKey)) {
    return res.status(429).json({
      ok: false,
      code: 'DUPLICATE_SUBMISSION',
      error: 'An enquiry for this tournament was just submitted. Please wait a few minutes before resending.'
    });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      code: 'EMAIL_NOT_CONFIGURED',
      error: 'Email service is not configured on the server (missing RESEND_API_KEY).'
    });
  }

  const toEmail = (process.env.ENQUIRY_TO_EMAIL || 'khushjain8419@gmail.com').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'CricForge Enquiries <onboarding@resend.dev>').trim();
  const refCode = `CF-ENQ-${Math.floor(100000 + Math.random() * 900000)}`;

  const htmlBody = `
    <div style="font-family:Inter,Arial,sans-serif;background:#04131E;color:#FFFFFF;padding:28px;border-radius:12px;max-width:600px">
      <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#10B981;font-weight:700;margin-bottom:6px">
        New CricForge Rental Enquiry
      </div>
      <h2 style="margin:0 0 18px;font-size:22px;color:#FFFFFF">${escapeHtml(tournamentName)}</h2>
      <table style="width:100%;border-collapse:collapse;background:#061826;border:1px solid #1B3B52;border-radius:8px;overflow:hidden">
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">Reference</td><td style="padding:10px 14px;color:#10B981;font-weight:700;border-bottom:1px solid #102B3F">${escapeHtml(refCode)}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">Full Name</td><td style="padding:10px 14px;color:#FFFFFF;border-bottom:1px solid #102B3F">${escapeHtml(fullName)}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">Email</td><td style="padding:10px 14px;color:#FFFFFF;border-bottom:1px solid #102B3F">${escapeHtml(email)}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">WhatsApp / Mobile</td><td style="padding:10px 14px;color:#FFFFFF;border-bottom:1px solid #102B3F">${escapeHtml(mobile)}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">Preferred Package</td><td style="padding:10px 14px;color:#FF7A2F;font-weight:700;border-bottom:1px solid #102B3F">${escapeHtml(packageName)}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;border-bottom:1px solid #102B3F">Expected Teams</td><td style="padding:10px 14px;color:#FFFFFF;border-bottom:1px solid #102B3F">${escapeHtml(String(teamsCount))}</td></tr>
        <tr><td style="padding:10px 14px;color:#94A3B8;font-size:13px;vertical-align:top">Requirements</td><td style="padding:10px 14px;color:#E2E8F0">${requirements ? escapeHtml(requirements).replace(/\n/g, '<br>') : '<em>None provided</em>'}</td></tr>
      </table>
    </div>
  `;

  const textBody = [
    `New CricForge Rental Enquiry (${refCode})`,
    `Tournament: ${tournamentName}`,
    `Package: ${packageName}`,
    `Full Name: ${fullName}`,
    `Email: ${email}`,
    `WhatsApp / Mobile: ${mobile}`,
    `Expected Teams: ${teamsCount}`,
    `Additional Requirements: ${requirements || 'None provided'}`
  ].join('\n');

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `[CricForge Enquiry] ${tournamentName} (${packageName}) — ${refCode}`,
        html: htmlBody,
        text: textBody
      })
    });

    const data = await resendRes.json().catch(() => ({}));
    if (!resendRes.ok) {
      return res.status(502).json({
        ok: false,
        code: 'EMAIL_PROVIDER_ERROR',
        error: data.message || `Email delivery failed (${resendRes.status}).`
      });
    }

    recentSubmissions.set(dedupKey, now);
    return res.status(200).json({
      ok: true,
      id: data.id || null,
      refCode,
      message: 'Enquiry sent successfully.'
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      code: 'EMAIL_NETWORK_ERROR',
      error: 'Unable to reach email service right now. Please try again.'
    });
  }
};

