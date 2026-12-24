const crypto = require('crypto');

function safeEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

const ALLOWED_ACTIONS = new Set([
  'getSignature',
  'draft',
  'send',
  'schedule',
  'listScheduled',
  'cancelScheduled',
]);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Dozwolona jest tylko metoda POST.' });
  }

  const gasUrl = (process.env.GAS_WEBAPP_URL || '').trim();
  const gasToken = (process.env.MAIL_STUDIO_TOKEN || process.env.GAS_TOKEN || '').trim();
  const appPin = (process.env.APP_ACCESS_PIN || '').trim();

  if (!gasUrl || !gasToken || !appPin) {
    return res.status(500).json({
      ok: false,
      error: 'Brakuje zmiennych środowiskowych na Vercelu (GAS_WEBAPP_URL, MAIL_STUDIO_TOKEN/GAS_TOKEN lub APP_ACCESS_PIN).',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (_) {
      return res.status(400).json({ ok: false, error: 'Nieprawidłowy format JSON.' });
    }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Puste lub nieprawidłowe żądanie.' });
  }

  const providedPin = typeof body.pin === 'string' ? body.pin : '';
  if (!providedPin || !safeEqual(providedPin, appPin)) {
    return res.status(401).json({
      ok: false,
      error: 'Nieprawidłowe hasło dostępu (APP_ACCESS_PIN).',
    });
  }

  if (!ALLOWED_ACTIONS.has(body.action)) {
    return res.status(400).json({ ok: false, error: 'Niedozwolona akcja.' });
  }

  try {
    const { pin, token: _ignoredToken, ...rest } = body;
    const forwardPayload = {
      ...rest,
      token: gasToken,
    };

    const gasResponse = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(forwardPayload),
      redirect: 'follow',
    });

    const text = await gasResponse.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      return res.status(502).json({
        ok: false,
        error: 'GAS nie zwrócił poprawnego JSON. Sprawdź GAS_WEBAPP_URL (/exec) i ustawienie „Kto ma dostęp: Każdy”.',
      });
    }

    return res.status(gasResponse.ok ? 200 : 502).json(data);
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: 'Błąd połączenia z GAS: ' + (err && err.message ? err.message : String(err)),
    });
  }
};
