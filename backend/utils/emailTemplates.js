const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const sanitizeUrl = (url) => {
    if (!url || typeof url !== 'string') return '';
    try {
        const parsed = new URL(url.trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
    } catch {
        return '';
    }
};

/**
 * Shared Editorial Light email shell matching the app's design tokens:
 * Canvas: #FAF9F6 | Surface: #FFFFFF | Hairline: #E7E5E0 | Brand: #0D3330 | Accent: #0F766E
 */
const renderEmailShell = ({ previewText, eyebrow, heading, bodyHtml, footerNote }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0; padding:0; background-color:#FAF9F6; font-family:'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color:#111827; -webkit-font-smoothing:antialiased;">
  <div style="display:none; max-height:0; overflow:hidden; opacity:0; mso-hide:all;">
    ${escapeHtml(previewText)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF9F6; padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px; background-color:#FFFFFF; border:1px solid #E7E5E0; border-radius:16px; overflow:hidden;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color:#0D3330; padding:24px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block; width:34px; height:34px; line-height:34px; text-align:center; border-radius:9px; background-color:#0F766E; color:#FFFFFF; font-size:15px; font-weight:700; vertical-align:middle; margin-right:10px;">AI</span>
                    <span style="font-size:16px; font-weight:700; color:#FFFFFF; letter-spacing:-0.01em; vertical-align:middle;">AI Learning Assistant</span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block; font-family:'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size:10px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#6EE7B7; border:1px solid rgba(110,231,183,0.35); background-color:rgba(16,185,129,0.12); padding:4px 8px; border-radius:6px;">
                      Study Studio
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:32px;">
              <p style="margin:0 0 10px 0; font-family:'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size:11px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#0F766E;">
                ${escapeHtml(eyebrow)}
              </p>
              <h1 style="margin:0 0 20px 0; font-family:'Space Grotesk', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size:26px; line-height:1.25; font-weight:700; letter-spacing:-0.02em; color:#111827;">
                ${escapeHtml(heading)}
              </h1>
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px; background-color:#FAF9F6; border-top:1px solid #E7E5E0;">
              <p style="margin:0 0 6px 0; font-size:12px; line-height:1.5; color:#6B7280;">
                ${footerNote}
              </p>
              <p style="margin:0; font-size:11px; color:#9CA3AF;">
                AI Learning Assistant &bull; Powered by Google Gemini
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const WELCOME_FEATURES = [
    {
        tag: '01',
        title: 'PDFs, Note Photos & Topics',
        description:
            'Upload PDFs, transcribe handwritten note photos with OCR, or generate a structured study pack from any topic.',
    },
    {
        tag: '02',
        title: 'Chapter-Wise Notes & Diagrams',
        description:
            'Generate structured chapter summaries, key concepts, formulas, exam tips, and interactive Mermaid diagrams with booklet export.',
    },
    {
        tag: '03',
        title: 'Grounded AI Chat & Saved Actions',
        description:
            'Ask questions with page or photo citations, generate summaries, explain concepts, and revisit saved history anytime.',
    },
    {
        tag: '04',
        title: 'Flashcards, Quizzes & Progress',
        description:
            'Review flashcards with active recall, take graded quizzes with detailed results, and track your study heatmap.',
    },
];

export const buildWelcomeEmail = ({ username, loginUrl }) => {
    const safeName = escapeHtml(username || 'there');
    const safeUrl = sanitizeUrl(loginUrl);

    const featureRowsHtml = WELCOME_FEATURES.map(
        (feature, index) => `
          <tr>
            <td style="padding:${index === 0 ? '0 0 12px 0' : index === WELCOME_FEATURES.length - 1 ? '12px 0 0 0' : '12px 0'}; ${index !== WELCOME_FEATURES.length - 1 ? 'border-bottom:1px solid #E7E5E0;' : ''} vertical-align:top;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="34" style="vertical-align:top; padding-top:2px;">
                    <span style="display:inline-block; width:24px; height:24px; line-height:24px; text-align:center; border-radius:6px; background-color:#F0FDFA; border:1px solid #CCFBF1; color:#0F766E; font-family:'SFMono-Regular', Consolas, monospace; font-size:10px; font-weight:700;">
                      ${feature.tag}
                    </span>
                  </td>
                  <td style="vertical-align:top;">
                    <p style="margin:0 0 2px 0; font-size:13.5px; font-weight:600; color:#111827;">
                      ${escapeHtml(feature.title)}
                    </p>
                    <p style="margin:0; font-size:12.5px; line-height:1.5; color:#4B5563;">
                      ${escapeHtml(feature.description)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
    ).join('');

    const ctaHtml = safeUrl
        ? `
          <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:24px 0 12px 0;">
            <tr>
              <td align="center" style="border-radius:10px; background-color:#0F766E;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:13px 26px; font-size:14px; font-weight:600; color:#FFFFFF; text-decoration:none; border-radius:10px; background-color:#0F766E;">
                  Sign in &amp; start studying &rarr;
                </a>
              </td>
            </tr>
          </table>
          <p style="margin:0 0 20px 0; font-size:12px; color:#6B7280;">
            Or open directly: <a href="${safeUrl}" style="color:#0F766E; text-decoration:underline; word-break:break-all;">${escapeHtml(safeUrl)}</a>
          </p>`
        : '';

    const bodyHtml = `
      <p style="margin:0 0 12px 0; font-size:15px; line-height:1.6; color:#111827; font-weight:600;">
        Hi ${safeName},
      </p>
      <p style="margin:0 0 20px 0; font-size:14px; line-height:1.65; color:#4B5563;">
        Your account is ready. Whether you are preparing for exams, revising handwritten notes, or learning a new concept from scratch, everything you need is organized in one clean workspace.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAF9F6; border:1px solid #E7E5E0; border-radius:12px; padding:18px 20px; margin-bottom:4px;">
        <tr>
          <td>
            <p style="margin:0 0 14px 0; font-family:'SFMono-Regular', Consolas, monospace; font-size:10.5px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:#6B7280;">
              What you can do right away
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              ${featureRowsHtml}
            </table>
          </td>
        </tr>
      </table>

      ${ctaHtml}

      <p style="margin:8px 0 0 0; font-size:14px; line-height:1.6; color:#4B5563;">
        Happy learning,<br />
        <strong style="color:#111827;">The AI Learning Assistant Team</strong>
      </p>
    `;

    const textFeatures = WELCOME_FEATURES.map((f) => `- ${f.title}: ${f.description}`).join('\n');

    return {
        subject: 'Welcome to AI Learning Assistant',
        text: [
            'Welcome to AI Learning Assistant',
            '',
            `Hi ${username || 'there'},`,
            '',
            'Your account has been created successfully. Here is what you can do right away:',
            '',
            textFeatures,
            safeUrl ? `\nSign in to get started: ${safeUrl}` : '',
            '',
            'Happy learning,',
            'The AI Learning Assistant Team',
            '',
            'If you did not create this account, you can safely ignore this email.',
        ].join('\n'),
        html: renderEmailShell({
            previewText: 'Your AI Learning Assistant account is ready. Explore study notes, diagrams, flashcards, and quizzes.',
            eyebrow: 'Account Created',
            heading: 'Welcome to AI Learning Assistant',
            bodyHtml,
            footerNote: 'If you did not create this account, you can safely ignore this email.',
        }),
    };
};

export const buildResetPasswordEmail = ({ username, resetUrl }) => {
    const safeName = escapeHtml(username || 'there');
    const safeUrl = sanitizeUrl(resetUrl);

    const bodyHtml = `
      <p style="margin:0 0 12px 0; font-size:15px; line-height:1.6; color:#111827; font-weight:600;">
        Hi ${safeName},
      </p>
      <p style="margin:0 0 20px 0; font-size:14px; line-height:1.65; color:#4B5563;">
        We received a request to reset the password for your <strong style="color:#111827;">AI Learning Assistant</strong> account. Click the button below to choose a new password.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F0FDFA; border:1px solid #CCFBF1; border-radius:10px; margin-bottom:22px;">
        <tr>
          <td style="padding:12px 16px; font-size:13px; color:#0F766E;">
            This link will expire in <strong>15 minutes</strong> for your security.
          </td>
        </tr>
      </table>

      <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
        <tr>
          <td align="center" style="border-radius:10px; background-color:#0F766E;">
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:13px 28px; font-size:14px; font-weight:600; color:#FFFFFF; text-decoration:none; border-radius:10px; background-color:#0F766E;">
              Reset Password &rarr;
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 8px 0; font-size:12px; font-weight:600; color:#6B7280;">
        If the button does not work, copy and paste this link into your browser:
      </p>
      <div style="padding:12px 14px; background-color:#FAF9F6; border:1px solid #E7E5E0; border-radius:8px; font-family:'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size:11.5px; line-height:1.5; color:#374151; word-break:break-all; margin-bottom:20px;">
        ${escapeHtml(safeUrl)}
      </div>

      <p style="margin:0; font-size:13.5px; line-height:1.6; color:#4B5563;">
        Stay secure,<br />
        <strong style="color:#111827;">The AI Learning Assistant Team</strong>
      </p>
    `;

    return {
        subject: 'Reset your AI Learning Assistant password',
        text: [
            'Reset your password',
            '',
            `Hi ${username || 'there'},`,
            '',
            'We received a request to reset the password for your AI Learning Assistant account.',
            'Open this link within 15 minutes to choose a new password:',
            '',
            safeUrl,
            '',
            'If you did not request this change, you can safely ignore this email.',
            '',
            'The AI Learning Assistant Team',
        ].join('\n'),
        html: renderEmailShell({
            previewText: 'Use this link within 15 minutes to reset your AI Learning Assistant password.',
            eyebrow: 'Security Notice',
            heading: 'Reset your password',
            bodyHtml,
            footerNote: 'If you did not request a password reset, no action is needed — your current password remains unchanged.',
        }),
    };
};
