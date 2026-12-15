#!/bin/sh
# PostgreSQL'дин резервдик көчүрмөсү. Cron мисалы (VPS, PM2 варианты):
#   15 4 * * * PGHOST=localhost PGUSER=cafe PGPASSWORD=... BACKUP_DIR=/var/backups/cafe /opt/cafe/deploy/backup.sh
set -eu
DIR="${BACKUP_DIR:-/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DIR"
FILE="$DIR/cafe-$(date +%Y%m%d-%H%M).sql.gz"
pg_dump -h "${PGHOST:-localhost}" -U "${PGUSER:-cafe}" -d "${PGDATABASE:-cafe}" --no-owner | gzip > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
find "$DIR" -name 'cafe-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $FILE"
