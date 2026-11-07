# flight-service

Airports and flights catalog. Port 3002, database `flight_db`, flight details cached in Redis (`flight:cache:`, 60 sec).
Publishes `FlightCreated`, `FlightUpdated`, `FlightCancelled` to `flight.events`: the event is written to the outbox and Debezium moves it to Kafka.

## Run

```
docker compose up -d flight-service                   # Postgres, Redis and Kafka start automatically, migrations run on startup
docker compose exec flight-service npm run seed       # 30 airports, 1201 flights: 20 routes both ways every day for 30 days
cd flight-service && npm test                         # outbox through a real Debezium, including after a "crash"
```

Running the seed again on the same day creates no duplicates. The hot flight `BA0001` (LHR -> CDG, tomorrow 04:00 UTC, 180 economy seats) is always first in `GET /flights`. Number of days to generate: `SEED_DAYS`.

## Endpoints

| Method | Path                         | Access | Description                                       |
|--------|------------------------------|--------|---------------------------------------------------|
| GET    | `/airports`                  | public | list of airports                                  |
| GET    | `/flights?limit&offset`      | public | flights ordered by departure time                 |
| GET    | `/flights/:id`               | public | flight details (through the Redis cache)          |
| POST   | `/admin/flights`             | ADMIN  | create a flight                                   |
| PATCH  | `/admin/flights/:id`         | ADMIN  | times, prices, amenities. Requires `version`      |
| POST   | `/admin/flights/:id/cancel`  | ADMIN  | cancel a flight (cancelling twice does nothing)   |

Admin access is determined by the `X-User-Id` and `X-User-Role` headers set by api-gateway.

`PATCH` uses an optimistic lock: if the `version` in the request is outdated, the response is 409 and the flight must be read again.
The cabin layout (rows and seats) cannot be changed after creation: inventory has already created the seats from it.
