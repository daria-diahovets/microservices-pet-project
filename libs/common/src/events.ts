import { randomUUID } from 'crypto';

export const Topics = {
  FlightEvents: 'flight.events',
  InventoryEvents: 'inventory.events',
  BookingEvents: 'booking.events',
  PaymentEvents: 'payment.events',
  InventoryCommands: 'inventory.commands',
  PaymentCommands: 'payment.commands',
  PaymentCommandsRetry5s: 'payment.commands.retry.5s',
  PaymentCommandsRetry30s: 'payment.commands.retry.30s',
  PaymentCommandsRetry5m: 'payment.commands.retry.5m',
  PaymentCommandsDlq: 'payment.commands.dlq',
} as const;

export type Topic = (typeof Topics)[keyof typeof Topics];

export interface EventEnvelope<TPayload = unknown> {
  id: string;
  type: string;
  aggregateId: string;
  occurredAt: string;
  version: number;
  correlationId: string;
  payload: TPayload;
}

export interface CreateEnvelopeParams<TPayload> {
  type: string;
  aggregateId: string;
  payload: TPayload;
  correlationId?: string;
  version?: number;
}

export function createEnvelope<TPayload>(params: CreateEnvelopeParams<TPayload>): EventEnvelope<TPayload> {
  return {
    id: randomUUID(),
    type: params.type,
    aggregateId: params.aggregateId,
    occurredAt: new Date().toISOString(),
    version: params.version ?? 1,
    correlationId: params.correlationId ?? params.aggregateId,
    payload: params.payload,
  };
}
