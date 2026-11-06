import { EntityManager } from 'typeorm';
import { insertOutboxMessage, OutboxMessage } from '@pet/common';
import { OutboxWriter } from '../../application/ports';

export class TypeOrmOutboxWriter implements OutboxWriter {
  constructor(private readonly manager: EntityManager) {}

  add(message: OutboxMessage): Promise<void> {
    return insertOutboxMessage(this.manager, message);
  }
}
