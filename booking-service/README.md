# booking-service

Bookings and the Saga orchestrator. Port 3005, database `booking_db`.

- Write model `bookings` (optimistic lock on `version`), read model `booking_view` (CQRS) updated by a projector from `booking.events`.
  `booking.events` is compacted: Kafka keeps the latest event of every booking, so `booking_view` can be rebuilt from scratch.
- `POST /bookings` and `POST /bookings/:id/pay` require an `Idempotency-Key` header.
- Orchestrator (`application/saga/booking-saga.ts`): replies from inventory and payment lead to the next step or a compensation.
- Late payment: money arrives after the booking expired -> `ReclaimSeat` (seat still free: `CONFIRMED`), otherwise a refund (`REFUNDED`).
- Saga timeouts with retries (`saga_timeouts.attempts`): no reply to a money step -> retry every `SAGA_RETRY_DELAY_SECONDS`,
  after `SAGA_MAX_ATTEMPTS` the booking goes to `MANUAL_REVIEW`. If the reply arrives later, the booking leaves `MANUAL_REVIEW` by itself.

## Run and test

```
docker compose up -d booking-service
PAYMENT_WINDOW_SECONDS=15 SAGA_RETRY_DELAY_SECONDS=5 docker compose up -d booking-service   # short timers for manual checks
cd booking-service && npm test        # idempotency, happy path, payment failure, late payment (both outcomes)
```

## Endpoints (through the gateway)

| Method | Path                                 | Access    | Description                               |
|--------|--------------------------------------|-----------|-------------------------------------------|
| POST   | `/bookings`                          | logged in | create a booking -> 202                   |
| GET    | `/bookings`                          | logged in | my bookings (read model)                  |
| GET    | `/bookings/:id`                      | logged in | one booking (write model)                 |
| POST   | `/bookings/:id/pay`                  | logged in | start the payment                         |
| POST   | `/bookings/:id/cancel`               | logged in | cancel (after CONFIRMED: refund)          |
| GET    | `/admin/bookings/manual-review`      | ADMIN     | bookings waiting for an operator          |
| POST   | `/admin/bookings/rebuild-view`       | ADMIN     | rebuild `booking_view` from Kafka         |
