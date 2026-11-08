# inventory-service

Seats on flights: hold, extend, confirm, release, reclaim. The most loaded service. Port 3003,
database `inventory_db` on a dedicated `postgres-inventory` server (port 5433), Redis seat gate (`inventory:seats:`).

- Seats are created from `FlightCreated` (`flight.events`), no separate seed is needed.
- Commands come from `inventory.commands`, replies are written to the outbox and Debezium moves them to Kafka.
- Hot path: first the Redis seat gate (Lua, atomically decrements the free seat counter), then a CAS update in Postgres.
  If the counter says there are no seats, the request is rejected right away without touching Postgres. Postgres is the source of truth, the counters are reconciled with it every 30 sec.
- `flight_seats` is partitioned by departure month, every query hits a single partition.
- The connection pool is limited (`DB_POOL_SIZE`, wait `DB_POOL_TIMEOUT_MS`), extra requests get a 503 immediately.
- `ReclaimSeat`: late payment, sell the seat again if it is still free.

## Run and test

```
docker compose up -d inventory-service
cd inventory-service && npm test          # concurrent hold (with seat gate), reclaim, duplicate message
```

Load test: create a flight with 180 economy seats (for example `POST /admin/flights` in flight-service with rows 1-30 `ABCDEF`) and run:

```
docker run --rm -i --network microservices-pet-project-main_default -v "$PWD/inventory-service/load:/scripts" \
  -e FLIGHT_ID=<flight id> grafana/k6 run /scripts/hold-hot-flight.js
```

Last run: 20,000 requests, exactly 180 successful holds, 19,820 rejections by the seat gate, 0 errors, p95 25 ms.

## Endpoints

| Method | Path                                                | Access                |
|--------|-----------------------------------------------------|-----------------------|
| GET    | `/inventory/flights/:flightId/seats`                | public, via gateway   |
| POST   | `/internal/flights/:flightId/holds`                 | direct only           |
| POST   | `/internal/flights/:flightId/seats/:seatNo/confirm` | direct only           |
| POST   | `/internal/flights/:flightId/seats/:seatNo/release` | direct only           |
