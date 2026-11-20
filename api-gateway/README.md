# api-gateway

Single entry point. Port 3000. Redis for rate limiting (`ratelimit:` prefix).

- Verifies the JWT from the `access_token` cookie locally (same secret as auth-service), without calling auth-service or a database.
- Passes the user to services in the `X-User-Id`, `X-User-Role`, `X-User-Email` headers. The same headers coming from the client are stripped, so they cannot be forged.
- Rate limiting: token bucket in Redis (Lua). Rules live in `src/presentation/rate-limit-rules.ts`: a general limit per IP and per user,
  strict limits on login (per IP), booking creation and payment (per user). Rejection: `429`, `Retry-After`, `X-RateLimit-Rule`.
- Route table in `src/presentation/routes.ts`. Anything not listed there (for example `/internal/...`) is not proxied.

## Run

```
docker compose up -d api-gateway     # also starts every service behind it
```

## Routes

| Prefix                           | Service   | Access |
|----------------------------------|-----------|--------|
| `/auth`                          | auth      | public |
| `/flights`, `/airports`          | flight    | public |
| `/admin/flights`                 | flight    | ADMIN  |
| `/search`                        | search    | public |
| `/admin/search`                  | search    | ADMIN  |
| `/admin/bookings`                | booking   | ADMIN  |
| `/admin/payments`                | payment   | ADMIN  |
| `/inventory`                     | inventory | public |
| `/bookings`                      | booking   | logged in |
| `/payments`                      | payment   | logged in |
| `/webhooks/psp`, `/mock-psp`     | payment   | public (webhook is HMAC signed) |
