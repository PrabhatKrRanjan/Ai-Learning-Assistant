import nodemailer from 'nodemailer';

const isEmailConfigured = () =>
    Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const sendEmail = async ({ to, subject, html, text }) => {
    if (!isEmailConfigured()) {
        if (process.env.NODE_ENV !== 'production') {
            console.log('\n--- Email Preview (EMAIL_USER/EMAIL_PASS not set) ---');
            console.log(`To: ${to}`);
            console.log(`Subject: ${subject}`);
            console.log(text);
            console.log('-----------------------------------------------------\n');
            return { preview: true };
        }
        throw new Error('Email service is not configured. Set EMAIL_USER and EMAIL_PASS.');
    }

    const transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });

    const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM || `"AI Learning Assistant" <${process.env.EMAIL_USER}>`,
        to,
        subject,
        text,
        html,
    });

    if (process.env.NODE_ENV !== 'production') {
        console.log(`Email sent -> To: ${to} | Accepted: ${info.accepted.join(', ')} | ID: ${info.messageId}`);
    }

    return info;
};

export default sendEmail;
