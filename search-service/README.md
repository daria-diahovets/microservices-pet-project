# search-service

Flight search on Elasticsearch. Port 3004. The `flights` and `airports` indices belong to this service only.

- The index is filled from `flight.events` (eventual consistency). Documents are written by id with `version_type: external_gte`, so an old event cannot overwrite a newer one.
- Search may show a flight with no free seats left. The truth about seats lives only in inventory and is checked at hold time.

## Run

```
docker compose up -d search-service
docker compose exec search-service npm run seed    # reindex from scratch from flight-service (same as POST /admin/search/reindex)
cd search-service && npm test                      # flight event -> index -> search finds it, an old version does not overwrite a new one
```

## Endpoints (through the gateway)

| Method | Path                        | Parameters                                                                                      |
|--------|-----------------------------|-------------------------------------------------------------------------------------------------|
| GET    | `/search/flights`           | `origin, destination, date` or `dateFrom/dateTo`, `priceMin/priceMax` (cents), `airlines=BA,AF`, `departureHourFrom/To` (UTC), `sort=price|duration|departure`, `order`, `limit`, `offset`. The response includes an `airlines` facet |
| GET    | `/search/calendar`          | `origin, destination, dateFrom?, dateTo?`: lowest price per day                                 |
| GET    | `/search/airports/suggest`  | `q`: prefix of a code, city or name, typos are corrected (fuzzy)                                |
| POST   | `/admin/search/reindex`     | ADMIN only: drop the indices and load all flights again                                         |

Connecting flights are out of scope, so there is no stops filter.
