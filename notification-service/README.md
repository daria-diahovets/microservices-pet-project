# notification-service

Booking notifications. Port 3007 (only `/health`), database `notification_db`. No public API.

- Reads `booking.events`. On `BookingConfirmed`, `BookingExpired`, `BookingCancelled`, `BookingPaymentFailed`, `BookingRefunded` it "sends" an email: an `EMAIL sent` log line and a row in the `notifications` table.
- Inbox: one event = one email, even if Kafka delivered the event twice.
- Refund because the seat was taken (late payment): the email includes alternative flights from search-service.
- `BookingManualReview`: an email saying the booking is under review and the money is safe.

## Run and check

```
docker compose up -d notification-service
docker compose logs -f notification-service | grep "EMAIL sent"
docker compose exec postgres psql -U postgres -d notification_db -c "select template, recipient, subject from notifications order by created_at desc"
```
