import nodemailer from 'nodemailer';

let transporter = null;

const isMailConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

const getTransporter = () => {
  if (!isMailConfigured()) return null;

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      },
      pool: true,
      maxConnections: 3,
      maxMessages: 100
    });
  }

  return transporter;
};

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildPasswordResetEmail = ({ name, resetUrl }) => ({
  subject: 'Reset your SkillConnect Kerala password',
  text: [
    `Hello ${name || 'there'},`,
    '',
    'We received a request to reset the password for your SkillConnect Kerala account.',
    `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    '',
    'If you did not request a password reset, you can safely ignore this email.'
  ].join('\n'),
  html: `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
      <h2 style="color: #0d9488;">SkillConnect Kerala</h2>
      <p>Hello ${escapeHtml(name || 'there')},</p>
      <p>We received a request to reset the password for your SkillConnect Kerala account.</p>
      <p style="margin: 28px 0;">
        <a href="${escapeHtml(resetUrl)}"
           style="background: #0d9488; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">
        This link is valid for 1 hour. If you did not request a password reset, you can safely ignore this email.
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8;">SkillConnect Kerala — connecting verified skilled workers with employers.</p>
    </div>
  `
});

export const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  const mailer = getTransporter();

  if (!mailer) {
    console.warn('SMTP is not configured. Password reset email was not sent.');
    return false;
  }

  const { subject, text, html } = buildPasswordResetEmail({ name, resetUrl });

  await mailer.sendMail({
    from: process.env.EMAIL_FROM || `SkillConnect Kerala <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html
  });

  return true;
};

export const sendCertificateStatusEmail = async ({ to, name, certificateTitle, action, reason }) => {
  const mailer = getTransporter();
  if (!mailer) {
    console.warn('SMTP is not configured. Certificate status email was not sent.');
    return false;
  }
  const label = action === 'approve' ? 'approved' : action === 'revoke' ? 'revoked' : 'rejected';
  const reasonText = reason ? `\nReason: ${reason}` : '';
  try {
    await mailer.sendMail({
      from: process.env.EMAIL_FROM || `SkillConnect Kerala <${process.env.SMTP_USER}>`,
      to,
      subject: `Certificate ${label} - SkillConnect Kerala`,
      text: `Hello ${name || 'there'},\n\nYour certificate "${certificateTitle || 'Professional Certificate'}" was ${label}.${reasonText}\n\nSign in to SkillConnect Kerala for details.`,
      html: `<p>Hello ${escapeHtml(name || 'there')},</p><p>Your certificate <strong>${escapeHtml(certificateTitle || 'Professional Certificate')}</strong> was ${escapeHtml(label)}.</p>${reason ? `<p>Reason: ${escapeHtml(reason)}</p>` : ''}<p>Sign in to SkillConnect Kerala for details.</p>`
    });
    return true;
  } catch (error) {
    console.error('Certificate status email failed:', error.message);
    return false;
  }
};

export const verifyMailConnection = async () => {
  const mailer = getTransporter();
  if (!mailer) return false;
  try {
    await mailer.verify();
    return true;
  } catch (error) {
    console.error('SMTP connection verification failed:', error.message);
    return false;
  }
};

export default {
  isMailConfigured,
  sendPasswordResetEmail,
  sendCertificateStatusEmail,
  verifyMailConnection
};
