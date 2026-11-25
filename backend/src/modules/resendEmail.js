/**
 * Official Resend Transactional Email Adapter for Ilha dos Sonhos (OTP / Magic Link).
 *
 * Official API: POST https://api.resend.com/emails
 * Security & Compliance Guarantees:
 * - Reads RESEND_API_KEY exclusively from Cloudflare Worker secret env (never in frontend/APK/repo).
 * - Requires explicit RESEND_FROM_EMAIL AND RESEND_DOMAIN_VERIFIED === 'true' before sending
 *   (NEVER invents a sender address or assumes domain verification).
 * - NEVER logs OTP codes, API keys, or recipient emails.
 * - Fails closed when unconfigured or when Resend returns an error (no fake sessions).
 */

export const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Checks whether Resend is explicitly configured AND its sending domain has been verified by the owner.
 */
export function isResendConfigured(env) {
  const apiKey = typeof env?.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const fromEmail = typeof env?.RESEND_FROM_EMAIL === 'string' ? env.RESEND_FROM_EMAIL.trim() : '';
  const domainVerified = env?.RESEND_DOMAIN_VERIFIED === 'true';

  if (!apiKey || !apiKey.startsWith('re_')) {
    return { ready: false, reason: 'RESEND_API_KEY_MISSING' };
  }
  if (!fromEmail || !fromEmail.includes('@')) {
    return { ready: false, reason: 'RESEND_FROM_EMAIL_MISSING' };
  }
  if (!domainVerified) {
    return { ready: false, reason: 'RESEND_DOMAIN_NOT_VERIFIED' };
  }
  return { ready: true, reason: 'OK', apiKey, fromEmail };
}

/**
 * Builds Portuguese transactional OTP email content (plain text + clean HTML).
 */
export function buildPortugueseOtpEmail({ otpCode, expiresMinutes = 10 }) {
  const subject = 'Seu código de acesso — Ilha dos Sonhos';
  const text = [
    'Olá!',
    '',
    'Recebemos uma solicitação para vincular ou recuperar sua carteira no jogo Ilha dos Sonhos.',
    '',
    `Seu código de verificação (uso único): ${otpCode}`,
    '',
    `Este código expira em ${expiresMinutes} minutos e só pode ser utilizado uma única vez.`,
    'Nunca compartilhe este código com outras pessoas.',
    '',
    'Se você não solicitou este acesso, basta ignorar este e-mail com segurança.',
    '',
    '— Equipe Ilha dos Sonhos',
  ].join('\n');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b0c10;color:#eef2f7;border-radius:14px;border:1px solid #232632;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#ff4d67;font-weight:700;">ILHA DOS SONHOS</p>
      <h1 style="margin:0 0 14px;font-size:20px;color:#ffffff;">Seu código de acesso</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#cbd5e1;">
        Recebemos uma solicitação para vincular ou recuperar sua carteira no jogo <strong>Ilha dos Sonhos</strong>.
      </p>
      <div style="margin:18px 0;padding:16px;text-align:center;background:#141722;border:1px solid #2e3345;border-radius:10px;">
        <div style="font-size:11px;letter-spacing:0.1em;text-transform:uppercase;color:#94a3b8;margin-bottom:6px;">CÓDIGO DE VERIFICAÇÃO (USO ÚNICO)</div>
        <div style="font-size:32px;font-weight:900;letter-spacing:0.22em;color:#ffd15b;">${otpCode}</div>
      </div>
      <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#cbd5e1;">
        Este código é válido por <strong>${expiresMinutes} minutos</strong> e funciona apenas uma vez. Nunca compartilhe este código com terceiros.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;">
        Se você não solicitou este acesso, ignore esta mensagem com segurança.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

/**
 * Creates a Resend email sender bound to the Worker's env secrets.
 * Returns null if Resend is not fully configured & domain-verified (fail-closed!).
 */
export function createResendSender(env, { fetchFn = fetch } = {}) {
  const status = isResendConfigured(env);
  if (!status.ready) return null;

  return async function sendOtpViaResend({ to, otpCode, expiresMinutes = 10 }) {
    const { subject, text, html } = buildPortugueseOtpEmail({ otpCode, expiresMinutes });
    const res = await fetchFn(RESEND_API_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${status.apiKey}`,
      },
      body: JSON.stringify({
        from: status.fromEmail,
        to: [to],
        subject,
        text,
        html,
      }),
    });

    if (!res.ok) {
      // Never log or expose API key, OTP, or recipient email in errors
      throw new Error(`RESEND_HTTP_${res.status}`);
    }

    const data = await res.json().catch(() => ({}));
    return { ok: true, messageId: data?.id || null };
  };
}
