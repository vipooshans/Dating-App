import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Outgoing email. No email provider is connected yet:
 *  - development: the message, including the code, is written to the server log so you can
 *    complete sign-up and password reset locally;
 *  - test: messages are captured in `testOutbox` for assertions;
 *  - production: nothing is sent and a warning is logged (codes are never logged). Connect a
 *    provider here before launch.
 */
export type MailKind = 'EMAIL_VERIFICATION' | 'PASSWORD_RESET';

export interface OutgoingMail {
  to: string;
  kind: MailKind;
  code: string;
}

export const testOutbox: OutgoingMail[] = [];

const SUBJECTS: Record<MailKind, string> = {
  EMAIL_VERIFICATION: 'Your LoveMap verification code',
  PASSWORD_RESET: 'Reset your LoveMap password',
};

export async function sendMail(mail: OutgoingMail): Promise<void> {
  if (env.NODE_ENV === 'test') {
    testOutbox.push(mail);
    return;
  }
  if (env.NODE_ENV === 'development') {
    logger.info(
      { mailTo: mail.to, subject: SUBJECTS[mail.kind], oneTimeCode: mail.code },
      `📧 [dev mail] ${SUBJECTS[mail.kind]}: ${mail.code}`,
    );
    return;
  }
  logger.warn({ kind: mail.kind }, 'Email provider not configured: message was not sent');
}
