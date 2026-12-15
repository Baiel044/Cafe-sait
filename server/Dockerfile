# Сервердин образы. Билд контексти — репозиторийдин тамыры (shared/ жана src/data/ керек).
FROM node:20-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
RUN npm ci --workspace server --omit=dev
COPY shared shared
COPY src/data src/data
COPY server server
RUN cd server && npx prisma generate
ENV NODE_ENV=production
WORKDIR /app/server
EXPOSE 3000
# Миграцияларды колдонуп, анан серверди иштетет
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.js && node src/index.js"]
