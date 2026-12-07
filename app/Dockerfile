FROM node:26.14.0-alpine3.25

WORKDIR /app

COPY server.js .

ENV STATE_FILE=/state/app.scenario

USER node

EXPOSE 3000

CMD ["node", "server.js"]