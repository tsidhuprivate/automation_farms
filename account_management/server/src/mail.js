import nodemailer from 'nodemailer';

// Returns null when email sending has not been set up.
export function createMailer({ smtpUrl, from }) {
  if (!smtpUrl || !from) return null;
  const transport = nodemailer.createTransport(smtpUrl);

  return {
    sendPasswordReset: ({ to, username, link }) =>
      transport.sendMail({
        from,
        to,
        subject: 'Reset your automation farms password',
        text: [
          `Hi ${username},`,
          'Use this link to choose a new password. It works once, for 30 minutes:',
          link,
          'If you did not ask for this, you can ignore this email.',
          'automation farms',
        ].join('\n\n'),
      }),
  };
}
