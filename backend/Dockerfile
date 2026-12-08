FROM php:8.4-cli

RUN apt-get update && apt-get install -y --no-install-recommends \
        libpq-dev libzip-dev libicu-dev unzip git \
        libpng-dev libjpeg-dev libwebp-dev libfreetype6-dev libexif-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install pdo_pgsql zip bcmath pcntl sockets intl gd exif \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY . .
RUN composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader \
    && chown -R 1000:1000 /var/www/html

EXPOSE 8000
# Serveur PHP multi-workers : le webhook PSP peut être traité pendant
# qu'une requête /payments attend la réponse du simulateur.
ENV PHP_CLI_SERVER_WORKERS=4
CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]
