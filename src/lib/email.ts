const RESEND_ENDPOINT = "https://api.resend.com/emails";

export function isEmailVerificationConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.NEXTAUTH_URL);
}

export async function sendVerificationEmail(email: string, name: string, token: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.NEXTAUTH_URL;

  if (!apiKey || !from || !appUrl) {
    throw new Error("Email verification is not configured. Set RESEND_API_KEY, EMAIL_FROM, and NEXTAUTH_URL.");
  }

  const verificationUrl = `${appUrl.replace(/\/$/, "")}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Verify your ICPC AAST Aswan account",
      html: `<p>Hello ${escapeHtml(name)},</p><p>Verify your email to activate your account:</p><p><a href="${verificationUrl}">Verify email address</a></p><p>This link expires in 24 hours.</p>`,
    }),
  });

  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error("[EMAIL_PROVIDER_ERROR]", response.status, providerMessage);
    throw new Error("The verification email could not be sent. Check the Resend sender configuration.");
  }
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}
