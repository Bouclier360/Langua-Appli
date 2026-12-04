# Portable container image for the API (alternative to Replit hosting, SPEC §81).
# Build from the repository root: docker build -f services/api/Dockerfile .
FROM node:22-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter @lingualife/api...
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@lingualife/api", "start"]
