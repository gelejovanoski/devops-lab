# =====================================================================
# base: PHP 8.4 FPM with the extensions the app needs
# =====================================================================
FROM php:8.4-fpm AS base

# Match www-data to the host user so files created through the bind mount
# in development are owned by the developer, not by root.
ARG UID=1000
ARG GID=1000

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libpq-dev \
        libzip-dev \
        libicu-dev \
        unzip \
    && docker-php-ext-install pdo_pgsql zip intl opcache \
    && rm -rf /var/lib/apt/lists/*

# Upload limits apply to every stage; Nginx and Laravel validation use the same 20 MB.
COPY docker/php/conf.d/uploads.ini /usr/local/etc/php/conf.d/uploads.ini

RUN groupmod -o -g ${GID} www-data \
    && usermod -o -u ${UID} -g www-data www-data \
    # Composer and Tinker write to the home directory.
    && chown www-data:www-data /var/www

WORKDIR /var/www/html

# =====================================================================
# dev: used by compose.yaml, code comes from a bind mount
# =====================================================================
FROM base AS dev

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
ENV COMPOSER_HOME=/tmp/composer

COPY --chmod=755 docker/php/entrypoint.sh /usr/local/bin/entrypoint.sh

USER www-data

ENTRYPOINT ["entrypoint.sh"]
CMD ["php-fpm"]

# =====================================================================
# vendor: installs production dependencies; never shipped itself
# =====================================================================
FROM base AS vendor

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1

# Copy only the lock files first so this layer stays cached until dependencies change.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

COPY . .
RUN composer dump-autoload --optimize --no-dev --no-scripts

# =====================================================================
# frontend: builds the React app; Node never reaches the final images
# =====================================================================
FROM node:24-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY vite.config.js tsconfig.json ./
# Blade views are included because Tailwind scans them for class names.
COPY resources ./resources

RUN npm run build

# =====================================================================
# prod: PHP-FPM image with the code baked in (no Composer, no Node)
# =====================================================================
FROM base AS prod

COPY docker/php/conf.d/production.ini /usr/local/etc/php/conf.d/production.ini
COPY --chmod=755 docker/php/entrypoint.sh /usr/local/bin/entrypoint.sh

# Ordered from least to most frequently changed, to keep layers cached.
COPY --from=vendor --chown=www-data:www-data /var/www/html/vendor ./vendor
COPY --chown=www-data:www-data . .
COPY --from=frontend --chown=www-data:www-data /app/public/build ./public/build

USER www-data

# Package discovery was skipped with --no-scripts in the vendor stage.
RUN php artisan package:discover --ansi

ENTRYPOINT ["entrypoint.sh"]
CMD ["php-fpm"]

# =====================================================================
# nginx-prod: Nginx with only the public/ directory
# =====================================================================
FROM nginx:stable-alpine AS nginx-prod

COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=prod /var/www/html/public /var/www/html/public
