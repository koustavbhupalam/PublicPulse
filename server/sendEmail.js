import nodemailer from "nodemailer";

export async function sendVerificationEmail({ to, code }) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    throw new Error("SMTP_USER or SMTP_PASS is not configured");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Public Pulse" <${user}>`,
    to,
    subject: "Your Public Pulse verification code",
    html: `<p>Your 6-digit verification code is <strong>${code}</strong>. It expires in 15 minutes.</p>`,
  });
}
