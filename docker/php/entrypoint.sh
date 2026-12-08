#!/bin/sh
# Fail fast: better not to start than to start half-configured.
set -e

# Fresh clone in development: install dependencies on first start.
if [ ! -d vendor ]; then
    echo "entrypoint: vendor/ is missing, running composer install..."
    composer install --no-interaction --prefer-dist
fi

# Only enabled in compose.yaml. In Kubernetes several replicas would race,
# so migrations run once in a dedicated Job instead.
if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    echo "entrypoint: running php artisan migrate..."
    php artisan migrate --force
fi

# Cache config, routes and views at start-up rather than at build time,
# because the config depends on environment variables of the running container.
if [ "${APP_ENV:-local}" = "production" ]; then
    echo "entrypoint: running php artisan optimize..."
    php artisan optimize
fi

# exec makes php-fpm PID 1, so it receives SIGTERM and shuts down gracefully.
exec docker-php-entrypoint "$@"
