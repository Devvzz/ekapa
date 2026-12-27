# The website and its server for any host that runs containers. Keep /app/data on a permanent disk: codes, limits and spending live there.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build:web
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PROXIES=1
COPY --from=build /app/dist-server ./dist-server
COPY --from=build /app/dist-web ./dist-web
COPY --from=build /app/package.json ./
RUN mkdir data && chown node data
USER node
EXPOSE 8080
CMD ["node", "dist-server/main.js"]
