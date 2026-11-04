# auth-service

Registration, login, JWT in cookies, refresh with rotation, logout. Port 3001, database `auth_db`.

## Run

```
docker compose up -d auth-service                     # Postgres starts automatically, migrations run on startup
docker compose exec auth-service npm run seed         # user@test.com and admin@test.com, password: password123
docker compose logs -f auth-service
```

Locally without Docker (Postgres from compose must be running):

```
npm run build -w @pet/common && npm run build -w auth-service
cd auth-service
DATABASE_URL=postgres://auth_user:auth_pass@localhost:5432/auth_db npm run migration:run
DATABASE_URL=postgres://auth_user:auth_pass@localhost:5432/auth_db npm run seed
```

## Endpoints

| Method | Path             | Description                                                        |
|--------|------------------|--------------------------------------------------------------------|
| POST   | `/auth/register` | `{ email, password }`, creates a USER, does not set cookies        |
| POST   | `/auth/login`    | sets the `access_token` (15 min) and `refresh_token` (7 days) cookies |
| POST   | `/auth/refresh`  | issues a new pair from the refresh cookie, the old refresh token is revoked |
| POST   | `/auth/logout`   | revokes the refresh token and clears the cookies                   |
| GET    | `/auth/me`       | current user from the access cookie                                |

Cookies: `HttpOnly`, `SameSite=Lax`, `Secure` controlled by `COOKIE_SECURE`. The refresh cookie uses `Path=/auth`, so only refresh and logout receive it.

Reusing an already revoked refresh token is treated as theft: all refresh tokens of the user are revoked.
