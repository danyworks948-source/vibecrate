# --- deps: install dependencies in isolation for better layer caching ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- builder: compile the production build ---
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time placeholders — real secrets are supplied at runtime via
# the environment, not baked into the image. next build only needs
# these to exist, not to be correct, since no page is statically
# prerendered against Spotify data (everything is force-dynamic).
ENV AUTH_SECRET=build-time-placeholder
ENV AUTH_SPOTIFY_ID=build-time-placeholder
ENV AUTH_SPOTIFY_SECRET=build-time-placeholder
RUN npm run build

# --- runner: minimal production image ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node", "server.js"]
