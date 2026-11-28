#!/bin/sh
# Public demo start: a fresh SQLite database on every boot, so the demo resets whenever the
# container restarts (Render free instances restart after sleeping).
set -e
rm -f "$DB_DATABASE"
touch "$DB_DATABASE"
php artisan config:clear
php artisan migrate --force --seed
exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
