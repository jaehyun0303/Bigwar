FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV PORT=8080 BIGWAR_DATA=/data
VOLUME /data
EXPOSE 8080
CMD ["node", "server/server.js"]
