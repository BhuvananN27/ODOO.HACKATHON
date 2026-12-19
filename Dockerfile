FROM node:24-slim

WORKDIR /app

# Build tooling for native better-sqlite3 fallback if prebuild unavailable
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN npm ci --include=dev

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4100
ENV DATA_PATH=/data/school.sqlite

EXPOSE 4100

CMD ["npm", "start"]
