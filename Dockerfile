FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production --registry=https://registry.npmmirror.com

COPY . .

RUN mkdir -p /app/data

EXPOSE 3000

ENV PORT=3000
ENV NODE_ENV=production

CMD ["node", "app.js"]
