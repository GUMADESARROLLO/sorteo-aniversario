FROM node:24.15.0-alpine AS build
WORKDIR /app

COPY package*.json .npmrc ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24.15.0-alpine AS production
WORKDIR /app
ENV NODE_ENV=production

COPY --chown=node:node package*.json .npmrc ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build --chown=node:node /app/dist ./dist

USER node
EXPOSE 4321
CMD ["node", "dist/server/entry.mjs"]
