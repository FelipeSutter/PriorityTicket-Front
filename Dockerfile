# =====================================================================
# PriorityTicket Front-end — build estático servido pelo Nginx
#   docker build --build-arg VITE_API_BASE_URL=https://minha-api/api -t priorityticket-front .
# As variáveis VITE_* são embutidas no build (não podem ser trocadas em runtime).
# =====================================================================

# ---------- build ----------
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=http://localhost:5000/api
ARG VITE_USE_MOCK=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_USE_MOCK=$VITE_USE_MOCK

RUN npm run build

# ---------- runtime ----------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
