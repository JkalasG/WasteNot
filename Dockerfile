# One image for the app, the worker and the migrations.
FROM node:24-alpine
RUN apk add --no-cache openssl
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# `npm ci` runs `prisma generate`, which needs the schema.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build && chown -R node:node .next
# A new volume copies the ownership of this folder.
RUN mkdir uploads && chown node:node uploads

USER node
EXPOSE 3000
CMD ["npm", "start"]
