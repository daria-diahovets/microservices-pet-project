# payment-service

Payments, PSP webhooks, refunds, retry and DLQ, PSP mock. Port 3006, database `payment_db`.

- Commands from `payment.commands`: `CreatePayment`, `CheckPaymentStatus`, `RefundPayment`. Replies go through the outbox and Debezium.
- PSP calls: timeout `PSP_TIMEOUT_MS` and a circuit breaker (after `PSP_CIRCUIT_FAILURE_THRESHOLD` failures in a row the circuit stays open for `PSP_CIRCUIT_OPEN_MS`).
- Temporary error -> retry topics `payment.commands.retry.5s` -> `.30s` -> `.5m` (delay with jitter). The main topic does not wait meanwhile.
  Retries exhausted or a permanent error -> `payment.commands.dlq`; for `CreatePayment` the booking receives `PaymentFailed`.
- DLQ replay: `POST /admin/payments/dlq/replay` sends messages that have not been replayed yet back to `payment.commands`.
- Reconciliation job: once a minute, payments stuck in `PROCESSING` longer than `RECONCILIATION_STUCK_MINUTES` are checked with the PSP.
- Webhook: HMAC signature, unique `(provider, provider_event_id)`, amount check, out-of-order events are ignored.

## Run and test

```
docker compose up -d payment-service
PSP_RETRY_DELAYS_MS=2000,3000,4000 docker compose up -d payment-service   # fast retries to see the DLQ
cd payment-service && npm test       # duplicate webhook, retry -> DLQ
```

## Endpoints

| Method | Path                              | Access    | Description                                        |
|--------|-----------------------------------|-----------|----------------------------------------------------|
| POST   | `/webhooks/psp`                   | public    | PSP webhook, `X-Psp-Signature: sha256=<hmac>`      |
| GET    | `/payments/by-booking/:bookingId` | logged in | payment status of your booking                     |
| POST   | `/admin/payments/dlq/replay`      | ADMIN     | replay the DLQ                                     |
| GET    | `/admin/payments/circuit`         | ADMIN     | PSP circuit breaker state                          |
| POST   | `/mock-psp/simulate`              | public    | `{ sessionId, outcome, delaySeconds, eventId? }`   |
| POST   | `/mock-psp/outage`                | public    | `{ enabled }`: the PSP is "down"                   |
