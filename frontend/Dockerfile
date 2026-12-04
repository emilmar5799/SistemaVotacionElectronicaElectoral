# Build stage
FROM node:22-alpine AS builder
WORKDIR /app

# Copy frontend package files first for caching
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

# Copy source and proto
# process.cwd() during build is /app, so ../proto resolves to /proto
COPY frontend/ ./
COPY proto/ /proto/

ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Runtime stage
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
# proto needs to be at /proto (resolved from process.cwd()/../proto)
COPY --from=builder /proto /proto

USER nextjs
EXPOSE 3000
CMD ["npm", "run", "start"]
