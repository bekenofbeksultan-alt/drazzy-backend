FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY web/package*.json web/
RUN npm ci --prefix web --ignore-scripts
COPY shared shared
COPY texts.ts ./
COPY web web
RUN npm run build --prefix web

FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node /data
COPY server.ts art.ts account.ts texts.ts moderate.ts ./
COPY shared shared
COPY --from=web /app/web/dist web/dist
USER node
ENV DB_PATH=/data/drazzy.sqlite
EXPOSE 3000
CMD ["node","server.ts"]
