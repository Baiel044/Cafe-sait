#!/usr/bin/env bash
# Кафе системасын таза Ubuntu VPS'ке орнотуу (22.04 / 24.04).
# Иштетүү (VPS'те, root же sudo менен), репозиторийдин папкасынан:
#   sudo bash deploy/install.sh
# Эмне кылат: Docker орнотот, .env түзөт (кокус сырсөздөр менен), стекти иштетет,
# домен берилсе HTTPS (Let's Encrypt, Caddy) күйгүзөт, брандмауэрди (ufw) жөндөйт.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$(id -u)" -ne 0 ]; then echo "sudo менен иштетиңиз: sudo bash deploy/install.sh"; exit 1; fi

# 1) Docker
if ! command -v docker >/dev/null; then
  echo "==> Docker орнотулууда…"
  curl -fsSL https://get.docker.com | sh
fi
docker compose version >/dev/null

# 2) .env (бар болсо — тийбейт)
if [ ! -f .env ]; then
  read -rp "Домен (мисалы cafe.example.kg; бош калтырсаңыз — IP аркылуу, HTTPSсиз): " DOMAIN
  rnd() { openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c "${1:-16}"; }
  OWNER_PW=$(rnd 14); ADMIN_PW=$(rnd 14); CASHIER_PW=$(rnd 10); COOK_PW=$(rnd 10)
  if [ -n "$DOMAIN" ]; then PUBLIC_URL="https://$DOMAIN"; HTTP_PORT="127.0.0.1:8080"
  else PUBLIC_URL="http://$(curl -fsS https://api.ipify.org || hostname -I | awk '{print $1}')"; HTTP_PORT=80; fi
  umask 077
  cat > .env <<ENV
PUBLIC_URL=$PUBLIC_URL
DOMAIN=$DOMAIN
HTTP_PORT=$HTTP_PORT
POSTGRES_PASSWORD=$(rnd 32)
JWT_SECRET=$(openssl rand -hex 32)
SEED_OWNER_PASSWORD=$OWNER_PW
SEED_ADMIN_PASSWORD=$ADMIN_PW
SEED_CASHIER_PASSWORD=$CASHIER_PW
SEED_COOK_PASSWORD=$COOK_PW
BACKUP_AT=03:30
ENV
  echo
  echo "==> Баштапкы аккаунттар (сактап алыңыз, кийин админ панелден алмаштырса болот):"
  echo "    owner   / $OWNER_PW"
  echo "    admin   / $ADMIN_PW"
  echo "    cashier / $CASHIER_PW"
  echo "    cook    / $COOK_PW"
  echo "    (алар .env файлында да бар — сактагандан кийин SEED_* саптарын өчүрсөңүз болот)"
  echo
fi
set -a; . ./.env; set +a

# 3) Брандмауэр
if command -v ufw >/dev/null; then
  ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
  ufw --force enable >/dev/null
fi

# 4) Иштетүү
PROFILE=()
[ -n "${DOMAIN:-}" ] && PROFILE=(--profile https)
docker compose "${PROFILE[@]}" up -d --build

echo "==> Даяр: $PUBLIC_URL"
echo "    Кызматкерлер: $PUBLIC_URL/#/login"
echo "    Жаңыртуу:      git pull && sudo docker compose ${PROFILE[*]} up -d --build"
echo "    Резерв:        ./backups (күн сайын ${BACKUP_AT:-03:30}, 14 күн)"
