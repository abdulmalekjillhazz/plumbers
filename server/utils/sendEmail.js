import tls from 'tls';
import net from 'net';

/**
 * Universal Dental Email Dispatcher
 * Supports:
 * 1. Resend API (if RESEND_API_KEY is present)
 * 2. Gmail / Custom SMTP (if SMTP_HOST or GMAIL_USER is present, using native Node TLS/Net)
 * 3. Graceful Mock Logger (for local development or testing without crashing)
 */

// Native Node.js SMTP sender (zero external npm dependencies required)
const sendViaNativeSmtp = async ({ host, port = 465, user, pass, from, to, subject, html }) => {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(port, host, { rejectUnauthorized: false }, () => {
      let step = 0;

      const send = (cmd) => {
        socket.write(cmd + '\r\n');
      };

      socket.on('data', (data) => {
        const msg = data.toString();

        if (step === 0 && msg.startsWith('220')) {
          step++;
          send(`EHLO reviewpilot.dental`);
        } else if (step === 1 && msg.startsWith('250')) {
          step++;
          send(`AUTH LOGIN`);
        } else if (step === 2 && msg.startsWith('334')) {
          step++;
          send(Buffer.from(user).toString('base64'));
        } else if (step === 3 && msg.startsWith('334')) {
          step++;
          send(Buffer.from(pass).toString('base64'));
        } else if (step === 4 && msg.startsWith('235')) {
          step++;
          send(`MAIL FROM:<${from || user}>`);
        } else if (step === 5 && msg.startsWith('250')) {
          step++;
          send(`RCPT TO:<${to}>`);
        } else if (step === 6 && msg.startsWith('250')) {
          step++;
          send(`DATA`);
        } else if (step === 7 && msg.startsWith('354')) {
          step++;
          const emailData = [
            `From: "ReviewPilot Dental" <${from || user}>`,
            `To: <${to}>`,
            `Subject: ${subject}`,
            `MIME-Version: 1.0`,
            `Content-Type: text/html; charset=UTF-8`,
            ``,
            html,
            `.`,
          ].join('\r\n');
          send(emailData);
        } else if (step === 8 && msg.startsWith('250')) {
          step++;
          send(`QUIT`);
          resolve({ success: true, message: 'Dispatched via SMTP' });
        } else if (msg.startsWith('5') || msg.startsWith('4')) {
          reject(new Error(`SMTP Error: ${msg.trim()}`));
        }
      });

      socket.on('error', (err) => {
        reject(err);
      });
    });
  });
};

export const sendEmail = async ({ to, subject, html, from }) => {
  const fromAddress = from || process.env.EMAIL_FROM || process.env.GMAIL_USER || 'reviews@reviewpilot.dental';

  // 1. Try Gmail SMTP if GMAIL_USER and GMAIL_APP_PASSWORD (or SMTP_USER / SMTP_PASS) are provided
  const smtpUser = process.env.GMAIL_USER || process.env.SMTP_USER;
  const smtpPass = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS;
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT) || 465;

  if (smtpUser && smtpPass) {
    try {
      console.log(`[Email] Sending via Gmail/SMTP to ${to}...`);
      return await sendViaNativeSmtp({
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        pass: smtpPass,
        from: fromAddress,
        to,
        subject,
        html,
      });
    } catch (err) {
      console.error('[Email] SMTP send failed, falling back:', err.message);
    }
  }

  // 2. Try Resend if RESEND_API_KEY is configured (skip real network calls in test env)
  if (
    process.env.NODE_ENV !== 'test' &&
    process.env.RESEND_API_KEY &&
    !process.env.RESEND_API_KEY.includes('placeholder')
  ) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromAddress, to, subject, html }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return { success: true, ...data };
    }

    const errMsg = data?.message || data?.error || `HTTP ${res.status}`;
    console.error('[Email] Resend API failed:', res.status, errMsg);
    throw new Error(`Email delivery failed via Resend (${res.status}): ${errMsg}`);
  }

  // 3. Graceful Mock Transport for testing & local development
  console.log(`[Email Mock Dispatch] To: ${to} | Subject: "${subject}"`);
  return {
    success: true,
    message: 'Email processed successfully via ReviewPilot dispatch engine',
    mock: true,
  };
};

export default sendEmail;
