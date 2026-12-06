import { fileURLToPath } from "node:url";

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));

const appUrl = () => (process.env.APP_BASE_URL || (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim()).replace(/\/+$/, "");

const emailLayout = ({ preheader, name, title, intro, content, footer }) => {
  const safeName = escapeHtml(name || "there");
  const logoUrl = "cid:greenhour-logo@greenhour.app";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#22262e;font-family:Arial,Helvetica,sans-serif;color:#d8dee9;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#22262e;padding:34px 14px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;border:1px solid #3d4653;background:#292e38;">
        <tr><td style="padding:30px 34px 24px;border-bottom:1px solid #3d4653;">
          <table role="presentation" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td valign="middle" style="padding-right:12px;">
                <img src="${logoUrl}" width="42" height="42" alt="Green Hour" style="display:block;width:42px;height:42px;border:0;object-fit:contain;">
              </td>
              <td valign="middle" style="font-size:19px;line-height:1.2;font-weight:700;letter-spacing:-.5px;color:#f0f3f5;">Green Hour</td>
            </tr>
          </table>
          <p style="margin:23px 0 0;color:#a8c4c8;font-size:10px;line-height:1.5;font-weight:700;letter-spacing:2px;">TRACK YOUR TIME. UNDERSTAND YOUR PROGRESS.</p>
        </td></tr>
        <tr><td style="padding:32px 34px 34px;">
          <p style="margin:0 0 9px;color:#a8c4c8;font-size:12px;line-height:1.5;">Hello ${safeName},</p>
          <h1 style="margin:0 0 14px;color:#f0f3f5;font-size:27px;line-height:1.2;font-weight:650;letter-spacing:-.7px;">${escapeHtml(title)}</h1>
          <p style="margin:0 0 23px;color:#b8c2ce;font-size:14px;line-height:1.8;">${intro}</p>
          ${content}
          <p style="margin:27px 0 0;color:#aab4c0;font-size:12px;line-height:1.7;">${footer}</p>
        </td></tr>
        <tr><td style="padding:18px 34px;border-top:1px solid #3d4653;background:#252a33;">
          <p style="margin:0;color:#8f9aa8;font-size:11px;line-height:1.7;">© ${new Date().getFullYear()} Green Hour. Make every hour count.</p>
          <p style="margin:4px 0 0;color:#788493;font-size:10px;line-height:1.6;">This is an automated account email. Please do not reply directly.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
};

const button = (href, label) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#b9c9cd" style="background:#b9c9cd;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 21px;color:#20262d;text-decoration:none;font-size:13px;line-height:1.2;font-weight:700;">${escapeHtml(label)}</a></td></tr></table>`;

export const welcomeEmail = ({ name }) => {
  const loginUrl = `${appUrl()}/login`;
  const html = emailLayout({
    preheader: "Your Green Hour account is ready. Start making your hours count.",
    name,
    title: "Welcome to Green Hour.",
    intro: "Your account is ready. Green Hour gives you a calm, clear way to track focused work, understand your daily rhythm, and see your progress over time.",
    content: `<div style="margin:0 0 24px;padding:17px 18px;border:1px solid #46515b;background:#252b34;">
      <p style="margin:0 0 7px;color:#d8dee9;font-size:13px;font-weight:700;">A good place to begin</p>
      <p style="margin:0;color:#aeb9c5;font-size:12px;line-height:1.8;">Start a focus session, add a short note when you finish, and let your daily, monthly, and yearly summaries tell the story.</p>
    </div>
    ${button(loginUrl, "Open Green Hour")}`,
    footer: "If you did not create this account, you can safely ignore this message.",
  });
  const text = `Welcome to Green Hour, ${name || "there"}! Your account is ready. Start tracking focused work and explore your progress: ${loginUrl}. If you did not create this account, you can ignore this email.`;
  return {
    subject: "Welcome to Green Hour",
    html,
    text,
    attachments: [{
      filename: "greenhour-logo.png",
      path: fileURLToPath(new URL("../assets/greenhour-logo.png", import.meta.url)),
      cid: "greenhour-logo@greenhour.app",
      contentDisposition: "inline",
    }],
  };
};

export const recoveryEmail = ({ name, code, webLink, mobileLink }) => {
  const html = emailLayout({
    preheader: "Your Green Hour password reset code and secure sign-in link.",
    name,
    title: "Your account access link.",
    intro: "Use the one-time code below to choose a new password, or use the secure link to sign in directly.",
    content: `<div style="margin:0 0 23px;padding:20px 18px;border:1px solid #46515b;background:#252b34;text-align:center;">
      <p style="margin:0 0 10px;color:#aeb9c5;font-size:10px;font-weight:700;letter-spacing:1.5px;">YOUR 6-DIGIT RESET CODE</p>
      <p style="margin:0;color:#f0f3f5;font-size:31px;line-height:1.3;font-weight:700;letter-spacing:9px;">${escapeHtml(code)}</p>
      <p style="margin:9px 0 0;color:#aeb9c5;font-size:11px;">Expires in 5 minutes</p>
    </div>
    <p style="margin:0 0 13px;color:#d8dee9;font-size:13px;font-weight:700;">Or sign in without a password</p>
    ${button(webLink, "Sign in to Green Hour")}
    <p style="margin:17px 0 0;color:#aeb9c5;font-size:11px;line-height:1.7;">This secure link expires in 5 minutes and can only be used once.</p>
    ${mobileLink ? `<p style="margin:10px 0 0;color:#aeb9c5;font-size:11px;line-height:1.7;">Mobile app: <a href="${escapeHtml(mobileLink)}" style="color:#b9c9cd;">Open Green Hour</a></p>` : ""}`,
    footer: "If you did not request account recovery, ignore this email. Your password will not change unless you use the reset code.",
  });
  const text = `Green Hour account recovery\n\nYour 6-digit password reset code is: ${code}\nIt expires in 5 minutes.\n\nSign in directly with this one-time link: ${webLink}\nThe link expires in 5 minutes and can only be used once.${mobileLink ? `\n\nOpen the mobile app: ${mobileLink}` : ""}\n\nIf you did not request this, ignore this email.`;
  return {
    subject: "Your Green Hour account recovery",
    html,
    text,
    attachments: [{
      filename: "greenhour-logo.png",
      path: fileURLToPath(new URL("../assets/greenhour-logo.png", import.meta.url)),
      cid: "greenhour-logo@greenhour.app",
      contentDisposition: "inline",
    }],
  };
};
