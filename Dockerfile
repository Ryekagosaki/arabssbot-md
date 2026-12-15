FROM node:22-alpine

RUN apk add --no-cache bash ffmpeg python3 py3-pip yt-dlp git \
  && ln -sf /usr/bin/python3 /usr/bin/python

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev

COPY . .
RUN npm run check

CMD ["npm", "run", "daemon"]
