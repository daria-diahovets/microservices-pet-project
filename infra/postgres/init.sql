CREATE USER auth_user WITH PASSWORD 'auth_pass';
CREATE DATABASE auth_db OWNER auth_user;
REVOKE CONNECT ON DATABASE auth_db FROM PUBLIC;

CREATE USER flight_user WITH PASSWORD 'flight_pass' REPLICATION;
CREATE DATABASE flight_db OWNER flight_user;
REVOKE CONNECT ON DATABASE flight_db FROM PUBLIC;

CREATE USER booking_user WITH PASSWORD 'booking_pass' REPLICATION;
CREATE DATABASE booking_db OWNER booking_user;
REVOKE CONNECT ON DATABASE booking_db FROM PUBLIC;

CREATE USER payment_user WITH PASSWORD 'payment_pass' REPLICATION;
CREATE DATABASE payment_db OWNER payment_user;
REVOKE CONNECT ON DATABASE payment_db FROM PUBLIC;

CREATE USER notification_user WITH PASSWORD 'notification_pass';
CREATE DATABASE notification_db OWNER notification_user;
REVOKE CONNECT ON DATABASE notification_db FROM PUBLIC;
