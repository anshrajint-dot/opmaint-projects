FROM node:22-alpine AS base

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Prisma setup
COPY prisma ./prisma
RUN npx prisma generate

# Copy application source
COPY src ./src
COPY test ./test

# API port
EXPOSE 4000

# Run migrations, seed reviewer accounts, then start API
CMD ["sh", "-c", "npx prisma migrate deploy && node src/seed.js && node src/index.js"]