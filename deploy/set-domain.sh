#!/usr/bin/env bash
# Сайтты башка доменге өткөрөт (мисалы, убактылуу sslip.io'дон өз доменге):
#   sudo bash deploy/set-domain.sh cafe.example.kg
# Адегенде домендин DNS A-жазуусу ушул сервердин IP'сине багытталышы керек.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "$(id -u)" -ne 0 ]; then echo "sudo менен иштетиңиз"; exit 1; fi
NEW=$(printf %s "${1:-}" | sed -E 's#^https?://##; s#/.*$##' | tr '[:upper:]' '[:lower:]')
[[ "$NEW" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || { echo "Колдонуу: sudo bash deploy/set-domain.sh cafe.example.kg"; exit 1; }
[ -f .env ] || { echo ".env жок: адегенде deploy/install.sh иштетиңиз"; exit 1; }

IP=$(curl -4 -fsS -m 10 https://api.ipify.org || true)
if [ -n "$IP" ] && ! getent ahostsv4 "$NEW" | grep -qw "$IP"; then
  echo "$NEW азырынча бул серверге ($IP) багытталган эмес. DNS A-жазуусун коюп, бир аздан кийин кайталаңыз."
  exit 1
fi

put() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi; }
put DOMAIN "$NEW"
put PUBLIC_URL "https://$NEW"
put HTTP_PORT "127.0.0.1:8080"
put TRUST_PROXY 2
docker compose --profile https up -d --build
echo "==> Даяр: https://$NEW"
echo "    Столдордун QR'дарын кайра басып чыгарыңыз (Админ → Столдор): эскилери мурунку даректи ачат."
