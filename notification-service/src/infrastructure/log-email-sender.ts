import { Logger } from '@pet/common';
import { EmailSender } from '../application/ports';
import { Notification } from '../domain/notification';

export class LogEmailSender implements EmailSender {
  constructor(private readonly logger: Logger) {}

  async send(n: Notification): Promise<void> {
    this.logger.info({ to: n.recipient, subject: n.subject, body: n.body, bookingId: n.bookingId }, 'EMAIL sent');
  }
}
