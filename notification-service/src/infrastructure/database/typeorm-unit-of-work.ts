import { DataSource, EntityManager } from 'typeorm';
import { markMessageProcessed } from '@pet/common';
import { NotificationRepository, UnitOfWork } from '../../application/ports';
import { Notification } from '../../domain/notification';

class SqlNotificationRepository implements NotificationRepository {
  constructor(private readonly manager: EntityManager) {}

  async create(n: Notification): Promise<void> {
    await this.manager.query(
      `INSERT INTO notifications (id, booking_id, user_id, recipient, channel, template, subject, body, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [n.id, n.bookingId, n.userId, n.recipient, n.channel, n.template, n.subject, n.body, n.createdAt],
    );
  }
}

export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  runOnce(messageId: string, messageType: string, work: (repos: { notifications: NotificationRepository }) => Promise<void>): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      if (!(await markMessageProcessed(manager, messageId, messageType))) return false;
      await work({ notifications: new SqlNotificationRepository(manager) });
      return true;
    });
  }
}
