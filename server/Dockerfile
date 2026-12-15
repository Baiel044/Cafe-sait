# syntax=docker/dockerfile:1
# Сервердин образы. Билд контексти — репозиторийдин тамыры (shared/ жана src/data/ керек).
ARG NODE_IMAGE=node:20-bookworm-slim
FROM ${NODE_IMAGE}
WORKDIR /app
# Prisma'га openssl керек (slim образда жок)
RUN command -v openssl >/dev/null || (apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*)
COPY package.json package-lock.json ./
COPY server/package.json server/package.json
# extra_ca — милдеттүү эмес: корпоративдик прокси артында курганда гана берилет
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    npm ci --workspace server --omit=dev && npm cache clean --force
COPY shared shared
COPY src/data src/data
COPY server server
RUN --mount=type=secret,id=extra_ca,required=false \
    if [ -f /run/secrets/extra_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/extra_ca; fi; \
    cd server && npx prisma generate
ENV NODE_ENV=production
WORKDIR /app/server
RUN mkdir -p storage && chown -R node:node storage
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Миграцияларды колдонуп, баштапкы маалыматты (бир жолу) түзүп, серверди иштетет
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.js && exec node src/index.js"]
