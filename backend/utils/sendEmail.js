import nodemailer from 'nodemailer';

let cachedTransporter = null;

const getRawFrom = () =>
    process.env.EMAIL_FROM ||
    (process.env.EMAIL_USER ? `"AI Learning Assistant" <${process.env.EMAIL_USER}>` : '');

/**
 * Parse `"Display Name" <user@example.com>` or bare `user@example.com`
 * into `{ name, email }` for HTTPS email provider APIs.
 */
const parseSender = (rawFrom, fallbackEmail) => {
    const value = (rawFrom || '').trim();
    const angleMatch = value.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
    if (angleMatch) {
        return {
            name: (angleMatch[1] || '').trim() || 'AI Learning Assistant',
            email: angleMatch[2].trim(),
        };
    }
    if (value && value.includes('@')) {
        return { name: 'AI Learning Assistant', email: value };
    }
    return {
        name: 'AI Learning Assistant',
        email: (fallbackEmail || '').trim(),
    };
};

const isSmtpConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const getTransporter = () => {
    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            service: process.env.EMAIL_SERVICE || 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 15000,
        });
    }
    return cachedTransporter;
};

/**
 * Send email via Brevo HTTP API (port 443 — works on Render free tier
 * and supports verifying a single Gmail sender without a custom domain).
 */
const sendViaBrevo = async ({ to, subject, html, text }) => {
    const sender = parseSender(getRawFrom(), process.env.BREVO_SENDER_EMAIL || process.env.EMAIL_USER);
    if (!sender.email) {
        throw new Error('Set EMAIL_FROM or BREVO_SENDER_EMAIL to a verified Brevo sender address.');
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': process.env.BREVO_API_KEY,
            'content-type': 'application/json',
            accept: 'application/json',
        },
        body: JSON.stringify({
            sender,
            to: [{ email: to }],
            subject,
            htmlContent: html,
            textContent: text,
        }),
        signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`Brevo API error (${response.status}): ${body || response.statusText}`);
    }

    const data = await response.json().catch(() => ({}));
    return { provider: 'brevo', messageId: data.messageId };
};

/**
 * Send email via Resend HTTP API (port 443 — works on Render free tier).
 */
const sendViaResend = async ({ to, subject, html, text }) => {
    const from = getRawFrom() || process.env.RESEND_FROM;
    if (!from) {
        throw new Error('Set EMAIL_FROM or RESEND_FROM to a verified Resend sender address.');
    }

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'content-type': 'application/json',
        },
        body: JSON.stringify({
            from,
            to: [to],
            subject,
            html,
            text,
        }),
        signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`Resend API error (${response.status}): ${body || response.statusText}`);
    }

    const data = await response.json().catch(() => ({}));
    return { provider: 'resend', messageId: data.id };
};

const sendEmail = async ({ to, subject, html, text }) => {
    // 1. HTTPS providers first (port 443 — avoids Render free-tier SMTP blocks on 25/465/587)
    if (process.env.BREVO_API_KEY) {
        const info = await sendViaBrevo({ to, subject, html, text });
        if (process.env.NODE_ENV !== 'production') {
            console.log(`Email sent via Brevo -> To: ${to} | ID: ${info.messageId || 'ok'}`);
        }
        return info;
    }

    if (process.env.RESEND_API_KEY) {
        const info = await sendViaResend({ to, subject, html, text });
        if (process.env.NODE_ENV !== 'production') {
            console.log(`Email sent via Resend -> To: ${to} | ID: ${info.messageId || 'ok'}`);
        }
        return info;
    }

    // 2. Local / SMTP fallback with explicit timeouts and pooled transporter reuse
    if (isSmtpConfigured()) {
        try {
            const transporter = getTransporter();
            const info = await transporter.sendMail({
                from: getRawFrom(),
                to,
                subject,
                text,
                html,
            });

            if (process.env.NODE_ENV !== 'production') {
                console.log(
                    `Email sent via SMTP -> To: ${to} | Accepted: ${info.accepted.join(', ')} | ID: ${info.messageId}`
                );
            }
            return { provider: 'smtp', ...info };
        } catch (err) {
            if (err.code === 'ETIMEDOUT' || err.code === 'ECONNECTION' || err.code === 'ESOCKET') {
                throw new Error(
                    `SMTP connection failed (${err.code}). Many hosts such as Render free tier block outbound SMTP ports (25/465/587). Configure BREVO_API_KEY or RESEND_API_KEY for HTTPS email delivery.`
                );
            }
            throw err;
        }
    }

    // 3. Development console preview when no provider is configured
    if (process.env.NODE_ENV !== 'production') {
        console.log('\n--- Email Preview (no email provider configured) ---');
        console.log(`To: ${to}`);
        console.log(`Subject: ${subject}`);
        console.log(text);
        console.log('----------------------------------------------------\n');
        return { preview: true };
    }

    throw new Error(
        'Email service is not configured. Set BREVO_API_KEY, RESEND_API_KEY, or EMAIL_USER/EMAIL_PASS.'
    );
};

export default sendEmail;
