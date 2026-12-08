import { sendAuthEmail, isEmailConfigured } from "../config/mailer.js";

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

export const sendContactMessage = async (req, res, next) => {
  try {
    const subject = typeof req.body.subject === "string" ? req.body.subject.trim() : "";
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";
    if (subject.length < 2 || subject.length > 120) {
      return res.status(400).json({ success: false, message: "Subject must be between 2 and 120 characters." });
    }
    if (message.length < 5 || message.length > 5000) {
      return res.status(400).json({ success: false, message: "Message must be between 5 and 5000 characters." });
    }
    const recipient = process.env.CONTACT_RECEIVER_EMAIL;
    if (!recipient || !isEmailConfigured()) {
      return res.status(503).json({ success: false, message: "Email service is not configured. Please try again later." });
    }
    const senderName = String(req.user.name || "Green Hour user").slice(0, 80);
    const senderEmail = req.user.email;
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");
    await sendAuthEmail({
      to: recipient,
      replyTo: { name: senderName, address: senderEmail },
      subject: `[Green Hour Contact] ${subject}`,
      text: `New message from Green Hour\n\nName: ${senderName}\nEmail: ${senderEmail}\nSubject: ${subject}\n\n${message}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#27313a"><h2 style="color:#47666a">New Green Hour message</h2><p><b>From:</b> ${escapeHtml(senderName)} (${escapeHtml(senderEmail)})</p><p><b>Subject:</b> ${safeSubject}</p><div style="padding:16px;background:#f3f6f6;border-radius:10px;line-height:1.7">${safeMessage}</div></div>`,
    });
    return res.json({ success: true, message: "Your message has been sent successfully." });
  } catch (error) {
    next(error);
  }
};
