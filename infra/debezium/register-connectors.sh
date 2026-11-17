#!/bin/sh
set -e
for file in /connectors/*.json; do
  name=$(basename "$file" .json)
  echo "Registering $name"
  curl -fsS -X PUT -H 'Content-Type: application/json' --data @"$file" "http://kafka-connect:8083/connectors/$name/config" > /dev/null
done
echo "All connectors registered"
curl -fsS "http://kafka-connect:8083/connectors?expand=status"
