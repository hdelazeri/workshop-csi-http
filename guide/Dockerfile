# o site é estático e igual nas duas arquiteturas: o build roda nativo, sem emulação
FROM --platform=$BUILDPLATFORM node:26.14.0-alpine3.25 AS build

WORKDIR /app

ENV ASTRO_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.31.10-alpine3.24

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
