FROM node:26-alpine

WORKDIR /app

COPY server.js .

ENV STATE_FILE=/state/app.scenario

USER node

EXPOSE 3000

CMD ["node", "server.js"]