#!/usr/bin/env bash
# Кафе системасын таза Ubuntu VPS'ке орнотуу (22.04 / 24.04).
# Иштетүү (VPS'те, root же sudo менен), репозиторийдин папкасынан:
#   sudo bash deploy/install.sh
# Эмне кылат: Docker орнотот, .env түзөт (кокус сырсөздөр менен), стекти иштетет,
# HTTPS (Let's Encrypt, Caddy) күйгүзөт, брандмауэрди (ufw) жөндөйт.
# Домен жазылбаса, убактылуу акысыз домен коюлат: 12-34-56-78.sslip.io (сервердин IP'сине өзү багытталат).
# Кийин өз доменге өтүү: sudo bash deploy/set-domain.sh cafe.example.kg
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
  read -rp "Домен (мисалы cafe.example.kg; домен жок болсо — бош калтырыңыз, убактылуусу коюлат): " DOMAIN
  DOMAIN=$(printf %s "$DOMAIN" | sed -E 's#^https?://##; s#/.*$##' | tr -d '[:space:]' | tr '[:upper:]' '[:lower:]')
  read -rp "Кафенин аты: " CAFE_NAME
  read -rp "Кафенин телефону (бош калтырса болот): " CAFE_PHONE
  read -rp "Дареги (бош калтырса болот): " CAFE_ADDRESS
  read -rp "Иш убактысы [09:00 – 23:00]: " CAFE_HOURS
  read -rp "Telegram ботунун токени (@BotFather; бош калтырса болот): " TG_TOKEN
  # .env ичиндеги тырмакчаны бузган белгилер алмаштырылат
  q() { printf "'%s'" "$(printf %s "$1" | sed "s/'/’/g" | tr -d '\\')"; }
  rnd() { openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c "${1:-16}"; }
  OWNER_PW=$(rnd 14); ADMIN_PW=$(rnd 14); CASHIER_PW=$(rnd 10); COOK_PW=$(rnd 10)
  ADMIN_PIN=$(shuf -i 100000-999999 -n 1 --random-source=/dev/urandom)
  if [ -z "$DOMAIN" ]; then
    IP=$(curl -4 -fsS -m 10 https://api.ipify.org || true)
    [[ "$IP" =~ ^[0-9]+(\.[0-9]+){3}$ ]] && DOMAIN="${IP//./-}.sslip.io"
  fi
  if [ -n "$DOMAIN" ]; then PUBLIC_URL="https://$DOMAIN"; HTTP_PORT="127.0.0.1:8080"; TRUST_PROXY=2
  else PUBLIC_URL="http://$(hostname -I | awk '{print $1}')"; HTTP_PORT=80; TRUST_PROXY=1; fi
  umask 077
  cat > .env <<ENV
PUBLIC_URL=$PUBLIC_URL
DOMAIN=$DOMAIN
CAFE_NAME=$(q "$CAFE_NAME")
CAFE_PHONE=$(q "$CAFE_PHONE")
CAFE_ADDRESS=$(q "$CAFE_ADDRESS")
CAFE_HOURS=$(q "$CAFE_HOURS")
HTTP_PORT=$HTTP_PORT
TRUST_PROXY=$TRUST_PROXY
POSTGRES_PASSWORD=$(rnd 32)
JWT_SECRET=$(openssl rand -hex 32)
SEED_OWNER_PASSWORD=$OWNER_PW
SEED_ADMIN_PASSWORD=$ADMIN_PW
SEED_ADMIN_PIN=$ADMIN_PIN
SEED_CASHIER_PASSWORD=$CASHIER_PW
SEED_COOK_PASSWORD=$COOK_PW
BACKUP_AT=03:30
TELEGRAM_BOT_TOKEN=$(q "$TG_TOKEN")
# Резервди башка жерге жөнөтүү (README): мисалы, offsite:cafe-backups
BACKUP_REMOTE=
ENV
  echo
  echo "==> Баштапкы аккаунттар (сактап алыңыз, кийин админ панелден алмаштырса болот):"
  echo "    owner   / $OWNER_PW"
  echo "    admin   / $ADMIN_PW   (PIN: $ADMIN_PIN — берилген заказды жокко чыгарууга)"
  echo "    cashier / $CASHIER_PW"
  echo "    cook    / $COOK_PW"
  echo "    (алар .env файлында да бар — сактагандан кийин SEED_* саптарын өчүрсөңүз болот)"
  echo
fi
set -a; . ./.env; set +a

# 3) Эстутум аз болсо (1 ГБ VPS), сайтты куруу үзүлүп калбашы үчүн swap кошулат
if [ "$(awk '/MemTotal/{print $2}' /proc/meminfo)" -lt 2500000 ] && [ -z "$(swapon --show --noheadings)" ] && [ ! -e /swapfile ]; then
  echo "==> Эстутум аз, 2 ГБ swap кошулууда…"
  if fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile; then
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
  else
    rm -f /swapfile; echo "    swap кошулган жок, улантабыз"
  fi
fi

# 4) Брандмауэр (SSH башка портто болсо, ал да ачык калат)
if command -v ufw >/dev/null; then
  for p in 22 $(sshd -T 2>/dev/null | awk '$1=="port"{print $2}'); do ufw allow "$p/tcp" >/dev/null; done
  ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null
  ufw --force enable >/dev/null
fi

# 5) Иштетүү
PROFILE=()
[ -n "${DOMAIN:-}" ] && PROFILE=(--profile https)
docker compose "${PROFILE[@]}" up -d --build

echo "==> Сайт ачылышын күтөбүз (HTTPS сертификаты 1–2 мүнөт алышы мүмкүн)…"
OK=
for _ in $(seq 36); do
  if curl -fsS -m 5 -o /dev/null "$PUBLIC_URL/api/v1/menu" 2>/dev/null; then OK=1; break; fi
  sleep 5
done
if [ -n "$OK" ]; then echo "==> Даяр: $PUBLIC_URL"
else
  echo "==> Сайт иштетилди, бирок $PUBLIC_URL азырынча ачылган жок. Себебин көрүү:"
  echo "    sudo docker compose ${PROFILE[*]} ps; sudo docker compose ${PROFILE[*]} logs --tail 50"
  echo "    VPS кабинетиндеги брандмауэрде 80 жана 443-порттор ачык экенин да текшериңиз."
fi
echo "    Кызматкерлер: $PUBLIC_URL/#/login"
echo "    Жаңыртуу:      git pull && sudo docker compose ${PROFILE[*]} up -d --build"
echo "    Резерв:        ./backups (күн сайын ${BACKUP_AT:-03:30}, 14 күн)"
[ -n "${BACKUP_REMOTE:-}" ] || echo "    ⚠ Резерв азырынча ушул серверде гана. README: «Резервди башка жерге жөнөтүү»"
