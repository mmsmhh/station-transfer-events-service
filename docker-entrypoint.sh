#!/bin/sh
set -e

# Apply any pending migrations before the app boots. TypeORM tracks applied
# migrations in its own table so this is safe to run on every container start.
echo "[entrypoint] running database migrations..."
node ./node_modules/typeorm/cli.js -d dist/config/typeorm.config.js migration:run

echo "[entrypoint] starting application..."
exec "$@"
