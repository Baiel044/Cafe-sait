#!/bin/sh
# PostgreSQL'дин (жана сүрөттөр менен чектердин) резервдик көчүрмөсү.
# BACKUP_REMOTE берилсе, rclone аркылуу башка жерге да жөнөтөт. Cron мисалы (VPS, PM2 варианты):
#   15 4 * * * PGHOST=localhost PGUSER=cafe PGPASSWORD=... BACKUP_DIR=/var/backups/cafe BACKUP_REMOTE=offsite:cafe-backups /opt/cafe/deploy/backup.sh
set -eu
umask 077
DIR="${BACKUP_DIR:-/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DIR"
STAMP=$(date +%Y%m%d-%H%M)
FILE="$DIR/cafe-$STAMP.sql.gz"
TMP="$DIR/.cafe-$STAMP.tmp"
trap 'rm -f "$TMP" "$TMP.gz"' EXIT

# Дамп өзүнчө файлга: pg_dump ката берсе, бош көчүрмө «ok» болуп калбайт
pg_dump -h "${PGHOST:-localhost}" -U "${PGUSER:-cafe}" -d "${PGDATABASE:-cafe}" --no-owner -f "$TMP"
gzip "$TMP"
mv "$TMP.gz" "$FILE"
echo "backup ok: $FILE"

# Жүктөлгөн сүрөттөр жана чектер базада эмес, файлдарда турат
if [ -n "${STORAGE_DIR:-}" ] && [ -d "$STORAGE_DIR" ]; then
  tar -czf "$TMP.gz" -C "$STORAGE_DIR" .
  mv "$TMP.gz" "$DIR/cafe-files-$STAMP.tar.gz"
fi
find "$DIR" -name 'cafe-*.gz' -mtime +"$KEEP_DAYS" -delete

if [ -z "${BACKUP_REMOTE:-}" ]; then
  echo "WARNING: BACKUP_REMOTE жок — көчүрмө ушул серверде гана. Сервер бузулса, экөө тең жоголот" >&2
  exit 0
fi
# copy — мурунку күнү жөнөтүлбөй калгандары да кетет
if ! rclone copy "$DIR" "$BACKUP_REMOTE" --include 'cafe-*.gz' --retries 5; then
  echo "ERROR: көчүрмө башка жерге жөнөтүлгөн ЖОК: $BACKUP_REMOTE" >&2
  exit 1
fi
rclone delete "$BACKUP_REMOTE" --include 'cafe-*.gz' --min-age "${REMOTE_KEEP_DAYS:-60}d"
echo "offsite ok: $BACKUP_REMOTE"
