#!/bin/sh
# Резервдик көчүрмөнү күн сайын BACKUP_AT (демейки 03:30, TZ боюнча) убагында иштетет.
set -u
AT="${BACKUP_AT:-03:30}"
while true; do
  now=$(date +%s)
  target=$(date -d "$(date +%Y-%m-%d) $AT" +%s)
  [ "$target" -le "$now" ] && target=$((target + 86400))
  echo "next backup: $(date -d "@$target" '+%Y-%m-%d %H:%M %Z')"
  sleep $((target - now))
  sh /backup.sh || echo "backup FAILED"
done
