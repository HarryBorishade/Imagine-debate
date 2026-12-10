#!/bin/sh
set -eu
psql -X -v ON_ERROR_STOP=1 -U postgres -f /qa/baseline.sql
for migration in /migrations/*.sql; do
  echo "Applying $(basename "$migration")"
  psql -X -v ON_ERROR_STOP=1 -U postgres -f "$migration"
done
psql -X -U postgres -c "notify pgrst, 'reload schema';"
