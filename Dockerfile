FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node /data
COPY server.ts art.ts account.ts ./
USER node
ENV DB_PATH=/data/drazzy.sqlite
EXPOSE 3000
CMD ["node","server.ts"]
