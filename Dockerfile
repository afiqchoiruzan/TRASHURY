FROM node:22-slim AS bangun
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared shared
COPY backend backend
RUN npm ci && npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=bangun /app /app
COPY scripts/db scripts/db
COPY docs/design/schema-azure.sql docs/design/schema-azure.sql
USER node
EXPOSE 3000
CMD ["node", "backend/dist/index.js"]
