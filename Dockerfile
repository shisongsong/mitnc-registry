FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core fonts-liberation \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY public ./public
COPY data ./data

ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/app/data

EXPOSE 8787
VOLUME ["/app/data"]

CMD ["pnpm", "start"]
