const RESEND_ENDPOINT = "https://api.resend.com/emails";

export function isEmailVerificationConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.NEXTAUTH_URL);
}

async function sendEmail(to: string, subject: string, html: string, failureMessage: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from || !process.env.NEXTAUTH_URL) {
    throw new Error("Email verification is not configured. Set RESEND_API_KEY, EMAIL_FROM, and NEXTAUTH_URL.");
  }

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });
  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error("[EMAIL_PROVIDER_ERROR]", response.status, providerMessage);
    throw new Error(failureMessage);
  }
}

export function sendVerificationEmail(email: string, name: string, token: string) {
  const appUrl = process.env.NEXTAUTH_URL;
  if (!appUrl) throw new Error("NEXTAUTH_URL is required for email verification.");
  const verificationUrl = `${appUrl.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  return sendEmail(
    email,
    "Verify your ICPC AAST Aswan account",
    `<p>Hello ${escapeHtml(name)},</p><p><a href="${verificationUrl}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`,
    "The verification email could not be sent. Check the Resend sender configuration."
  );
}

export function sendMagicLinkEmail(email: string, name: string, token: string) {
  const appUrl = process.env.NEXTAUTH_URL;
  if (!appUrl) throw new Error("NEXTAUTH_URL is required for email verification.");
  const loginUrl = `${appUrl.replace(/\/$/, "")}/login?token=${encodeURIComponent(token)}`;
  return sendEmail(
    email,
    "Your ICPC AAST Aswan sign-in link",
    `<p>Hello ${escapeHtml(name)},</p><p><a href="${loginUrl}">Sign in securely</a></p><p>This link expires in 15 minutes and can only be used once.</p>`,
    "The sign-in email could not be sent. Check the Resend sender configuration."
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}
