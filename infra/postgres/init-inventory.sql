CREATE USER inventory_user WITH PASSWORD 'inventory_pass' REPLICATION;
CREATE DATABASE inventory_db OWNER inventory_user;
REVOKE CONNECT ON DATABASE inventory_db FROM PUBLIC;
