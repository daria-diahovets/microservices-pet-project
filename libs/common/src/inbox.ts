import { EntityManager } from 'typeorm';

export async function markMessageProcessed(manager: EntityManager, messageId: string, messageType: string): Promise<boolean> {
  const rows: unknown[] = await manager.query(
    `INSERT INTO inbox (message_id, message_type, processed_at) VALUES ($1, $2, now())
     ON CONFLICT (message_id) DO NOTHING
     RETURNING message_id`,
    [messageId, messageType],
  );
  return rows.length === 1;
}
