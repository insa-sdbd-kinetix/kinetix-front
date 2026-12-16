# Image de l'interface Kinetix : on construit le site (Vite) puis Caddy le sert.
FROM node:22-alpine AS construction
WORKDIR /app
COPY kinetix/package.json kinetix/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY kinetix/ ./
RUN npm run build

FROM caddy:2-alpine
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=construction /app/dist /srv
