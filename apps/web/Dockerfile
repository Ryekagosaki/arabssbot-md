FROM node:20-alpine AS base
WORKDIR /app

COPY packages/db ./packages/db
COPY packages/shared ./packages/shared
COPY src/commands ./src/commands
COPY apps/web ./apps/web

WORKDIR /app/apps/web
RUN npm install --legacy-peer-deps
RUN npx prisma generate --schema=../../packages/db/prisma/schema.prisma
RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
