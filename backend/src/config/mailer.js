import nodemailer from "nodemailer";

let transporter;
const isSmtpConfigured = () => Boolean(
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS,
);

const getTransporter = () => {
  if (!isSmtpConfigured()) {
    throw new Error("SMTP is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASS in backend/.env.");
  }

  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : port === 465;

    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
  }

  return transporter;
};

export const sendAuthEmail = async ({ to, subject, html, text, attachments = [], replyTo }) => {
  const from = process.env.EMAIL_FROM || `Green Hour <${process.env.SMTP_USER}>`;
  return getTransporter().sendMail({ from, to, subject, html, text, attachments, ...(replyTo ? { replyTo } : {}) });
};

export const verifySmtpConnection = async () => getTransporter().verify();
export const isEmailConfigured = isSmtpConfigured;
