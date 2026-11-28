FROM node:22-alpine
WORKDIR /app
COPY package.json addon.js index.js ./
USER node
EXPOSE 7000
CMD ["node", "index.js"]
