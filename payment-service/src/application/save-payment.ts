import { OutboxMessage } from '@pet/common';
import { PaymentVersionConflictError } from '../domain/errors';
import { Payment } from '../domain/payment';
import { Repositories } from './ports';

export async function savePayment(repos: Repositories, payment: Payment, event: OutboxMessage): Promise<void> {
  if (!(await repos.payments.update(payment))) throw new PaymentVersionConflictError();
  await repos.outbox.add(event);
}
