import { EntityManager, LessThan } from 'typeorm';
import { Money } from '../../domain/money';
import { Payment, PaymentStatus } from '../../domain/payment';
import { PaymentRepository } from '../../domain/repositories';
import { PaymentOrmEntity } from './entities/payment.orm-entity';

function toDomain(row: PaymentOrmEntity): Payment {
  return Payment.restore({
    id: row.id,
    bookingId: row.bookingId,
    userId: row.userId,
    amount: Money.of(row.amount, row.currency),
    status: row.status as PaymentStatus,
    provider: row.provider,
    providerSessionId: row.providerSessionId,
    failureReason: row.failureReason,
    version: row.version,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function toOrm(p: Payment): PaymentOrmEntity {
  const row = new PaymentOrmEntity();
  row.id = p.id;
  row.bookingId = p.bookingId;
  row.userId = p.userId;
  row.amount = p.amount.amount;
  row.currency = p.amount.currency;
  row.status = p.status;
  row.provider = p.provider;
  row.providerSessionId = p.providerSessionId;
  row.failureReason = p.failureReason;
  row.version = p.version;
  row.createdAt = p.createdAt;
  row.updatedAt = p.updatedAt;
  return row;
}

export class TypeOrmPaymentRepository implements PaymentRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<Payment | null> {
    const row = await this.manager.findOneBy(PaymentOrmEntity, { id });
    return row ? toDomain(row) : null;
  }

  async findByBookingId(bookingId: string): Promise<Payment | null> {
    const row = await this.manager.findOneBy(PaymentOrmEntity, { bookingId });
    return row ? toDomain(row) : null;
  }

  async createOrGet(payment: Payment): Promise<Payment> {
    await this.manager
      .createQueryBuilder()
      .insert()
      .into(PaymentOrmEntity)
      .values(toOrm(payment))
      .orIgnore()
      .execute();
    return (await this.findByBookingId(payment.bookingId))!;
  }

  async findStuckProcessing(olderThan: Date, limit: number): Promise<Payment[]> {
    const rows = await this.manager.find(PaymentOrmEntity, {
      where: { status: 'PROCESSING', updatedAt: LessThan(olderThan) },
      order: { updatedAt: 'ASC' },
      take: limit,
    });
    return rows.map(toDomain);
  }

  async update(payment: Payment): Promise<boolean> {
    const { id, version, createdAt, ...changes } = toOrm(payment);
    // UPDATE payments SET ..., version = version + 1 WHERE id = :id AND version = :version
    const result = await this.manager.update(PaymentOrmEntity, { id, version }, { ...changes, version: version + 1 });
    if (result.affected !== 1) return false;
    payment.incrementVersion();
    return true;
  }
}
