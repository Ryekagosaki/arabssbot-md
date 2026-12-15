FROM node:20-slim
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg python3 curl ca-certificates git \
    && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
    && chmod a+rx /usr/local/bin/yt-dlp \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY src ./src
COPY packages/db ./packages/db
COPY packages/shared ./packages/shared
COPY apps/orchestrator ./apps/orchestrator

RUN cd apps/orchestrator && npm install --omit=dev
RUN npx prisma generate --schema=./packages/db/prisma/schema.prisma

EXPOSE 4001
CMD ["node", "apps/orchestrator/server.js"]
