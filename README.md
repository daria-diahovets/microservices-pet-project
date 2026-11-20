# microservice-pet-project

Flight booking backend built with microservices, designed for flash sales: tens of thousands of users booking the same flights at once, with no double-sold seats, no lost money and no lost messages.

![System design](system-design.png)

| Area       | Implementation                                                                                         |
|------------|--------------------------------------------------------------------------------------------------------|
| Outbox     | Debezium (Kafka Connect, Outbox Event Router) reads the `outbox` table from the WAL                    |
| Kafka      | 3 brokers in KRaft mode, replication factor 3, `min.insync.replicas=2`, 6 partitions on hot topics      |
| Postgres   | Database per service, a dedicated `postgres-inventory` server for the hot path, `wal_level=logical`    |
| Seat hold  | Redis seat gate (Lua) in front of a Postgres CAS update, `flight_seats` partitioned by departure month, fast 503 |
| Saga       | Orchestration in booking-service: late payment (reclaim the seat or refund), reconciliation, `MANUAL_REVIEW` |
| Retry, DLQ | Retry topics 5s/30s/5m with jitter, circuit breaker for the PSP, replay from the DLQ                   |
| CQRS       | `booking_view` read model, rebuilt from scratch from the compacted `booking.events` topic              |
| Gateway    | JWT in HttpOnly cookies, token bucket rate limiting in Redis per IP, per user and per endpoint         |
| Tests      | 10 integration tests on Testcontainers (including a real Debezium) and a k6 load test                  |

## Run

```
docker compose up -d                                   # 8 services, 2 Postgres, 3 Kafka brokers, Kafka Connect, Redis, Elasticsearch
docker compose exec auth-service npm run seed          # user@test.com and admin@test.com, password: password123
docker compose exec flight-service npm run seed        # 30 airports, 1201 flights. Seats, search index and seat gate fill in by themselves (about 2 minutes)
```

Docker needs about 8 GB of memory. Postman collection and environment are in `postman/`.
