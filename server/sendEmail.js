export async function sendVerificationEmail({ to, code }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    throw new Error("BREVO_API_KEY or BREVO_SENDER_EMAIL is not configured");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Public Pulse", email: senderEmail },
        to: [{ email: to }],
        subject: "Your Public Pulse verification code",
        htmlContent: `<p>Your 6-digit verification code is <strong>${code}</strong>. It expires in 15 minutes.</p>`,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Brevo error (${response.status}): ${errorBody}`);
    }
  } finally {
    clearTimeout(timeout);
  }
}
