import { z } from 'zod';

export const webhookSchema = z.object({
  eventId: z.string().min(1).max(100),
  type: z.enum(['payment.succeeded', 'payment.failed']),
  sessionId: z.string().min(1),
  paymentId: z.uuid(),
  amount: z.number().int(),
  currency: z.string().length(3),
});

export const simulateSchema = z.object({
  sessionId: z.string().min(1),
  outcome: z.enum(['success', 'fail']),
  delaySeconds: z.number().int().min(0).max(3600).default(0),
  eventId: z.string().min(1).max(100).optional(),
});

export const outageSchema = z.object({ enabled: z.boolean() });

export const bookingIdParams = z.object({ bookingId: z.uuid() });
